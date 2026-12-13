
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

export async function POST(request: NextRequest) {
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

    const username =
      typeof body.username === "string" ? body.username.trim() : "";

    const fullName =
      typeof body.full_name === "string"
        ? body.full_name.trim()
        : "";

    if (
      username.length < 3 ||
      username.length > 50 ||
      fullName.length < 2 ||
      fullName.length > 120
    ) {
      return NextResponse.json(
        { detail: "Enter a valid username and full name." },
        { status: 422 }
      );
    }

    const response = await fetch(
      `${backendUrl.replace(/\/$/, "")}/api/v1/driver-auth/admin/drivers`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Driver-Admin-Secret": driverAdminSecret,
        },
        body: JSON.stringify({
          username,
          full_name: fullName,
        }),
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
      { detail: "Could not process the account creation request." },
      { status: 500 }
    );
  }
}
