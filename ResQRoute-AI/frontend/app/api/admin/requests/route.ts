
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

export async function GET(request: NextRequest) {
  try {
    const adminPassword = process.env.ADMIN_PANEL_PASSWORD;
    const driverAdminSecret = process.env.DRIVER_ADMIN_SECRET;
    const backendUrl =
      process.env.BACKEND_API_URL ||
      process.env.NEXT_PUBLIC_API_BASE_URL;

    if (!adminPassword || !driverAdminSecret || !backendUrl) {
      return NextResponse.json(
        { detail: "Administrator configuration is incomplete." },
        { status: 503 }
      );
    }

    const suppliedPassword =
      request.headers.get("x-admin-password") || "";

    if (!verifyPassword(suppliedPassword, adminPassword)) {
      return NextResponse.json(
        { detail: "Administrator authorization failed." },
        { status: 401 }
      );
    }

    const limit = request.nextUrl.searchParams.get("limit") || "50";

    const response = await fetch(
      `${backendUrl.replace(/\/$/, "")}/api/v1/admin/emergency-requests?limit=${encodeURIComponent(limit)}`,
      {
        method: "GET",
        headers: {
          "X-Driver-Admin-Secret": driverAdminSecret,
        },
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => ({
      detail: "The backend returned an invalid response.",
    }));

    return NextResponse.json(result, {
      status: response.status,
    });
  } catch {
    return NextResponse.json(
      { detail: "Could not load emergency requests." },
      { status: 500 }
    );
  }
}
