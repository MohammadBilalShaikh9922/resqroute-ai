
const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

// --------------------------------------------------
// 1. TYPES
// --------------------------------------------------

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

export type AmbulanceStatus =
  | "available"
  | "busy"
  | "offline"
  | "maintenance";

export type Ambulance = {
  id: string;
  vehicle_code: string;
  operator_name: string;
  vehicle_type: string;
  status: AmbulanceStatus;
  last_known_address: string | null;
  latitude: number | null;
  longitude: number | null;
  is_demo?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type AmbulanceCreatePayload = {
  vehicle_code: string;
  operator_name: string;
  vehicle_type: string;
  status: AmbulanceStatus;
  last_known_address?: string;
  latitude?: number | null;
  longitude?: number | null;
};

export type Hospital = {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  emergency_capacity: number;
  latitude: number | null;
  longitude: number | null;
  is_active: boolean;
  is_demo?: boolean;
};

export type HospitalCreatePayload = {
  name: string;
  address: string;
  phone?: string;
  emergency_capacity: number;
  latitude?: number | null;
  longitude?: number | null;
};

export type HospitalUpdatePayload = Partial<HospitalCreatePayload> & {
  is_active?: boolean;
};

// --------------------------------------------------
// 2. COMMON API REQUEST FUNCTION
// --------------------------------------------------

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

// --------------------------------------------------
// 3. HEALTH AND DASHBOARD
// --------------------------------------------------

export const getHealth = () =>
  request<{
    status: string;
    database: string;
    database_time?: string | null;
  }>("/health");

export const getOverview = () =>
  request<{
    city: string;
    metrics: Metrics;
    mode: string;
    generated_at?: string;
  }>("/api/v1/overview");

// --------------------------------------------------
// 4. AMBULANCE MANAGEMENT
// --------------------------------------------------

export const getAmbulances = () =>
  request<Ambulance[]>("/api/v1/ambulances");

export const createAmbulance = (payload: AmbulanceCreatePayload) =>
  request<Ambulance>("/api/v1/ambulances", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateAmbulanceStatus = (
  ambulanceId: string,
  status: AmbulanceStatus
) =>
  request<{
    message: string;
    ambulance: Ambulance;
  }>(
    `/api/v1/ambulances/${encodeURIComponent(ambulanceId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );

export const deleteAmbulance = (ambulanceId: string) =>
  request<{
    message: string;
    ambulance: {
      id: string;
      vehicle_code: string;
      operator_name: string;
    };
  }>(
    `/api/v1/ambulances/${encodeURIComponent(ambulanceId)}`,
    {
      method: "DELETE",
    }
  );

// --------------------------------------------------
// 5. COMPLETE HOSPITAL MANAGEMENT
// --------------------------------------------------

export const getHospitals = () =>
  request<Hospital[]>("/api/v1/hospitals");

export const createHospital = (payload: HospitalCreatePayload) =>
  request<{
    message: string;
    hospital: Hospital;
  }>("/api/v1/hospitals", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateHospital = (
  hospitalId: string,
  payload: HospitalUpdatePayload
) =>
  request<{
    message: string;
    hospital: Hospital;
  }>(
    `/api/v1/hospitals/${encodeURIComponent(hospitalId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );

export const deleteHospital = (hospitalId: string) =>
  request<{
    message: string;
    hospital: {
      id: string;
      name: string;
      address: string;
    };
  }>(
    `/api/v1/hospitals/${encodeURIComponent(hospitalId)}`,
    {
      method: "DELETE",
    }
  );

// --------------------------------------------------
// 6. EMERGENCY REQUEST MANAGEMENT
// --------------------------------------------------

export const getRequests = () =>
  request<EmergencyRequest[]>("/api/v1/emergency-requests");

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
