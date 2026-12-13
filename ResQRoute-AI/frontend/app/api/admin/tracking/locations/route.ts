
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getConfiguration() {
  const trackingAdminSecret = process.env.TRACKING_ADMIN_SECRET;

  const backendUrl =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!trackingAdminSecret || !backendUrl) {
    return null;
  }

  return {
    trackingAdminSecret,
    backendUrl: backendUrl.replace(/\/$/, ""),
  };
}

// --------------------------------------------------
// GET: FETCH LATEST AMBULANCE GPS LOCATIONS
// --------------------------------------------------

export async function GET(_request: NextRequest) {
  try {
    const config = getConfiguration();

    if (!config) {
      return NextResponse.json(
        { detail: "Tracking configuration is incomplete." },
        { status: 503 }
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
