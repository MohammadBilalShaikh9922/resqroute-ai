
import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";

export const runtime = "nodejs";

function verifyPassword(provided: string, configured: string): boolean {
  const providedBuffer = Buffer.from(provided);
  const configuredBuffer = Buffer.from(configured);

  if (providedBuffer.length !== configuredBuffer.length) {
    return false;
  }

  return timingSafeEqual(providedBuffer, configuredBuffer);
}

async function authorize(request: NextRequest) {
  const adminPassword = process.env.ADMIN_PANEL_PASSWORD;
  const driverAdminSecret = process.env.DRIVER_ADMIN_SECRET;
  const backendUrl =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!adminPassword || !driverAdminSecret || !backendUrl) {
    return {
      error: NextResponse.json(
        { detail: "Administrator configuration is incomplete." },
        { status: 503 }
      ),
    };
  }

  const suppliedPassword =
    request.headers.get("x-admin-password") || "";

  if (!verifyPassword(suppliedPassword, adminPassword)) {
    return {
      error: NextResponse.json(
        { detail: "Administrator authorization failed." },
        { status: 401 }
      ),
    };
  }

  return {
    backendUrl: backendUrl.replace(/\/$/, ""),
    driverAdminSecret,
  };
}

async function forwardRequest(
  request: NextRequest,
  method: "GET" | "PATCH" | "DELETE"
) {
  try {
    const auth = await authorize(request);

    if ("error" in auth) {
      return auth.error;
    }

    const requestId = request.nextUrl.searchParams.get("id");
    const limit = request.nextUrl.searchParams.get("limit") || "50";

    const endpoint = requestId
      ? `${auth.backendUrl}/api/v1/admin/emergency-requests/${encodeURIComponent(requestId)}`
      : `${auth.backendUrl}/api/v1/admin/emergency-requests?limit=${encodeURIComponent(limit)}`;

    const headers: Record<string, string> = {
      "X-Driver-Admin-Secret": auth.driverAdminSecret,
    };

    let body: string | undefined;

    if (method === "PATCH") {
      headers["Content-Type"] = "application/json";
      body = await request.text();

      try {
        JSON.parse(body);
      } catch {
        return NextResponse.json(
          { detail: "Invalid JSON request body." },
          { status: 400 }
        );
      }
    }

    const response = await fetch(endpoint, {
      method,
      headers,
      body,
      cache: "no-store",
    });

    const result = await response.json().catch(() => ({
      detail: "The backend returned an invalid response.",
    }));

    return NextResponse.json(result, {
      status: response.status,
    });
  } catch {
    return NextResponse.json(
      { detail: "Could not process the administrator request." },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return forwardRequest(request, "GET");
}

export async function PATCH(request: NextRequest) {
  return forwardRequest(request, "PATCH");
}

export async function DELETE(request: NextRequest) {
  return forwardRequest(request, "DELETE");
}
