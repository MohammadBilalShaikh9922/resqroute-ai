const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

const DRIVER_TOKEN_KEY = "resqroute_driver_token";

export type DriverSelectionAmbulance = {
  id?: string;
  ambulance_id?: string;
  vehicle_code: string;
  operator_name: string;
  vehicle_type: string;
  status: string;
  latitude?: number | null;
  longitude?: number | null;
  qr_verified_at?: string | null;
};

export type DriverAmbulanceSelectionResponse = {
  mode: string;
  selected_ambulance: DriverSelectionAmbulance | null;
  available_ambulances: DriverSelectionAmbulance[];
  switching_locked: boolean;
  message: string;
};

export type DriverAmbulanceSelectionUpdateResponse = {
  mode: string;
  success: boolean;
  selected_ambulance: DriverSelectionAmbulance;
  selected_at: string;
  qr_verified_at?: string | null;
  message: string;
};

export type DriverAmbulanceQRVerificationResponse = {
  mode: string;
  success: boolean;
  verified: boolean;
  already_verified: boolean;
  ambulance_id: string;
  vehicle_code: string;
  qr_verified_at: string;
  message: string;
};

async function driverSelectionRequest<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  if (typeof window === "undefined") {
    throw new Error("Driver selection is available only in the browser.");
  }

  const token = sessionStorage.getItem(DRIVER_TOKEN_KEY);

  if (!token) {
    throw new Error("Please log in to your driver account.");
  }

  const headers = new Headers(options?.headers);

  headers.set("Content-Type", "application/json");
  headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      result?.detail ||
      result?.message ||
      `Request failed (${response.status}).`;

    throw new Error(
      typeof message === "string" ? message : JSON.stringify(message)
    );
  }

  return result as T;
}

export const getDriverAmbulanceSelection = () =>
  driverSelectionRequest<DriverAmbulanceSelectionResponse>(
    "/api/v1/driver/ambulance-selection"
  );

export const saveDriverAmbulanceSelection = (ambulanceId: string) =>
  driverSelectionRequest<DriverAmbulanceSelectionUpdateResponse>(
    "/api/v1/driver/ambulance-selection",
    {
      method: "PUT",
      body: JSON.stringify({
        ambulance_id: ambulanceId,
      }),
    }
  );

export const verifySelectedAmbulanceQR = (qrToken: string) =>
  driverSelectionRequest<DriverAmbulanceQRVerificationResponse>(
    "/api/v1/driver/ambulance-selection/qr-verification",
    {
      method: "POST",
      body: JSON.stringify({
        qr_token: qrToken,
      }),
    }
  );
