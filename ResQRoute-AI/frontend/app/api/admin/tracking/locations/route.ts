
import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
  const trackingAdminSecret = process.env.TRACKING_ADMIN_SECRET;

  const backendUrl =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!adminPassword || !trackingAdminSecret || !backendUrl) {
    return null;
  }

  return {
    adminPassword,
    trackingAdminSecret,
    backendUrl: backendUrl.replace(/\/$/, ""),
  };
}

export async function GET(request: NextRequest) {
  try {
    const config = getConfiguration();

    if (!config) {
      return NextResponse.json(
        { detail: "Tracking configuration is incomplete." },
        { status: 503 }
      );
    }

    const suppliedPassword =
      request.headers.get("x-admin-password") || "";

    if (!verifyPassword(suppliedPassword, config.adminPassword)) {
      return NextResponse.json(
        { detail: "Administrator authorization failed." },
        { status: 401 }
      );
    }

    const response = await fetch(
      `${config.backendUrl}/api/v1/tracking/locations`,
      {
        method: "GET",
        headers: {
          "X-Tracking-Admin-Secret": config.trackingAdminSecret,
        },
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => ({
      detail: "The backend returned an invalid response.",
    }));

    return NextResponse.json(result, {
      status: response.status,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch {
    return NextResponse.json(
      { detail: "Could not load ambulance GPS locations." },
      { status: 500 }
    );
  }
}
