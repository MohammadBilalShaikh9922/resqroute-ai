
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

function authorize(
  requestPassword: unknown,
  configuredPassword: string
): boolean {
  return (
    typeof requestPassword === "string" &&
    verifyPassword(requestPassword, configuredPassword)
  );
}

// --------------------------------------------------
// GET: LIST DRIVER ACCOUNTS
// --------------------------------------------------

export async function GET(request: NextRequest) {
  try {
    const config = getConfiguration();

    if (!config) {
      return NextResponse.json(
        { detail: "Administrator configuration is incomplete." },
        { status: 503 }
      );
    }

    const suppliedPassword =
      request.headers.get("x-admin-password") || "";

    if (!authorize(suppliedPassword, config.adminPassword)) {
      return NextResponse.json(
        { detail: "Administrator authorization failed." },
        { status: 401 }
      );
    }

    const response = await fetch(
      `${config.backendUrl}/api/v1/driver-auth/admin/drivers`,
      {
        method: "GET",
        headers: {
          "X-Driver-Admin-Secret": config.driverAdminSecret,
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
      { detail: "Could not load driver accounts." },
      { status: 500 }
    );
  }
}

// --------------------------------------------------
// POST: CREATE DRIVER ACCOUNT
// --------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    const config = getConfiguration();

    if (!config) {
      return NextResponse.json(
        { detail: "Administrator configuration is incomplete." },
        { status: 503 }
      );
    }

    const body = await request.json();

    if (!authorize(body.adminPassword, config.adminPassword)) {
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
    const phoneNumber =
      typeof body.phone_number === "string"
        ? body.phone_number.trim()
        : "";

    if (
      username.length < 3 ||
      username.length > 50 ||
      fullName.length < 2 ||
      fullName.length > 120 ||
      phoneNumber.length < 7 ||
      phoneNumber.length > 20
    ) {
      return NextResponse.json(
        { detail: "Enter a valid username and full name." },
        { status: 422 }
      );
    }

    const response = await fetch(
      `${config.backendUrl}/api/v1/driver-auth/admin/drivers`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Driver-Admin-Secret": config.driverAdminSecret,
        },
        body: JSON.stringify({
          username,
          full_name: fullName,
          phone_number: phoneNumber,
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
