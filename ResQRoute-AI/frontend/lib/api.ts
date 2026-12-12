
const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

export type Metrics = {
  total_ambulances: number;
  available_ambulances: number;
  active_hospitals: number;
  active_requests: number;
};

export type EmergencyRequest = {
  id: string;
  caller_name: string;
  contact_number: string;
  pickup_address: string;
  emergency_type: string;
  priority: string;
  status: string;
  created_at: string;
};

export type Ambulance = {
  id: string;
  vehicle_code: string;
  operator_name: string;
  status: string;
  vehicle_type: string;
  last_known_address: string;
};

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(
      body.detail || `API request failed (${response.status})`
    );
  }

  return response.json();
}

export const getHealth = () =>
  request<{ status: string; database: string }>("/health");

export const getOverview = () =>
  request<{ city: string; metrics: Metrics; mode: string }>(
    "/api/v1/overview"
  );

export const getRequests = () =>
  request<EmergencyRequest[]>("/api/v1/emergency-requests");

export const getAmbulances = () =>
  request<Ambulance[]>("/api/v1/ambulances");

export const createRequest = (payload: {
  caller_name: string;
  contact_number: string;
  pickup_address: string;
  emergency_type: string;
  priority: string;
  notes?: string;
}) =>
  request<EmergencyRequest>("/api/v1/emergency-requests", {
    method: "POST",
    body: JSON.stringify(payload),
  });
