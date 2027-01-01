import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";

export const runtime = "nodejs";

function sameSecret(provided: string, configured: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(configured);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ driverId: string }> }
) {
  try {
    const adminPassword = process.env.ADMIN_PANEL_PASSWORD || "";
    const driverAdminSecret = process.env.DRIVER_ADMIN_SECRET || "";
    const backendUrl = (
      process.env.BACKEND_API_URL ||
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      ""
    ).replace(/\/$/, "");

    const body = await request.json();
    if (
      !adminPassword ||
      !driverAdminSecret ||
      !backendUrl ||
      typeof body.adminPassword !== "string" ||
      !sameSecret(body.adminPassword, adminPassword)
    ) {
      return NextResponse.json(
        { detail: "Administrator authorization failed or configuration is incomplete." },
        { status: 401 }
      );
    }

    const phoneNumber =
      typeof body.phone_number === "string" ? body.phone_number.trim() : "";

    if (phoneNumber.length < 7 || phoneNumber.length > 20) {
      return NextResponse.json(
        { detail: "Enter a valid driver phone number." },
        { status: 422 }
      );
    }

    const response = await fetch(
      `${backendUrl}/api/v1/driver-auth/admin/drivers/${encodeURIComponent((await context.params).driverId)}/phone`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Driver-Admin-Secret": driverAdminSecret,
        },
        body: JSON.stringify({ phone_number: phoneNumber }),
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => ({
      detail: "The backend returned an invalid response.",
    }));
    return NextResponse.json(result, { status: response.status });
  } catch {
    return NextResponse.json(
      { detail: "Could not update the driver phone number." },
      { status: 500 }
    );
  }
}
