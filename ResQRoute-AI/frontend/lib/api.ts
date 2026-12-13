
const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

// --------------------------------------------------
// 1. CORE TYPES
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
  latitude?: number | null;
  longitude?: number | null;
  notes?: string | null;
  is_demo?: boolean;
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

export type AmbulanceUpdatePayload = Partial<AmbulanceCreatePayload>;

export type HospitalSpecialty =
  | "general"
  | "trauma"
  | "cardiology"
  | "emergency_medicine"
  | "neurology"
  | "pediatrics"
  | "maternity"
  | "primary_care";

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
  specialties?: HospitalSpecialty[];
};

export type HospitalCreatePayload = {
  name: string;
  address: string;
  phone?: string | null;
  emergency_capacity: number;
  latitude?: number | null;
  longitude?: number | null;
  specialties?: HospitalSpecialty[];
};

export type HospitalUpdatePayload = Partial<HospitalCreatePayload> & {
  is_active?: boolean;
};

// --------------------------------------------------
// 2. MATCHING SCORE TYPES
// --------------------------------------------------

export type ScoreBreakdown = {
  distance?: number;
  suitability?: number;
  availability?: number;
  capacity?: number;
  specialty?: number;
  total?: number;
  distance_score?: number;
  suitability_score?: number;
  availability_score?: number;
  capacity_score?: number;
  specialty_score?: number;
  total_score?: number;
  [key: string]: number | undefined;
};

export type MatchingAmbulance = Ambulance & {
  rank?: number;
  distance_km: number | null;
  distance_status: string;
  distance_score?: number;
  suitability_score?: number;
  availability_score?: number;
  capacity_score?: number;
  total_score?: number;
  score_breakdown?: ScoreBreakdown;
  recommendation?: string;
  reasons?: string[];
};

export type MatchingHospital = Hospital & {
  rank?: number;
  distance_km: number | null;
  distance_status: string;
  distance_score?: number;
  suitability_score?: number;
  specialty_score?: number;
  capacity_score?: number;
  total_score?: number;
  score_breakdown?: ScoreBreakdown;
  recommendation?: string;
  reasons?: string[];
  matched_specialties?: HospitalSpecialty[];
};

export type MatchingWeights = {
  distance?: number;
  suitability?: number;
  availability?: number;
  capacity?: number;
  specialty?: number;
  [key: string]: number | undefined;
};

// --------------------------------------------------
// 3. EMERGENCY MATCHING RESULT
// --------------------------------------------------

export type EmergencyMatchingResult = {
  mode: string;
  algorithm?: string;
  algorithm_version?: string;
  request: EmergencyRequest;
  matching_summary: {
    priority: string;
    available_demo_ambulances: number;
    active_demo_hospitals: number;
    ambulance_candidates_found: boolean;
    hospital_candidates_found: boolean;
    [key: string]: unknown;
  };
  ambulance_candidates: MatchingAmbulance[];
  hospital_candidates: MatchingHospital[];
  matching_information: {
    distance_matching_available: boolean;
    live_traffic_available: boolean;
    live_hospital_capacity_available: boolean;
    automatic_dispatch: boolean;
    message: string;
    [key: string]: unknown;
  };
  scoring_policy?: {
    algorithm?: string;
    algorithm_version?: string;
    ambulance_weights?: MatchingWeights;
    hospital_weights?: MatchingWeights;
    priority_policy?: Record<string, unknown>;
    description?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
};

// --------------------------------------------------
// 4. DRIVER DASHBOARD TYPES
// --------------------------------------------------

export type DriverAvailableAmbulance = {
  id: string;
  vehicle_code: string;
  operator_name: string;
  vehicle_type: string;
  status: AmbulanceStatus;
  latitude: number | null;
  longitude: number | null;
};

export type DriverEmergencyRequest = {
  id: string;
  caller_name: string;
  pickup_address: string;
  emergency_type: string;
  priority: string;
  status: string;
  created_at: string;
  latitude: number | null;
  longitude: number | null;
};

export type DriverRequestsResponse = {
  mode: "simulation" | string;
  requests: DriverEmergencyRequest[];
  available_ambulances: DriverAvailableAmbulance[];
  dispatch_triggered: false;
  message: string;
};

export type DriverAcceptResponse = {
  success: boolean;
  mode: "simulation" | string;
  message: string;
  assignment: {
    id: string;
    emergency_request_id: string;
    ambulance_id: string;
    status: string;
    assigned_at: string;
  };
  request: {
    id: string;
    status: string;
  };
  ambulance: {
    id: string;
    vehicle_code: string;
    status: string;
  };
  dispatch_triggered: false;
  real_world_action: false;
};

// Active simulated assignment displayed on Driver Dashboard.
export type DriverAssignment = {
  assignment_id: string;
  request_id: string;
  ambulance_id: string;
  assignment_status: string;
  assigned_at: string;
  caller_name: string;
  pickup_address: string;
  emergency_type: string;
  priority: string;
  request_status: string;
  vehicle_code: string;
  operator_name: string;
  vehicle_type: string;
  ambulance_status: AmbulanceStatus;
};

export type DriverAssignmentsResponse = {
  mode: "simulation" | string;
  assignments: DriverAssignment[];
  dispatch_triggered: false;
  message: string;
};

// --------------------------------------------------
// 5. ASSIGNMENT LIFECYCLE TYPES
// --------------------------------------------------

export type DriverAssignmentStatus =
  | "en_route"
  | "arrived"
  | "completed";

export type DriverAssignmentStatusResponse = {
  success: boolean;
  mode: "simulation" | string;
  message: string;
  assignment: {
    assignment_id: string;
    status: string;
    assigned_at: string;
  };
  previous_status: string;
  new_status: string;
  ambulance_released: boolean;
  dispatch_triggered: false;
  real_world_action: false;
};

// --------------------------------------------------
// 6. COMMON API RESPONSE TYPES
// --------------------------------------------------

export type AmbulanceMutationResponse = {
  message: string;
  ambulance: Ambulance;
};

export type HospitalMutationResponse = {
  message: string;
  hospital: Hospital;
};

export type EmergencyRequestMutationResponse = {
  message: string;
  request: EmergencyRequest;
  dispatch_triggered?: boolean;
  assignment_created?: boolean;
};

// --------------------------------------------------
// 7. COMMON API REQUEST FUNCTION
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

    const message =
      body?.detail ||
      body?.message ||
      `API request failed (${response.status})`;

    throw new Error(
      typeof message === "string"
        ? message
        : JSON.stringify(message)
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

// --------------------------------------------------
// 8. HEALTH AND DASHBOARD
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
// 9. AMBULANCE MANAGEMENT
// --------------------------------------------------

export const getAmbulances = () =>
  request<Ambulance[]>("/api/v1/ambulances");

export const createAmbulance = (
  payload: AmbulanceCreatePayload
) =>
  request<Ambulance>("/api/v1/ambulances", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateAmbulance = (
  ambulanceId: string,
  payload: AmbulanceUpdatePayload
) =>
  request<AmbulanceMutationResponse>(
    `/api/v1/ambulances/${encodeURIComponent(ambulanceId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );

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
// 10. HOSPITAL MANAGEMENT
// --------------------------------------------------

export const getHospitals = () =>
  request<Hospital[]>("/api/v1/hospitals");

export const createHospital = (
  payload: HospitalCreatePayload
) =>
  request<HospitalMutationResponse>("/api/v1/hospitals", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateHospital = (
  hospitalId: string,
  payload: HospitalUpdatePayload
) =>
  request<HospitalMutationResponse>(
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
// 11. EMERGENCY REQUEST MANAGEMENT
// --------------------------------------------------

export type EmergencyRequestCreatePayload = {
  caller_name: string;
  contact_number: string;
  pickup_address: string;
  emergency_type: string;
  priority: string;
  notes?: string;
  latitude?: number | null;
  longitude?: number | null;
};

export type EmergencyRequestUpdatePayload = Partial<
  EmergencyRequestCreatePayload
>;

export const getRequests = () =>
  request<EmergencyRequest[]>("/api/v1/emergency-requests");

export const createRequest = (
  payload: EmergencyRequestCreatePayload
) =>
  request<EmergencyRequest>("/api/v1/emergency-requests", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateRequest = (
  requestId: string,
  payload: EmergencyRequestUpdatePayload
) =>
  request<EmergencyRequestMutationResponse>(
    `/api/v1/emergency-requests/${encodeURIComponent(requestId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );

// Delete a fictional demonstration emergency request only.
export const deleteRequest = (requestId: string) =>
  request<{
    message: string;
    request: {
      id: string;
      pickup_address: string;
      emergency_type: string;
      status: string;
    };
  }>(
    `/api/v1/emergency-requests/${encodeURIComponent(requestId)}`,
    {
      method: "DELETE",
    }
  );

// --------------------------------------------------
// 12. SMART AMBULANCE AND HOSPITAL MATCHING
// --------------------------------------------------

export const getEmergencyMatching = (requestId: string) =>
  request<EmergencyMatchingResult>(
    `/api/v1/emergency-requests/${encodeURIComponent(requestId)}/matching`
  );

// --------------------------------------------------
// 13. DRIVER DASHBOARD API
// --------------------------------------------------

export const getDriverRequests = () =>
  request<DriverRequestsResponse>("/api/v1/driver/requests");

export const getDriverAssignments = () =>
  request<DriverAssignmentsResponse>("/api/v1/driver/assignments");

export const acceptDriverRequest = (
  requestId: string,
  ambulanceId: string
) =>
  request<DriverAcceptResponse>(
    `/api/v1/driver/requests/${encodeURIComponent(requestId)}/accept`,
    {
      method: "POST",
      body: JSON.stringify({
        ambulance_id: ambulanceId,
      }),
    }
  );

// --------------------------------------------------
// 14. DRIVER ASSIGNMENT STATUS UPDATE
// --------------------------------------------------

export const updateDriverAssignmentStatus = (
  assignmentId: string,
  status: DriverAssignmentStatus
) =>
  request<DriverAssignmentStatusResponse>(
    `/api/v1/driver/assignments/${encodeURIComponent(assignmentId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
