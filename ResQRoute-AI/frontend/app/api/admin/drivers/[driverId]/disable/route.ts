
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

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ driverId: string }> }
) {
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

    const body = await request.json();

    const suppliedPassword =
      typeof body.adminPassword === "string"
        ? body.adminPassword
        : "";

    if (!verifyPassword(suppliedPassword, adminPassword)) {
      return NextResponse.json(
        { detail: "Administrator authorization failed." },
        { status: 401 }
      );
    }

    const { driverId } = await context.params;

    if (!driverId || driverId.length > 100) {
      return NextResponse.json(
        { detail: "Invalid driver account ID." },
        { status: 422 }
      );
    }

    const response = await fetch(
      `${backendUrl.replace(/\/$/, "")}/api/v1/driver-auth/admin/drivers/${encodeURIComponent(driverId)}/disable`,
      {
        method: "PATCH",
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
      { detail: "Could not disable the driver account." },
      { status: 500 }
    );
  }
}
