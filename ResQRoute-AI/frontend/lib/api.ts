const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

const DRIVER_TOKEN_KEY = "resqroute_driver_token";

// --------------------------------------------------
// 1. DRIVER AUTHENTICATION TYPES
// --------------------------------------------------

export type DriverLoginResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  mode: string;
  driver: {
    id: string;
    username: string;
    full_name: string;
  };
  security_notice?: string;
};

export type CurrentDriver = {
  id: string;
  username: string;
  full_name: string;
};

export type DriverLogoutResponse = {
  message?: string;
  [key: string]: unknown;
};

// --------------------------------------------------
// 2. CORE TYPES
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
// 3. MATCHING SCORE TYPES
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
// 4. EMERGENCY MATCHING RESULT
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
// 5. DRIVER DASHBOARD TYPES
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
  contact_number: string | null;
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

// --------------------------------------------------
// 6. DRIVER ASSIGNMENT LIFECYCLE TYPES
// --------------------------------------------------

export type DriverAssignmentLifecycleStatus =
  | "assigned"
  | "en_route"
  | "arrived"
  | "transporting"
  | "completed"
  | "cancelled";

export type DriverAssignmentStatus =
  | "en_route"
  | "arrived"
  | "transporting"
  | "completed";

export type DriverNavigationStage = "pickup" | "hospital";

export type DriverAcceptResponse = {
  success: boolean;
  mode: "simulation" | string;
  message: string;
  assignment: {
    id: string;
    emergency_request_id: string;
    ambulance_id: string;
    driver_id?: string;
    hospital_id?: string | null;
    status: DriverAssignmentLifecycleStatus;
    assigned_at: string;
  };
  request: {
    id: string;
    status: string;
    pickup_latitude?: number | null;
    pickup_longitude?: number | null;
  };
  ambulance: {
    id: string;
    vehicle_code: string;
    status: AmbulanceStatus;
  };
  hospital?: {
    id: string;
    name: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
    specialties: string[];
  } | null;
  hospital_selection?: string;
  dispatch_triggered: false;
  real_world_action: false;
};

export type DriverVehiclePresenceStatus =
  | "with_vehicle"
  | "away_from_vehicle"
  | "unconfirmed";

export type DriverVehiclePresenceResponse = {
  success: boolean;
  message: string;
  ambulance_id: string;
  assignment_id: string;
  presence_status: DriverVehiclePresenceStatus;
  last_confirmed_at: string | null;
  updated_at: string;
  qr_checked_at?: string | null;
};

// --------------------------------------------------
// 6A. AMBULANCE QR CHECK-IN TYPES
// --------------------------------------------------

export type DriverQRCheckInPayload = {
  qr_token: string;
};

export type DriverQRCheckInResponse = {
  success: boolean;
  mode: "simulation" | string;
  qr_check_in_success: boolean;
  message: string;
  ambulance_id: string;
  assignment_id: string;
  vehicle_code: string;
  presence_status: DriverVehiclePresenceStatus;
  qr_checked_at: string;
  updated_at: string;
  dispatch_triggered: false;
  real_world_action: false;
};

export type DriverAssignment = {
  assignment_id: string;
  driver_id?: string;
  request_id: string;
  ambulance_id: string;

  assignment_status: DriverAssignmentLifecycleStatus;
  assigned_at: string;

  caller_name: string;
  contact_number: string | null;
  pickup_address: string;
  pickup_latitude: number | null;
  pickup_longitude: number | null;

  emergency_type: string;
  priority: string;
  request_status: string;

  vehicle_code: string;
  operator_name: string;
  vehicle_type: string;
  ambulance_status: AmbulanceStatus;

  // Last recorded ambulance coordinates (driver-phone GPS in this prototype).
  ambulance_latitude: number | null;
  ambulance_longitude: number | null;

  hospital_id: string | null;
  hospital_name: string | null;
  hospital_address: string | null;
  hospital_latitude: number | null;
  hospital_longitude: number | null;
  hospital_specialties: string[] | null;

  vehicle_presence_status: DriverVehiclePresenceStatus;
  vehicle_presence_confirmed_at: string | null;
  vehicle_presence_updated_at: string | null;
  vehicle_presence_qr_checked_at: string | null;

  navigation_stage: DriverNavigationStage;
};

export type DriverAssignmentsResponse = {
  mode: "simulation" | string;
  assignments: DriverAssignment[];
  dispatch_triggered: false;
  message: string;
};

// --------------------------------------------------
// 7. ASSIGNMENT STATUS UPDATE RESPONSE
// --------------------------------------------------

export type DriverAssignmentStatusResponse = {
  success: boolean;
  mode: "simulation" | string;
  message: string;
  assignment: {
    assignment_id: string;
    status: DriverAssignmentLifecycleStatus;
    assigned_at: string;
  };
  previous_status: DriverAssignmentLifecycleStatus;
  new_status: DriverAssignmentLifecycleStatus;
  navigation_stage: DriverNavigationStage;
  ambulance_released: boolean;
  dispatch_triggered: false;
  real_world_action: false;
};

// --------------------------------------------------
// 8. COMMON API RESPONSE TYPES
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
// 9. ADMIN DRIVER MANAGEMENT TYPES
// --------------------------------------------------

export type AdminDriver = {
  id: string;
  username: string;
  full_name: string;
  phone_number: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type AdminDriversResponse = {
  total: number;
  drivers: AdminDriver[];
};

export type AdminCreateDriverResponse = {
  message: string;
  driver: {
    id: string;
    username: string;
    full_name: string;
    is_active: boolean;
    created_at: string;
  };
};

export type AdminDriverMutationResponse = {
  message: string;
  driver: {
    id: string;
    username: string;
    full_name: string;
    is_active: boolean;
  };
};

// --------------------------------------------------
// 10. DRIVER SESSION HELPERS
// --------------------------------------------------

export const getDriverToken = (): string | null => {
  if (typeof window === "undefined") return null;

  return sessionStorage.getItem(DRIVER_TOKEN_KEY);
};

const saveDriverToken = (token: string) => {
  if (typeof window !== "undefined") {
    sessionStorage.setItem(DRIVER_TOKEN_KEY, token);
  }
};

export const clearDriverToken = () => {
  if (typeof window !== "undefined") {
    sessionStorage.removeItem(DRIVER_TOKEN_KEY);
  }
};

export const isDriverLoggedIn = (): boolean => {
  return Boolean(getDriverToken());
};

// --------------------------------------------------
// 11. COMMON API REQUEST FUNCTION
// --------------------------------------------------

async function request<T>(
  path: string,
  options?: RequestInit,
  authenticated = false
): Promise<T> {
  const headers = new Headers(options?.headers);

  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (authenticated) {
    const token = getDriverToken();

    if (!token) {
      throw new Error("Please log in as a driver first.");
    }

    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));

    const message =
      body?.detail ||
      body?.message ||
      `API request failed (${response.status})`;

    if (authenticated && response.status === 401) {
      clearDriverToken();
    }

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
// 12. DRIVER AUTHENTICATION API
// --------------------------------------------------

export const loginDriver = async (
  username: string
): Promise<DriverLoginResponse> => {
  const result = await request<DriverLoginResponse>(
    "/api/v1/driver-auth/login",
    {
      method: "POST",
      body: JSON.stringify({
        username: username.trim(),
      }),
    }
  );

  saveDriverToken(result.access_token);

  return result;
};

export const getCurrentDriver = () =>
  request<CurrentDriver>(
    "/api/v1/driver-auth/me",
    undefined,
    true
  );

export const logoutDriver = async (): Promise<DriverLogoutResponse> => {
  try {
    return await request<DriverLogoutResponse>(
      "/api/v1/driver-auth/logout",
      {
        method: "POST",
      },
      true
    );
  } finally {
    clearDriverToken();
  }
};

// --------------------------------------------------
// 13. HEALTH AND DASHBOARD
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
// 14. AMBULANCE MANAGEMENT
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
// 15. HOSPITAL MANAGEMENT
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
// 16. EMERGENCY REQUEST MANAGEMENT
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
  preferred_ambulance_id?: string | null;
  mobile_profile_id?: string | null;
};

export type EmergencyRequestUpdatePayload = Partial<
  EmergencyRequestCreatePayload
>;

export const getRequests = () =>
  request<EmergencyRequest[]>("/api/v1/emergency-requests");

export const createRequest = async (
  payload: EmergencyRequestCreatePayload
): Promise<EmergencyRequest> => {
  const response = await request<{
    success: boolean;
    request: EmergencyRequest;
    distribution?: {
      maximum_recipients: number;
      offered_driver_count: number;
      offered_drivers: Array<{
        driver_id: string;
        distance_km: number;
        delivery_status: string;
      }>;
      matching_method: string;
    };
  }>("/api/v1/emergency-requests", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  if (!response?.success || !response.request?.id) {
    throw new Error(
      "The server did not return a valid created request."
    );
  }

  return response.request;
};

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

export const deleteRequest = (requestId: string, profileId: string) =>
  request<{
    message: string;
    request: {
      id: string;
      status: string;
    };
  }>(
    `/api/v1/emergency-requests/${encodeURIComponent(requestId)}?profile_id=${encodeURIComponent(profileId)}`,
    {
      method: "DELETE",
    }
  );

// --------------------------------------------------
// 17. SMART AMBULANCE AND HOSPITAL MATCHING
// --------------------------------------------------

export const getEmergencyMatching = (requestId: string) =>
  request<EmergencyMatchingResult>(
    `/api/v1/emergency-requests/${encodeURIComponent(requestId)}/matching`
  );

// --------------------------------------------------
// 18. DRIVER DASHBOARD API
// --------------------------------------------------

export const getDriverRequests = () =>
  request<DriverRequestsResponse>(
    "/api/v1/driver/requests",
    undefined,
    true
  );

export const getDriverAssignments = () =>
  request<DriverAssignmentsResponse>(
    "/api/v1/driver/assignments",
    undefined,
    true
  );

export type RequesterAssignedDriverContact = {
  assigned: boolean;
  request_status: string;
  assignment_status: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  accepted_at: string | null;
  started_at: string | null;
  completed_at: string | null;
};

export const getRequesterAssignedDriverContact = (
  requestId: string,
  profileId: string
) =>
  request<RequesterAssignedDriverContact>(
    `/api/v1/driver/requests/${encodeURIComponent(requestId)}/assigned-driver?profile_id=${encodeURIComponent(profileId)}`
  );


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
    },
    true
  );

// --------------------------------------------------
// 19. DRIVER ASSIGNMENT STATUS UPDATE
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
    },
    true
  );

// --------------------------------------------------
// 20. DRIVER VEHICLE PRESENCE API
// --------------------------------------------------

export const updateDriverVehiclePresence = (
  assignmentId: string,
  presence_status: "with_vehicle" | "away_from_vehicle"
) =>
  request<DriverVehiclePresenceResponse>(
    `/api/v1/driver/assignments/${encodeURIComponent(
      assignmentId
    )}/vehicle-presence`,
    {
      method: "PATCH",
      body: JSON.stringify({ presence_status }),
    },
    true
  );

// --------------------------------------------------
// 20A. DRIVER AMBULANCE QR CHECK-IN API
// --------------------------------------------------

export const checkInWithAmbulanceQR = (
  assignmentId: string,
  qrToken: string
) =>
  request<DriverQRCheckInResponse>(
    `/api/v1/driver/assignments/${encodeURIComponent(
      assignmentId
    )}/qr-check-in`,
    {
      method: "POST",
      body: JSON.stringify({
        qr_token: qrToken.trim(),
      }),
    },
    true
  );

// --------------------------------------------------
// 21. DRIVER LIVE GPS API
// --------------------------------------------------

export type DriverGPSLocationPayload = {
  latitude: number;
  longitude: number;
};

export type DriverGPSLocationResponse = {
  success: boolean;
  mode: string;
  message: string;
  assignment_id: string;
  ambulance: {
    ambulance_id: string;
    vehicle_code: string;
    latitude: number;
    longitude: number;
    updated_at: string;
  };
  location: {
    location_id: string;
    latitude: number;
    longitude: number;
    recorded_at: string;
  };
  real_world_dispatch: false;
};

export const updateDriverGPSLocation = (
  payload: DriverGPSLocationPayload
) =>
  request<DriverGPSLocationResponse>(
    "/api/v1/driver/gps/location",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );

// --------------------------------------------------
// 22. ADMIN DRIVER MANAGEMENT API
// --------------------------------------------------

export const getAdminDrivers = async (
  adminPassword: string
): Promise<AdminDriversResponse> => {
  const response = await fetch("/api/admin/drivers", {
    method: "GET",
    headers: {
      "x-admin-password": adminPassword,
    },
    cache: "no-store",
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result?.detail || "Could not load driver accounts."
    );
  }

  return result as AdminDriversResponse;
};

export const adminCreateDriver = async (
  adminPassword: string,
  username: string,
  fullName: string,
  phoneNumber: string
): Promise<AdminCreateDriverResponse> => {
  const response = await fetch("/api/admin/drivers", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    cache: "no-store",
    body: JSON.stringify({
      adminPassword,
      username: username.trim(),
      full_name: fullName.trim(),
      phone_number: phoneNumber.trim(),
    }),
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result?.detail || "Could not create the driver account."
    );
  }

  return result as AdminCreateDriverResponse;
};

export const adminUpdateDriverPhone = async (
  adminPassword: string,
  driverId: string,
  phoneNumber: string
): Promise<AdminDriverMutationResponse> => {
  const response = await fetch(
    `/api/admin/drivers/${encodeURIComponent(driverId)}/phone`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        adminPassword,
        phone_number: phoneNumber.trim(),
      }),
    }
  );
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result?.detail || "Could not update driver phone number.");
  }
  return result as AdminDriverMutationResponse;
};

export const adminDisableDriver = async (
  adminPassword: string,
  driverId: string
): Promise<AdminDriverMutationResponse> => {
  const response = await fetch(
    `/api/admin/drivers/${encodeURIComponent(driverId)}/disable`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      cache: "no-store",
      body: JSON.stringify({ adminPassword }),
    }
  );

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result?.detail || "Could not disable the driver account."
    );
  }

  return result as AdminDriverMutationResponse;
};

// --------------------------------------------------
// 23. ADMIN LIVE GPS LOCATIONS API
// --------------------------------------------------

export type AdminGPSLocation = {
  ambulance_id: string;
  vehicle_code: string;
  vehicle_type: string;
  status: string;
  latitude: number;
  longitude: number;
  recorded_at: string;
  last_used_at: string | null;
};

export type AdminGPSLocationsResponse = AdminGPSLocation[];

export const getAdminGPSLocations = async (
  adminPassword: string
): Promise<AdminGPSLocationsResponse> => {
  const response = await fetch("/api/admin/tracking/locations", {
    method: "GET",
    headers: {
      "x-admin-password": adminPassword,
    },
    cache: "no-store",
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      result?.detail || "Could not load ambulance GPS locations."
    );
  }

  if (!Array.isArray(result)) {
    throw new Error("The GPS endpoint returned an unexpected response.");
  }

  return result as AdminGPSLocationsResponse;
};


// --------------------------------------------------
// 24. ADMIN AMBULANCE QR MANAGEMENT API
// --------------------------------------------------

export type AdminAmbulanceQRResponse = {
  success: boolean;
  message: string;
  ambulance?: {
    ambulance_id?: string;
    vehicle_code?: string;
    qr_token?: string;
    qr_payload?: string;
    [key: string]: unknown;
  };
  qr_token?: string;
  qr_payload?: string;
};

export type AdminAmbulanceQRRevokeResponse = {
  success: boolean;
  message: string;
  ambulance?: {
    ambulance_id?: string;
    vehicle_code?: string;
    [key: string]: unknown;
  };
};

// Generate or regenerate an ambulance QR token.
export const adminGenerateAmbulanceQR = async (
  adminPassword: string,
  ambulanceId: string
): Promise<AdminAmbulanceQRResponse> => {
  const response = await fetch(
    `/api/admin/ambulances/${encodeURIComponent(ambulanceId)}/qr`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      cache: "no-store",
      body: JSON.stringify({
        adminPassword,
      }),
    }
  );

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result?.detail ||
      result?.message ||
      "Could not generate the ambulance QR code."
    );
  }

  return result as AdminAmbulanceQRResponse;
};

// Revoke an ambulance QR token.
export const adminRevokeAmbulanceQR = async (
  adminPassword: string,
  ambulanceId: string
): Promise<AdminAmbulanceQRRevokeResponse> => {
  const response = await fetch(
    `/api/admin/ambulances/${encodeURIComponent(ambulanceId)}/qr`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      cache: "no-store",
      body: JSON.stringify({
        adminPassword,
      }),
    }
  );

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result?.detail ||
      result?.message ||
      "Could not revoke the ambulance QR code."
    );
  }

  return result as AdminAmbulanceQRRevokeResponse;
};


// --------------------------------------------------
// 25. USER ACCOUNT AND PROFILE API
// --------------------------------------------------

const USER_TOKEN_KEY = "resqroute_user_token";

export type UserProfile = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  emergency_contact: string | null;
  home_address: string | null;
  blood_group: string | null;
  medical_notes: string | null;
};

export type UserAuthResponse = {
  message: string;
  access_token: string;
  token_type: string;
  expires_in: number;
  user: {
    id: string;
    full_name: string;
    email: string | null;
  };
};

export type UserProfileUpdatePayload = {
  full_name: string;
  phone?: string | null;
  emergency_contact?: string | null;
  home_address?: string | null;
  blood_group?: string | null;
  medical_notes?: string | null;
};

export const getUserToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(USER_TOKEN_KEY);
};

const saveUserToken = (token: string) => {
  if (typeof window !== "undefined") {
    localStorage.setItem(USER_TOKEN_KEY, token);
  }
};

export const clearUserToken = () => {
  if (typeof window !== "undefined") {
    localStorage.removeItem(USER_TOKEN_KEY);
  }
};

export const isUserLoggedIn = (): boolean => {
  return Boolean(getUserToken());
};

async function userRequest<T>(
  path: string,
  options?: RequestInit,
  authenticated = false
): Promise<T> {
  const headers = new Headers(options?.headers);

  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (authenticated) {
    const token = getUserToken();

    if (!token) {
      throw new Error("Please log in to continue.");
    }

    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));

    const message =
      body?.detail ||
      body?.message ||
      `Request failed (${response.status})`;

    if (authenticated && response.status === 401) {
      clearUserToken();
    }

    throw new Error(
      typeof message === "string"
        ? message
        : JSON.stringify(message)
    );
  }

  return response.json();
}

export const registerUser = async (
  fullName: string,
  email: string,
  password: string
): Promise<UserAuthResponse> => {
  const result = await userRequest<UserAuthResponse>(
    "/api/v1/user-auth/register",
    {
      method: "POST",
      body: JSON.stringify({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      }),
    }
  );

  saveUserToken(result.access_token);
  return result;
};

export const loginUser = async (
  email: string,
  password: string
): Promise<UserAuthResponse> => {
  const result = await userRequest<UserAuthResponse>(
    "/api/v1/user-auth/login",
    {
      method: "POST",
      body: JSON.stringify({
        email: email.trim(),
        password,
      }),
    }
  );

  saveUserToken(result.access_token);
  return result;
};
// --------------------------------------------------
// PHONE OTP AUTHENTICATION — DEMO MODE
// --------------------------------------------------

export type PhoneOtpRequestResponse = {
  message: string;
  phone: string;
  demo_otp: string;
  expires_in: number;
  resend_after: number;
};

export const requestPhoneOtp = async (
  phone: string,
  fullName?: string
): Promise<PhoneOtpRequestResponse> => {
  return userRequest<PhoneOtpRequestResponse>(
    "/api/v1/user-auth/phone/request-otp",
    {
      method: "POST",
      body: JSON.stringify({
        phone: phone.trim(),
        full_name: fullName?.trim() || null,
      }),
    }
  );
};

export const verifyPhoneOtp = async (
  phone: string,
  otp: string,
  fullName?: string
): Promise<UserAuthResponse> => {
  const result = await userRequest<UserAuthResponse>(
    "/api/v1/user-auth/phone/verify-otp",
    {
      method: "POST",
      body: JSON.stringify({
        phone: phone.trim(),
        otp: otp.trim(),
        full_name: fullName?.trim() || null,
      }),
    }
  );

  saveUserToken(result.access_token);

  return result;
};

export const getUserProfile = async (): Promise<UserProfile> => {
  const result = await userRequest<{ profile: UserProfile }>(
    "/api/v1/user-profile",
    undefined,
    true
  );

  return result.profile;
};

export const updateUserProfile = async (
  payload: UserProfileUpdatePayload
): Promise<UserProfile> => {
  const result = await userRequest<{ profile: UserProfile }>(
    "/api/v1/user-profile",
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    true
  );

  return result.profile;
};

export const logoutUser = async (): Promise<void> => {
  try {
    await userRequest(
      "/api/v1/user-auth/logout",
      { method: "POST" },
      true
    );
  } finally {
    clearUserToken();
  }
};


// --------------------------------------------------
// 26. ANONYMOUS MOBILE PROFILE API
// --------------------------------------------------

const MOBILE_PROFILE_ID_KEY = "resqroute_mobile_profile_id";

export type MobileGuestProfile = {
  profile_id: string;
  full_name: string;
  phone: string;
  emergency_contact: string;
  home_address: string;
  blood_group: string;
  medical_notes: string;
  created_at?: string;
  updated_at?: string;
};

export type MobileGuestProfileUpdatePayload = {
  full_name?: string;
  phone?: string | null;
  emergency_contact?: string | null;
  home_address?: string | null;
  blood_group?: string | null;
  medical_notes?: string | null;
};

// Generate one anonymous ID and keep it on this browser/device.
export const getOrCreateMobileProfileId = (): string => {
  if (typeof window === "undefined") {
    throw new Error("Mobile profile is only available in the browser.");
  }

  let profileId = localStorage.getItem(MOBILE_PROFILE_ID_KEY);

  if (!profileId) {
    profileId =
      typeof crypto !== "undefined" &&
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
            /[xy]/g,
            (character) => {
              const random = Math.floor(Math.random() * 16);
              const value =
                character === "x" ? random : (random & 0x3) | 0x8;
              return value.toString(16);
            }
          );

    localStorage.setItem(MOBILE_PROFILE_ID_KEY, profileId);
  }

  return profileId;
};

// Load or automatically create the anonymous profile in Neon.
export const getMobileGuestProfile = async (
  profileId: string
): Promise<MobileGuestProfile> => {
  return request<MobileGuestProfile>(
    `/api/v1/mobile-profile/${encodeURIComponent(profileId)}`
  );
};

// Save changes to the anonymous profile in Neon.
export const saveMobileGuestProfile = async (
  profileId: string,
  payload: MobileGuestProfileUpdatePayload
): Promise<MobileGuestProfile> => {
  const result = await request<{
    message: string;
    profile: MobileGuestProfile;
  }>(
    `/api/v1/mobile-profile/${encodeURIComponent(profileId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );

  return result.profile;
};

