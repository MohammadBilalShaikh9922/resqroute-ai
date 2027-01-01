
import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    ambulanceId: string;
  }>;
};

function verifyPassword(provided: string, configured: string): boolean {
  const providedBuffer = Buffer.from(provided);
  const configuredBuffer = Buffer.from(configured);

  if (providedBuffer.length !== configuredBuffer.length) {
    return false;
  }

  return timingSafeEqual(providedBuffer, configuredBuffer);
}

function getConfiguration() {
  const adminPassword = process.env.ADMIN_PANEL_PASSWORD;
  const driverAdminSecret = process.env.DRIVER_ADMIN_SECRET;
  const backendUrl =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!adminPassword || !driverAdminSecret || !backendUrl) {
    return null;
  }

  return {
    adminPassword,
    driverAdminSecret,
    backendUrl: backendUrl.replace(/\/$/, ""),
  };
}

async function authorizeRequest(
  request: NextRequest,
  configuredPassword: string
): Promise<boolean> {
  try {
    const body = await request.clone().json();

    return (
      typeof body.adminPassword === "string" &&
      verifyPassword(body.adminPassword, configuredPassword)
    );
  } catch {
    return false;
  }
}

async function forwardRequest(
  method: "POST" | "PATCH",
  ambulanceId: string,
  config: NonNullable<ReturnType<typeof getConfiguration>>
) {
  const endpoint =
    `${config.backendUrl}/api/v1/driver-auth/admin/ambulances/` +
    `${encodeURIComponent(ambulanceId)}/qr`;

  const response = await fetch(endpoint, {
    method,
    headers: {
      "X-Driver-Admin-Secret": config.driverAdminSecret,
    },
    cache: "no-store",
  });

  const result = await response.json().catch(() => ({
    detail: "The backend returned an invalid response.",
  }));

  return NextResponse.json(result, {
    status: response.status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

// Generate or regenerate ambulance QR code
export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const config = getConfiguration();

    if (!config) {
      return NextResponse.json(
        { detail: "Administrator configuration is incomplete." },
        { status: 503 }
      );
    }

    if (!(await authorizeRequest(request, config.adminPassword))) {
      return NextResponse.json(
        { detail: "Administrator authorization failed." },
        { status: 401 }
      );
    }

    const { ambulanceId } = await context.params;

    if (!ambulanceId) {
      return NextResponse.json(
        { detail: "Ambulance ID is required." },
        { status: 400 }
      );
    }

    return await forwardRequest("POST", ambulanceId, config);
  } catch {
    return NextResponse.json(
      { detail: "Could not generate the ambulance QR code." },
      { status: 500 }
    );
  }
}

// Revoke ambulance QR code
export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const config = getConfiguration();

    if (!config) {
      return NextResponse.json(
        { detail: "Administrator configuration is incomplete." },
        { status: 503 }
      );
    }

    if (!(await authorizeRequest(request, config.adminPassword))) {
      return NextResponse.json(
        { detail: "Administrator authorization failed." },
        { status: 401 }
      );
    }

    const { ambulanceId } = await context.params;

    if (!ambulanceId) {
      return NextResponse.json(
        { detail: "Ambulance ID is required." },
        { status: 400 }
      );
    }

    const endpoint =
      `${config.backendUrl}/api/v1/driver-auth/admin/ambulances/` +
      `${encodeURIComponent(ambulanceId)}/qr/revoke`;

    const response = await fetch(endpoint, {
      method: "PATCH",
      headers: {
        "X-Driver-Admin-Secret": config.driverAdminSecret,
      },
      cache: "no-store",
    });

    const result = await response.json().catch(() => ({
      detail: "The backend returned an invalid response.",
    }));

    return NextResponse.json(result, {
      status: response.status,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { detail: "Could not revoke the ambulance QR code." },
      { status: 500 }
    );
  }
}
