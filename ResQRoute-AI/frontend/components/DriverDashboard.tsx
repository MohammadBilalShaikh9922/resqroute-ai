
"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Ambulance,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Truck,
  Activity,
  Navigation,
  Flag,
  LogOut,
  User,
  LockKeyhole,
  LocateFixed,
  Radio,
  Square,
  CarFront,
  UserRound,
} from "lucide-react";

import AmbulanceQRScanner from "./AmbulanceQRScanner";
import {
  acceptDriverRequest,
  getDriverRequests,
  getDriverAssignments,
  updateDriverAssignmentStatus,
  updateDriverGPSLocation,
  updateDriverVehiclePresence,
  loginDriver,
  getCurrentDriver,
  logoutDriver,
  isDriverLoggedIn,
  type CurrentDriver,
  type DriverAvailableAmbulance,
  type DriverEmergencyRequest,
  type DriverAssignment,
  type DriverAssignmentStatus,
} from "../lib/api";

const DriverNavigationMap = dynamic(
  () => import("./DriverNavigationMap"),
  {
    ssr: false,
    loading: () => (
      <div style={styles.mapLoading}>
        <RefreshCw size={18} className="driver-spin" />
        Loading navigation map...
      </div>
    ),
  }
);

type AcceptanceResult = {
  requestId: string;
  message: string;
  vehicleCode: string;
};

type GPSPosition = {
  latitude: number;
  longitude: number;
};

type VehiclePresenceStatus =
  | "with_vehicle"
  | "away_from_vehicle"
  | "unconfirmed";

const priorityColor: Record<string, string> = {
  critical: "#dc2626",
  high: "#ea580c",
  medium: "#ca8a04",
  low: "#16a34a",
};

const nextStatus: Record<
  string,
  { status: DriverAssignmentStatus; label: string }
> = {
  assigned: {
    status: "en_route",
    label: "Start Journey to Pickup",
  },
  en_route: {
    status: "arrived",
    label: "Mark Arrived at Pickup",
  },
  arrived: {
    status: "transporting",
    label: "Start Hospital Journey",
  },
  transporting: {
    status: "completed",
    label: "Complete Assignment",
  },
};

function getCoordinate(
  latitude: number | null | undefined,
  longitude: number | null | undefined
): GPSPosition | null {
  if (
    latitude === null ||
    latitude === undefined ||
    longitude === null ||
    longitude === undefined ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  return { latitude, longitude };
}

const MAX_PHONE_DISTANCE_METRES = 30;

function calculateDistanceMetres(
  first: GPSPosition,
  second: GPSPosition
): number {
  const earthRadius = 6371000;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

  const latitudeDifference = toRadians(
    second.latitude - first.latitude
  );

  const longitudeDifference = toRadians(
    second.longitude - first.longitude
  );

  const firstLatitude = toRadians(first.latitude);
  const secondLatitude = toRadians(second.latitude);

  const a =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(firstLatitude) *
      Math.cos(secondLatitude) *
      Math.sin(longitudeDifference / 2) ** 2;

  return (
    earthRadius *
    2 *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  );
}

function getPresenceLabel(status: VehiclePresenceStatus) {
  if (status === "with_vehicle") return "WITH VEHICLE";
  if (status === "away_from_vehicle") return "AWAY FROM VEHICLE";
  return "UNCONFIRMED";
}

export default function DriverDashboard() {
  const [driver, setDriver] = useState<CurrentDriver | null>(null);
  const [username, setUsername] = useState("");
  const [authChecking, setAuthChecking] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const [requests, setRequests] = useState<DriverEmergencyRequest[]>([]);
  const [ambulances, setAmbulances] = useState<DriverAvailableAmbulance[]>([]);
  const [assignments, setAssignments] = useState<DriverAssignment[]>([]);
  const [presenceUpdatingId, setPresenceUpdatingId] = useState<string | null>(
    null
  );

  const [selectedAmbulances, setSelectedAmbulances] = useState<
    Record<string, string>
  >({});

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [updatingAssignmentId, setUpdatingAssignmentId] = useState<
    string | null
  >(null);

  const [error, setError] = useState("");
  const [statusSuccess, setStatusSuccess] = useState("");
  const [success, setSuccess] = useState<AcceptanceResult | null>(null);

  const [gpsTracking, setGpsTracking] = useState(false);
  const [gpsStarting, setGpsStarting] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const [gpsPosition, setGpsPosition] = useState<GPSPosition | null>(null);
  const [gpsLastUpdated, setGpsLastUpdated] = useState("");

  const gpsWatchId = useRef<number | null>(null);
  const gpsSending = useRef(false);
  const gpsLastSentAt = useRef(0);
  const gpsAllowed = useRef(false);
  const gpsAssignmentId = useRef<string | null>(null);

  const [phoneMovementWarning, setPhoneMovementWarning] = useState<{
    assignmentId: string;
    distance: number;
  } | null>(null);

  const gpsReferencePosition = useRef<{
    assignmentId: string;
    position: GPSPosition;
  } | null>(null);

  const stopGPSTracking = useCallback(() => {
    if (
      gpsWatchId.current !== null &&
      typeof navigator !== "undefined" &&
      navigator.geolocation
    ) {
      navigator.geolocation.clearWatch(gpsWatchId.current);
    }

    gpsWatchId.current = null;
    gpsSending.current = false;
    gpsLastSentAt.current = 0;

    setGpsTracking(false);
    setGpsStarting(false);
    gpsReferencePosition.current = null;
    setPhoneMovementWarning(null);
  }, []);

  const loadDashboard = useCallback(
    async (showLoader = true) => {
      if (showLoader) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      setError("");

      try {
        const [requestResult, assignmentResult] = await Promise.all([
          getDriverRequests(),
          getDriverAssignments(),
        ]);

        const currentAssignments = assignmentResult.assignments;

        setRequests(requestResult.requests);
        setAmbulances(requestResult.available_ambulances);
        setAssignments(currentAssignments);

        setSelectedAmbulances((previous) => {
          const next: Record<string, string> = {};

          requestResult.requests.forEach((request) => {
            const previousSelection = previous[request.id];

            const stillAvailable =
              requestResult.available_ambulances.some(
                (ambulance) => ambulance.id === previousSelection
              );

            if (stillAvailable && previousSelection) {
              next[request.id] = previousSelection;
            } else if (requestResult.available_ambulances.length > 0) {
              next[request.id] = requestResult.available_ambulances[0].id;
            }
          });

          return next;
        });

        const activeAssignment = currentAssignments.find(
          (assignment) =>
            assignment.assignment_status !== "completed" &&
            assignment.assignment_status !== "cancelled"
        );

        if (
          !activeAssignment ||
          activeAssignment.vehicle_presence_status !== "with_vehicle"
        ) {
          gpsAllowed.current = false;
          gpsAssignmentId.current = null;
          stopGPSTracking();
          setGpsPosition(null);
          setGpsLastUpdated("");
        } else {
          gpsAllowed.current = true;
          gpsAssignmentId.current = activeAssignment.assignment_id;
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load the driver dashboard."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [stopGPSTracking]
  );

  const handleVehiclePresenceChange = async (
    assignment: DriverAssignment,
    presenceStatus: "with_vehicle" | "away_from_vehicle"
  ) => {
    const assignmentId = assignment.assignment_id;

    if (presenceUpdatingId === assignmentId) return;

    if (presenceStatus === "away_from_vehicle") {
      gpsAllowed.current = false;
      gpsAssignmentId.current = null;
      stopGPSTracking();
      setGpsPosition(null);
      setGpsLastUpdated("");
      setGpsError("");
    }

    setPresenceUpdatingId(assignmentId);
    setError("");
    setSuccess(null);
    setStatusSuccess("");

    try {
      const response = await updateDriverVehiclePresence(
        assignmentId,
        presenceStatus
      );

      setAssignments((current) =>
        current.map((item) =>
          item.assignment_id === assignmentId
            ? {
                ...item,
                vehicle_presence_status: response.presence_status,
                vehicle_presence_confirmed_at: response.last_confirmed_at,
                vehicle_presence_updated_at: response.updated_at,
              }
            : item
        )
      );

      if (response.presence_status === "with_vehicle") {
        gpsAllowed.current = true;
        gpsAssignmentId.current = assignmentId;
        setGpsError("");
        setStatusSuccess(
          "Vehicle presence confirmed. You can now start GPS tracking."
        );
      } else {
        gpsAllowed.current = false;
        gpsAssignmentId.current = null;
        stopGPSTracking();
        setGpsPosition(null);
        setGpsLastUpdated("");
        setStatusSuccess(
          "Marked as away from vehicle. GPS tracking has been stopped."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update vehicle presence."
      );

      if (presenceStatus === "away_from_vehicle") {
        gpsAllowed.current = false;
        gpsAssignmentId.current = null;
        stopGPSTracking();
        setGpsPosition(null);
      }

      await loadDashboard(false);
    } finally {
      setPresenceUpdatingId(null);
    }
  };

  const handleQRCheckInSuccess = (
    assignmentId: string,
    qrCheckedAt: string | null
  ) => {
    setAssignments((current) =>
      current.map((item) =>
        item.assignment_id === assignmentId
          ? {
              ...item,
              vehicle_presence_qr_checked_at: qrCheckedAt,
            }
          : item
      )
    );

    setStatusSuccess(
      "Ambulance QR check-in recorded successfully. Vehicle presence still requires separate driver confirmation."
    );

    setError("");
  };

  useEffect(() => {
    return () => {
      if (
        gpsWatchId.current !== null &&
        typeof navigator !== "undefined" &&
        navigator.geolocation
      ) {
        navigator.geolocation.clearWatch(gpsWatchId.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const checkSession = async () => {
      if (!isDriverLoggedIn()) {
        if (!cancelled) {
          setAuthChecking(false);
          setLoading(false);
        }
        return;
      }

      try {
        const currentDriver = await getCurrentDriver();

        if (cancelled) return;

        setDriver(currentDriver);
        await loadDashboard();
      } catch {
        if (!cancelled) {
          setDriver(null);
          setAuthError(
            "Your driver session is invalid or has expired. Please log in again."
          );
          setLoading(false);
        }
      } finally {
        if (!cancelled) {
          setAuthChecking(false);
        }
      }
    };

    void checkSession();

    return () => {
      cancelled = true;
    };
  }, [loadDashboard]);

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const cleanUsername = username.trim();

    if (!cleanUsername) {
      setAuthError("Please enter your driver username.");
      return;
    }

    setLoginLoading(true);
    setAuthError("");

    try {
      await loginDriver(cleanUsername);
      const currentDriver = await getCurrentDriver();

      setDriver(currentDriver);
      setUsername("");
      setAuthError("");

      await loadDashboard();
    } catch (err) {
      setDriver(null);
      setAuthError(
        err instanceof Error
          ? err.message
          : "Login failed. Please check your username."
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    gpsAllowed.current = false;
    gpsAssignmentId.current = null;
    stopGPSTracking();

    setLogoutLoading(true);
    setError("");
    setSuccess(null);
    setStatusSuccess("");

    try {
      await logoutDriver();
    } catch {
      // Do not expose or log authentication tokens.
    } finally {
      setDriver(null);
      setRequests([]);
      setAmbulances([]);
      setAssignments([]);
      setSelectedAmbulances({});
      setGpsPosition(null);
      setGpsLastUpdated("");
      setGpsError("");
      setLoading(false);
      setLogoutLoading(false);
      setAuthError("You have been logged out.");
    }
  };

  const startGPSTracking = () => {
    if (gpsWatchId.current !== null) return;

    const activeAssignment = assignments.find(
      (assignment) =>
        assignment.assignment_status !== "completed" &&
        assignment.assignment_status !== "cancelled"
    );

    if (!activeAssignment) {
      setGpsError("No active assignment is available.");
      return;
    }

    if (activeAssignment.vehicle_presence_status !== "with_vehicle") {
      gpsAllowed.current = false;
      gpsAssignmentId.current = null;
      setGpsError("Confirm With Vehicle before starting GPS tracking.");
      return;
    }

    gpsAllowed.current = true;
    gpsAssignmentId.current = activeAssignment.assignment_id;

    if (
      typeof window === "undefined" ||
      !("geolocation" in navigator)
    ) {
      setGpsError(
        "Geolocation is not supported by this browser. Try a supported browser."
      );
      return;
    }

    if (!window.isSecureContext) {
      setGpsError(
        "Location tracking requires a secure HTTPS connection."
      );
      return;
    }

    setGpsError("");
    setGpsPosition(null);
    setGpsLastUpdated("");
    setGpsStarting(true);

    try {
      const watchId = navigator.geolocation.watchPosition(
        async (position) => {
          if (
            !gpsAllowed.current ||
            gpsAssignmentId.current !== activeAssignment.assignment_id
          ) {
            return;
          }

          const currentPosition: GPSPosition = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };

          if (
            !gpsReferencePosition.current ||
            gpsReferencePosition.current.assignmentId !==
              activeAssignment.assignment_id
          ) {
            gpsReferencePosition.current = {
              assignmentId: activeAssignment.assignment_id,
              position: currentPosition,
            };

            setPhoneMovementWarning(null);
          } else {
            const distance = calculateDistanceMetres(
              gpsReferencePosition.current.position,
              currentPosition
            );

            if (distance > MAX_PHONE_DISTANCE_METRES) {
              setPhoneMovementWarning({
                assignmentId: activeAssignment.assignment_id,
                distance: Math.round(distance),
              });
            }
          }

          setGpsPosition(currentPosition);

          const now = Date.now();

          if (
            now - gpsLastSentAt.current < 5000 ||
            gpsSending.current
          ) {
            return;
          }

          gpsSending.current = true;
          gpsLastSentAt.current = now;

          try {
            if (
              !gpsAllowed.current ||
              gpsAssignmentId.current !== activeAssignment.assignment_id
            ) {
              return;
            }

            await updateDriverGPSLocation({
              latitude: currentPosition.latitude,
              longitude: currentPosition.longitude,
            });

            if (
              !gpsAllowed.current ||
              gpsAssignmentId.current !== activeAssignment.assignment_id
            ) {
              return;
            }

            setGpsLastUpdated(new Date().toLocaleTimeString("en-IN"));
            setGpsError("");
          } catch (err) {
            if (
              gpsAllowed.current &&
              gpsAssignmentId.current === activeAssignment.assignment_id
            ) {
              setGpsError(
                err instanceof Error
                  ? err.message
                  : "Could not send the GPS update to the server."
              );
            }
          } finally {
            gpsSending.current = false;
          }
        },
        (positionError) => {
          if (
            !gpsAllowed.current ||
            gpsAssignmentId.current !== activeAssignment.assignment_id
          ) {
            return;
          }

          let message = "Unable to retrieve your device location.";

          if (positionError.code === positionError.PERMISSION_DENIED) {
            message =
              "Location permission was denied. Allow location access in your browser settings and try again.";
          } else if (
            positionError.code === positionError.POSITION_UNAVAILABLE
          ) {
            message =
              "Your device location is currently unavailable. Check your device location settings.";
          } else if (positionError.code === positionError.TIMEOUT) {
            message = "The location request timed out. Please try again.";
          }

          setGpsError(message);
          gpsAllowed.current = false;
          gpsAssignmentId.current = null;
          stopGPSTracking();
        },
        {
          enableHighAccuracy: true,
          maximumAge: 5000,
          timeout: 15000,
        }
      );

      gpsWatchId.current = watchId;
      setGpsTracking(true);
      setGpsStarting(false);
    } catch {
      gpsAllowed.current = false;
      gpsAssignmentId.current = null;
      setGpsStarting(false);
      setGpsTracking(false);
      setGpsError("Could not start browser location tracking.");
    }
  };

  const handleAccept = async (request: DriverEmergencyRequest) => {
    const ambulanceId = selectedAmbulances[request.id];

    if (!ambulanceId) {
      setError("Please select an available ambulance first.");
      return;
    }

    const ambulance = ambulances.find(
      (item) => item.id === ambulanceId
    );

    if (!ambulance) {
      setError("The selected ambulance is no longer available.");
      return;
    }

    setAcceptingId(request.id);
    setError("");
    setSuccess(null);
    setStatusSuccess("");

    try {
      const result = await acceptDriverRequest(request.id, ambulanceId);

      setSuccess({
        requestId: request.id,
        message: result.message,
        vehicleCode: ambulance.vehicle_code,
      });

      await loadDashboard(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not accept this demonstration request."
      );

      await loadDashboard(false);
    } finally {
      setAcceptingId(null);
    }
  };

  const handleStatusUpdate = async (
    assignment: DriverAssignment
  ) => {
    const transition = nextStatus[assignment.assignment_status];

    if (!transition) {
      setError("No valid next status is available for this assignment.");
      return;
    }

    setUpdatingAssignmentId(assignment.assignment_id);
    setError("");
    setStatusSuccess("");
    setSuccess(null);

    try {
      const result = await updateDriverAssignmentStatus(
        assignment.assignment_id,
        transition.status
      );

      if (transition.status === "completed") {
        gpsAllowed.current = false;
        gpsAssignmentId.current = null;
        stopGPSTracking();
        setGpsPosition(null);
        setGpsLastUpdated("");
      }

      setStatusSuccess(result.message);
      await loadDashboard(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update the simulated assignment."
      );

      await loadDashboard(false);
    } finally {
      setUpdatingAssignmentId(null);
    }
  };

  const formatDate = (value: string) => {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Time unavailable";
    }

    return date.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const getPriorityStyle = (priority: string) => {
    const normalized = priority?.toLowerCase() || "low";

    return {
      ...styles.priority,
      backgroundColor: priorityColor[normalized] || "#64748b",
    };
  };

  const getStatusAction = (status: string) => {
    if (status === "assigned") {
      return { ...nextStatus.assigned, icon: <Navigation size={16} /> };
    }

    if (status === "en_route") {
      return { ...nextStatus.en_route, icon: <MapPin size={16} /> };
    }

    if (status === "arrived") {
      return { ...nextStatus.arrived, icon: <Flag size={16} /> };
    }

    if (status === "transporting") {
      return { ...nextStatus.transporting, icon: <Ambulance size={16} /> };
    }

    return null;
  };

  if (authChecking) {
    return (
      <main style={styles.authPage}>
        <div style={styles.authCard}>
          <RefreshCw size={28} className="driver-spin" />
          <h2 style={styles.authTitle}>Checking driver session</h2>
          <p style={styles.authDescription}>
            Please wait while your session is verified.
          </p>
        </div>
      </main>
    );
  }

  if (!driver) {
    return (
      <main style={styles.authPage}>
        <div style={styles.authCard}>
          <div style={styles.authIcon}>
            <Truck size={30} />
          </div>

          <div style={styles.eyebrow}>
            <ShieldAlert size={15} />
            RESQROUTE AI / DRIVER MODULE
          </div>

          <h1 style={styles.authTitle}>Driver Login</h1>

          <p style={styles.authDescription}>
            Enter your registered demonstration driver username to access
            the simulated driver dashboard.
          </p>

          {authError && (
            <div role="alert" style={styles.error}>
              <AlertTriangle size={18} />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} style={styles.loginForm}>
            <label htmlFor="driver-username" style={styles.label}>
              Driver username
            </label>

            <div style={styles.inputWrapper}>
              <User size={18} />
              <input
                id="driver-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Enter your username"
                disabled={loginLoading}
                style={styles.loginInput}
                maxLength={50}
                required
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading || !username.trim()}
              style={{
                ...styles.loginButton,
                opacity: loginLoading || !username.trim() ? 0.6 : 1,
              }}
            >
              {loginLoading ? (
                <>
                  <RefreshCw size={17} className="driver-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  <LockKeyhole size={17} />
                  Login to Driver Dashboard
                </>
              )}
            </button>
          </form>

          <div style={styles.securityNotice}>
            <ShieldAlert size={18} />
            <div>
              <strong>Demo authentication only</strong>
              <p>
                This prototype uses username-only access. It is not secure
                authentication and must not be used to protect real driver
                accounts or real emergency operations.
              </p>
            </div>
          </div>

          <p style={styles.authFooter}>
            ResQRoute AI · Demonstration environment
          </p>
        </div>
      </main>
    );
  }

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div style={styles.headerContent}>
          <div style={styles.eyebrow}>
            <Truck size={15} />
            RESQROUTE AI / DRIVER MODULE
          </div>

          <h1 style={styles.title}>Driver Dashboard</h1>

          <p style={styles.subtitle}>
            Review pending demonstration requests and monitor accepted
            simulated assignments.
          </p>

          <div style={styles.driverIdentity}>
            <User size={15} />
            Logged in as <strong>{driver.full_name}</strong>
            <span>({driver.username})</span>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={() => void loadDashboard(false)}
            disabled={
              refreshing ||
              loading ||
              updatingAssignmentId !== null ||
              presenceUpdatingId !== null
            }
            style={styles.refreshButton}
          >
            <RefreshCw
              size={16}
              className={refreshing ? "driver-spin" : ""}
            />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>

          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={logoutLoading}
            style={styles.logoutButton}
          >
            <LogOut size={16} />
            {logoutLoading ? "Logging out..." : "Logout"}
          </button>
        </div>
      </header>

      <div style={styles.notice}>
        <ShieldAlert size={19} />
        <div>
          <strong>Simulation mode only</strong>
          <p>
            All requests and vehicles shown here are demonstration records.
            Accepting requests and updating assignment statuses changes
            demonstration database records only. No emergency services are
            contacted and no real vehicle is dispatched or tracked.
          </p>
        </div>
      </div>

      <div style={styles.securityNotice}>
        <ShieldAlert size={18} />
        <div>
          <strong>Username-only demo access</strong>
          <p>
            This login is for prototype testing only. It does not provide
            secure identity verification and is not suitable for real
            emergency operations.
          </p>
        </div>
      </div>

      {error && (
        <div role="alert" style={styles.error}>
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div role="status" style={styles.success}>
          <CheckCircle2 size={19} />
          <div>
            <strong>Demonstration request accepted</strong>
            <p>{success.message}</p>
            <p>
              Selected vehicle: <strong>{success.vehicleCode}</strong>
            </p>
            <small>Request ID: {success.requestId}</small>
          </div>
        </div>
      )}

      {statusSuccess && (
        <div role="status" style={styles.success}>
          <CheckCircle2 size={19} />
          <div>
            <strong>Assignment updated</strong>
            <p>{statusSuccess}</p>
            <small>
              Simulation only — no real-world action performed.
            </small>
          </div>
        </div>
      )}

      <section style={styles.stats}>
        <div style={styles.statCard}>
          <div style={styles.statIcon}>
            <AlertTriangle size={20} />
          </div>
          <div style={styles.statContent}>
            <strong style={styles.statNumber}>{requests.length}</strong>
            <span style={styles.statLabel}>Pending requests</span>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statIcon}>
            <Ambulance size={20} />
          </div>
          <div style={styles.statContent}>
            <strong style={styles.statNumber}>{ambulances.length}</strong>
            <span style={styles.statLabel}>
              Available demo ambulances
            </span>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statIcon}>
            <Activity size={20} />
          </div>
          <div style={styles.statContent}>
            <strong style={styles.statNumber}>{assignments.length}</strong>
            <span style={styles.statLabel}>
              Active simulated assignments
            </span>
          </div>
        </div>
      </section>

      <section style={styles.section}>
        <div style={styles.sectionHeading}>
          <div style={styles.sectionHeadingContent}>
            <h2 style={styles.sectionTitle}>Active Assignments</h2>
            <p style={styles.sectionDescription}>
              Manage the lifecycle of accepted demonstration requests.
            </p>
          </div>

          <span style={styles.countBadge}>
            {assignments.length} Active
          </span>
        </div>

        {loading ? (
          <div style={styles.empty}>
            <RefreshCw size={23} />
            <p>Loading active assignments...</p>
          </div>
        ) : assignments.length === 0 ? (
          <div style={styles.empty}>
            <Truck size={30} />
            <strong>No active assignments</strong>
            <p>Accepted demonstration requests will appear here.</p>
          </div>
        ) : (
          <div style={styles.assignmentGrid}>
            {assignments.map((assignment) => {
              const action = getStatusAction(
                assignment.assignment_status
              );

              const updating =
                updatingAssignmentId === assignment.assignment_id;

              const presenceUpdating =
                presenceUpdatingId === assignment.assignment_id;

              const presenceStatus: VehiclePresenceStatus =
                assignment.vehicle_presence_status || "unconfirmed";

              const isWithVehicle = presenceStatus === "with_vehicle";
              const isAway = presenceStatus === "away_from_vehicle";

              const pickup = getCoordinate(
                assignment.pickup_latitude,
                assignment.pickup_longitude
              );

              const hospital = getCoordinate(
                assignment.hospital_latitude,
                assignment.hospital_longitude
              );

              const navigationStage =
                assignment.assignment_status === "transporting" ||
                assignment.navigation_stage === "hospital"
                  ? "hospital"
                  : "pickup";

              const visibleGPSPosition = isWithVehicle
                ? gpsPosition
                : null;

              return (
                <article
                  key={assignment.assignment_id}
                  style={styles.assignmentCard}
                >
                  <div style={styles.cardTop}>
                    <span style={getPriorityStyle(assignment.priority)}>
                      {assignment.priority.toUpperCase()}
                    </span>

                    <span style={styles.assignedBadge}>
                      <CheckCircle2 size={13} />
                      {assignment.assignment_status
                        .replace("_", " ")
                        .toUpperCase()}
                    </span>
                  </div>

                  <h3 style={styles.emergencyTitle}>
                    {assignment.emergency_type}
                  </h3>

                  <div style={styles.detail}>
                    <MapPin size={16} />
                    <span>{assignment.pickup_address}</span>
                  </div>

                  <div style={styles.detail}>
                    <Clock3 size={16} />
                    <span>{formatDate(assignment.assigned_at)}</span>
                  </div>

                  <div style={styles.vehiclePanel}>
                    <div style={styles.vehicleHeading}>
                      <Ambulance size={18} />
                      Assigned demonstration ambulance
                    </div>

                    <strong style={styles.vehicleCode}>
                      {assignment.vehicle_code}
                    </strong>

                    <div style={styles.vehicleInfo}>
                      <span>Type: {assignment.vehicle_type}</span>
                      <span>Operator: {assignment.operator_name}</span>
                      <span>
                        Vehicle status: {assignment.ambulance_status}
                      </span>
                    </div>
                  </div>

                  <div style={styles.presencePanel}>
                    <div style={styles.presenceHeading}>
                      <CarFront size={18} />
                      Vehicle Presence Check
                    </div>

                    <p style={styles.presenceDescription}>
                      Confirm whether you are currently with your assigned
                      ambulance. GPS updates are enabled only after you
                      confirm With Vehicle.
                    </p>

                    <div style={styles.presenceStatusRow}>
                      <span
                        style={{
                          ...styles.presenceIndicator,
                          background: isWithVehicle
                            ? "#16a34a"
                            : isAway
                              ? "#dc2626"
                              : "#d97706",
                        }}
                      />

                      <strong
                        style={{
                          color: isWithVehicle
                            ? "#166534"
                            : isAway
                              ? "#b91c1c"
                              : "#92400e",
                        }}
                      >
                        {getPresenceLabel(presenceStatus)}
                      </strong>
                    </div>

                    {assignment.vehicle_presence_confirmed_at && (
                      <p style={styles.presenceTimestamp}>
                        Last confirmed:{" "}
                        {formatDate(
                          assignment.vehicle_presence_confirmed_at
                        )}
                      </p>
                    )}

                    <div style={styles.presenceButtons}>
                      <button
                        type="button"
                        onClick={() =>
                          void handleVehiclePresenceChange(
                            assignment,
                            "with_vehicle"
                          )
                        }
                        disabled={presenceUpdating || isWithVehicle}
                        style={{
                          ...styles.withVehicleButton,
                          opacity:
                            presenceUpdating || isWithVehicle ? 0.55 : 1,
                        }}
                      >
                        {presenceUpdating ? (
                          <RefreshCw size={15} />
                        ) : (
                          <CheckCircle2 size={15} />
                        )}
                        With Vehicle
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void handleVehiclePresenceChange(
                            assignment,
                            "away_from_vehicle"
                          )
                        }
                        disabled={presenceUpdating || isAway}
                        style={{
                          ...styles.awayVehicleButton,
                          opacity:
                            presenceUpdating || isAway ? 0.55 : 1,
                        }}
                      >
                        {presenceUpdating ? (
                          <RefreshCw size={15} />
                        ) : (
                          <UserRound size={15} />
                        )}
                        Away From Vehicle
                      </button>
                    </div>

                    <div style={styles.presenceDisclaimer}>
                      <ShieldAlert size={14} />
                      <span>
                        This is a driver self-report. It does not physically
                        verify the driver's distance from the ambulance.
                      </span>
                    </div>
                  </div>

                  {assignment.assignment_status !== "completed" &&
                    assignment.assignment_status !== "cancelled" && (
                      <AmbulanceQRScanner
                        assignmentId={assignment.assignment_id}
                        vehicleCode={assignment.vehicle_code}
                        onSuccess={(result) => {
                          handleQRCheckInSuccess(
                            assignment.assignment_id,
                            result.qr_checked_at
                          );
                        }}
                      />
                    )}

                  {assignment.vehicle_presence_qr_checked_at && (
                    <div style={styles.qrSuccess}>
                      <CheckCircle2 size={16} />
                      <span>
                        Ambulance QR check-in recorded at{" "}
                        {formatDate(
                          assignment.vehicle_presence_qr_checked_at
                        )}
                        .
                      </span>
                    </div>
                  )}

                  <div style={styles.gpsPanel}>
                    <div style={styles.gpsHeading}>
                      <LocateFixed size={18} />
                      Device GPS Tracking
                    </div>

                    <p style={styles.gpsDescription}>
                      Share this device's location with the demonstration
                      backend while this dashboard remains active.
                    </p>

                    <div style={styles.gpsStatus}>
                      <span
                        style={{
                          ...styles.gpsIndicator,
                          background: gpsTracking
                            ? "#16a34a"
                            : "#94a3b8",
                        }}
                      />

                      <strong>
                        {!isWithVehicle
                          ? isAway
                            ? "GPS stopped — driver away from vehicle"
                            : "GPS disabled — presence unconfirmed"
                          : gpsTracking
                            ? "GPS tracking active"
                            : "GPS tracking stopped"}
                      </strong>
                    </div>

                    {visibleGPSPosition && (
                      <div style={styles.gpsCoordinates}>
                        <span>
                          Latitude:{" "}
                          {visibleGPSPosition.latitude.toFixed(6)}
                        </span>
                        <span>
                          Longitude:{" "}
                          {visibleGPSPosition.longitude.toFixed(6)}
                        </span>
                      </div>
                    )}

                    {isWithVehicle && gpsLastUpdated && (
                      <p style={styles.gpsTimestamp}>
                        Last server update: {gpsLastUpdated}
                      </p>
                    )}

                    {gpsError && (
                      <div role="alert" style={styles.gpsError}>
                        <AlertTriangle size={15} />
                        <span>{gpsError}</span>
                      </div>
                    )}

                    {!isWithVehicle && (
                      <div style={styles.gpsPresenceWarning}>
                        <ShieldAlert size={15} />
                        Confirm With Vehicle above to enable GPS updates.
                      </div>
                    )}

                    {!gpsTracking ? (
                      <button
                        type="button"
                        onClick={startGPSTracking}
                        disabled={
                          gpsStarting ||
                          !isWithVehicle ||
                          assignments.length === 0
                        }
                        style={{
                          ...styles.gpsStartButton,
                          opacity:
                            gpsStarting ||
                            !isWithVehicle ||
                            assignments.length === 0
                              ? 0.5
                              : 1,
                        }}
                      >
                        {gpsStarting ? (
                          <>
                            <RefreshCw size={16} />
                            Starting GPS...
                          </>
                        ) : (
                          <>
                            <Radio size={16} />
                            Start GPS Tracking
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          gpsAllowed.current = false;
                          gpsAssignmentId.current = null;
                          stopGPSTracking();
                        }}
                        style={styles.gpsStopButton}
                      >
                        <Square size={15} />
                        Stop GPS Tracking
                      </button>
                    )}

                    <p style={styles.gpsDisclaimer}>
                      Simulation only. Device location is not independent
                      proof of ambulance location. Accuracy depends on your
                      device and browser. Background tracking is not guaranteed.
                    </p>
                  </div>

                  <DriverNavigationMap
                    driverPosition={visibleGPSPosition}
                    pickup={pickup}
                    hospital={hospital}
                    hospitalName={assignment.hospital_name || null}
                    navigationStage={navigationStage}
                  />

                  {navigationStage === "hospital" && (
                    <div style={styles.hospitalJourneyNotice}>
                      <Ambulance size={17} />
                      <div>
                        <strong>Hospital journey stage</strong>
                        <p>
                          Navigation is now directed to the assigned
                          demonstration hospital.
                        </p>
                      </div>
                    </div>
                  )}

                  {action && (
                    <button
                      type="button"
                      disabled={
                        updating ||
                        updatingAssignmentId !== null ||
                        refreshing ||
                        presenceUpdating
                      }
                      onClick={() =>
                        void handleStatusUpdate(assignment)
                      }
                      style={{
                        ...styles.statusButton,
                        opacity:
                          updating ||
                          updatingAssignmentId !== null ||
                          refreshing ||
                          presenceUpdating
                            ? 0.6
                            : 1,
                      }}
                    >
                      {updating ? (
                        <>
                          <RefreshCw size={16} />
                          Updating...
                        </>
                      ) : (
                        <>
                          {action.icon}
                          {action.label}
                        </>
                      )}
                    </button>
                  )}

                  <div style={styles.assignmentMeta}>
                    <span>
                      Request: {assignment.request_id.slice(0, 8)}
                    </span>
                    <span>
                      Assignment: {assignment.assignment_id.slice(0, 8)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section style={styles.section}>
        <div style={styles.sectionHeading}>
          <div style={styles.sectionHeadingContent}>
            <h2 style={styles.sectionTitle}>
              Pending Emergency Requests
            </h2>
            <p style={styles.sectionDescription}>
              Select an available vehicle to accept a demonstration request.
            </p>
          </div>
        </div>

        {loading ? (
          <div style={styles.empty}>
            <RefreshCw size={23} />
            <p>Loading pending requests...</p>
          </div>
        ) : requests.length === 0 ? (
          <div style={styles.empty}>
            <CheckCircle2 size={30} />
            <strong>No pending requests</strong>
            <p>
              New demonstration requests will appear here when created.
            </p>
          </div>
        ) : (
          <div style={styles.requestGrid}>
            {requests.map((request) => {
              const selectedAmbulance =
                selectedAmbulances[request.id] || "";

              const priority =
                request.priority?.toLowerCase() || "low";

              const busy = acceptingId === request.id;

              return (
                <article key={request.id} style={styles.requestCard}>
                  <div style={styles.cardTop}>
                    <span style={getPriorityStyle(priority)}>
                      {priority.toUpperCase()}
                    </span>

                    <span style={styles.pending}>
                      <Clock3 size={13} />
                      Pending
                    </span>
                  </div>

                  <h3 style={styles.emergencyTitle}>
                    {request.emergency_type}
                  </h3>

                  <div style={styles.detail}>
                    <MapPin size={16} />
                    <span>{request.pickup_address}</span>
                  </div>

                  <div style={styles.detail}>
                    <Clock3 size={16} />
                    <span>{formatDate(request.created_at)}</span>
                  </div>

                  <div style={styles.requestMeta}>
                    <span>Demonstration request</span>
                    <span>ID: {request.id.slice(0, 8)}</span>
                  </div>

                  <label
                    htmlFor={`ambulance-${request.id}`}
                    style={styles.label}
                  >
                    Select available ambulance
                  </label>

                  <select
                    id={`ambulance-${request.id}`}
                    value={selectedAmbulance}
                    disabled={busy || ambulances.length === 0}
                    onChange={(event) =>
                      setSelectedAmbulances((previous) => ({
                        ...previous,
                        [request.id]: event.target.value,
                      }))
                    }
                    style={styles.select}
                  >
                    <option value="">Select an ambulance</option>

                    {ambulances.map((ambulance) => (
                      <option key={ambulance.id} value={ambulance.id}>
                        {ambulance.vehicle_code} — {ambulance.vehicle_type}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={
                      busy ||
                      !selectedAmbulance ||
                      ambulances.length === 0 ||
                      acceptingId !== null ||
                      updatingAssignmentId !== null
                    }
                    onClick={() => void handleAccept(request)}
                    style={{
                      ...styles.acceptButton,
                      opacity:
                        busy ||
                        !selectedAmbulance ||
                        ambulances.length === 0 ||
                        acceptingId !== null ||
                        updatingAssignmentId !== null
                          ? 0.55
                          : 1,
                    }}
                  >
                    {busy ? (
                      <>
                        <RefreshCw size={16} />
                        Accepting...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={16} />
                        Accept Request
                      </>
                    )}
                  </button>

                  {ambulances.length === 0 && (
                    <p style={styles.warningText}>
                      No available demo ambulances. Refresh after checking
                      the fleet records.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {phoneMovementWarning &&
        assignments.some(
          (assignment) =>
            assignment.assignment_id ===
              phoneMovementWarning.assignmentId &&
            assignment.vehicle_presence_status === "with_vehicle"
        ) && (
          <div
            style={styles.movementModalOverlay}
            role="presentation"
          >
            <div
              style={styles.movementModal}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="movement-alert-title"
              aria-describedby="movement-alert-description"
            >
              <div style={styles.movementModalIcon}>
                <AlertTriangle size={32} />
              </div>

              <span style={styles.movementModalBadge}>
                VEHICLE PRESENCE WARNING
              </span>

              <h2
                id="movement-alert-title"
                style={styles.movementModalTitle}
              >
                Phone Movement Detected!
              </h2>

              <p
                id="movement-alert-description"
                style={styles.movementModalDescription}
              >
                Your phone has moved approximately{" "}
                <strong>
                  {phoneMovementWarning.distance} metres
                </strong>{" "}
                from its starting GPS position.
              </p>

              <div style={styles.movementDistance}>
                <span>Movement detected</span>
                <strong>{phoneMovementWarning.distance} m</strong>
                <small>Maximum threshold: 30 metres</small>
              </div>

              <p style={styles.movementModalQuestion}>
                Are you still with your assigned ambulance?
              </p>

              <div style={styles.movementModalButtons}>
                <button
                  type="button"
                  onClick={() => {
                    const assignment = assignments.find(
                      (item) =>
                        item.assignment_id ===
                        phoneMovementWarning.assignmentId
                    );

                    if (assignment) {
                      void handleVehiclePresenceChange(
                        assignment,
                        "away_from_vehicle"
                      );
                    }
                  }}
                  disabled={
                    presenceUpdatingId ===
                    phoneMovementWarning.assignmentId
                  }
                  style={styles.movementAwayButton}
                >
                  <UserRound size={17} />
                  I'm Away From Vehicle
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (gpsPosition) {
                      gpsReferencePosition.current = {
                        assignmentId:
                          phoneMovementWarning.assignmentId,
                        position: gpsPosition,
                      };
                    }

                    setPhoneMovementWarning(null);
                  }}
                  style={styles.movementConfirmButton}
                >
                  <CheckCircle2 size={17} />
                  I'm Still With Vehicle
                </button>
              </div>

              <p style={styles.movementModalDisclaimer}>
                <ShieldAlert size={14} />
                This warning detects phone movement, not the driver's
                actual distance from the ambulance.
              </p>
            </div>
          </div>
        )}

      <footer style={styles.footer}>
        ResQRoute AI · Driver Dashboard · Demonstration environment
      </footer>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  authPage: {
    minHeight: "100vh",
    width: "100%",
    boxSizing: "border-box",
    display: "grid",
    placeItems: "center",
    padding: "16px",
    background: "#f5f7fb",
    color: "#172033",
    fontFamily: "Arial, sans-serif",
  },
  authCard: {
    width: "100%",
    maxWidth: "460px",
    boxSizing: "border-box",
    minWidth: 0,
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "clamp(18px, 5vw, 30px)",
    boxShadow: "0 15px 40px rgba(15, 23, 42, 0.07)",
  },
  authIcon: {
    display: "grid",
    placeItems: "center",
    width: "58px",
    height: "58px",
    borderRadius: "14px",
    background: "#eff6ff",
    color: "#2563eb",
    marginBottom: "20px",
  },
  authTitle: {
    margin: "8px 0",
    fontSize: "27px",
    fontWeight: 800,
    overflowWrap: "anywhere",
  },
  authDescription: {
    color: "#64748b",
    fontSize: "14px",
    lineHeight: 1.6,
    marginBottom: "22px",
  },
  loginForm: {
    display: "grid",
    gap: "10px",
    minWidth: 0,
  },
  inputWrapper: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    minWidth: 0,
    boxSizing: "border-box",
    border: "1px solid #cbd5e1",
    borderRadius: "9px",
    padding: "0 12px",
    color: "#64748b",
    marginBottom: "8px",
  },
  loginInput: {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "none",
    outline: "none",
    padding: "13px 0",
    fontSize: "14px",
    color: "#172033",
    background: "transparent",
  },
  loginButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "9px",
    width: "100%",
    boxSizing: "border-box",
    border: "none",
    borderRadius: "9px",
    padding: "13px",
    background: "#2563eb",
    color: "#ffffff",
    fontWeight: 700,
    fontSize: "14px",
    cursor: "pointer",
    marginTop: "5px",
  },
  securityNotice: {
    display: "flex",
    alignItems: "flex-start",
    gap: "11px",
    minWidth: 0,
    boxSizing: "border-box",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    color: "#9a3412",
    borderRadius: "10px",
    padding: "13px",
    marginTop: "20px",
    fontSize: "12px",
    lineHeight: 1.6,
  },
  authFooter: {
    color: "#94a3b8",
    textAlign: "center",
    fontSize: "11px",
    marginTop: "22px",
  },
  page: {
    minHeight: "100vh",
    width: "100%",
    maxWidth: "100%",
    boxSizing: "border-box",
    overflowX: "hidden",
    padding: "clamp(12px, 4vw, 32px)",
    background: "#f5f7fb",
    color: "#172033",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: "16px",
    width: "100%",
    minWidth: 0,
    marginBottom: "25px",
  },
  headerContent: {
    flex: "1 1 260px",
    minWidth: 0,
  },
  headerActions: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
    minWidth: 0,
    maxWidth: "100%",
  },
  driverIdentity: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "6px",
    color: "#475569",
    fontSize: "12px",
    marginTop: "12px",
    minWidth: 0,
  },
  eyebrow: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    color: "#2563eb",
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "1px",
    marginBottom: "10px",
  },
  title: {
    margin: 0,
    fontSize: "clamp(23px, 5vw, 30px)",
    fontWeight: 800,
    overflowWrap: "anywhere",
  },
  subtitle: {
    color: "#64748b",
    fontSize: "14px",
    lineHeight: 1.6,
    maxWidth: "650px",
    overflowWrap: "anywhere",
  },
  refreshButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: "9px",
    minWidth: 0,
    border: "1px solid #dbe2ea",
    borderRadius: "9px",
    background: "#ffffff",
    padding: "11px 16px",
    color: "#334155",
    fontWeight: 700,
    cursor: "pointer",
  },
  logoutButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: "9px",
    minWidth: 0,
    border: "1px solid #fecaca",
    borderRadius: "9px",
    background: "#fff1f2",
    padding: "11px 16px",
    color: "#b91c1c",
    fontWeight: 700,
    cursor: "pointer",
  },
  notice: {
    display: "flex",
    gap: "13px",
    alignItems: "flex-start",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    color: "#1e40af",
    borderRadius: "12px",
    padding: "16px",
    marginBottom: "15px",
    lineHeight: 1.6,
    overflowWrap: "anywhere",
  },
  error: {
    display: "flex",
    gap: "10px",
    alignItems: "flex-start",
    minWidth: 0,
    overflowWrap: "anywhere",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    padding: "13px",
    borderRadius: "9px",
    marginBottom: "18px",
  },
  success: {
    display: "flex",
    gap: "12px",
    alignItems: "flex-start",
    minWidth: 0,
    overflowWrap: "anywhere",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    padding: "16px",
    borderRadius: "10px",
    marginBottom: "18px",
    lineHeight: 1.6,
  },
  stats: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
    gap: "16px",
    marginBottom: "30px",
    width: "100%",
    minWidth: 0,
  },
  statCard: {
    display: "flex",
    alignItems: "center",
    gap: "15px",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "20px",
    minWidth: 0,
    maxWidth: "100%",
    boxSizing: "border-box",
  },
  statContent: {
    minWidth: 0,
    overflowWrap: "anywhere",
  },
  statIcon: {
    display: "grid",
    placeItems: "center",
    width: "45px",
    height: "45px",
    borderRadius: "10px",
    background: "#eff6ff",
    color: "#2563eb",
    flexShrink: 0,
  },
  statNumber: {
    display: "block",
    fontSize: "25px",
    fontWeight: 800,
  },
  statLabel: {
    display: "block",
    color: "#64748b",
    fontSize: "12px",
    marginTop: "4px",
    overflowWrap: "anywhere",
  },
  section: {
    width: "100%",
    maxWidth: "100%",
    boxSizing: "border-box",
    overflow: "hidden",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    padding: "clamp(12px, 3vw, 22px)",
    marginBottom: "25px",
    minWidth: 0,
  },
  sectionHeading: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
    marginBottom: "20px",
    minWidth: 0,
  },
  sectionHeadingContent: {
    minWidth: 0,
    flex: "1 1 200px",
  },
  sectionTitle: {
    margin: 0,
    fontSize: "20px",
    fontWeight: 800,
    overflowWrap: "anywhere",
  },
  sectionDescription: {
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.5,
    overflowWrap: "anywhere",
  },
  countBadge: {
    background: "#eff6ff",
    color: "#1d4ed8",
    borderRadius: "20px",
    padding: "7px 11px",
    fontSize: "11px",
    fontWeight: 800,
    flexShrink: 0,
  },
  assignmentGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(min(100%, 270px), 1fr))",
    gap: "17px",
    width: "100%",
    minWidth: 0,
  },
  assignmentCard: {
    border: "1px solid #dbeafe",
    borderRadius: "12px",
    padding: "clamp(12px, 3vw, 18px)",
    minWidth: 0,
    maxWidth: "100%",
    width: "100%",
    boxSizing: "border-box",
    background: "#fbfdff",
    overflow: "hidden",
  },
  requestGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(min(100%, 270px), 1fr))",
    gap: "17px",
    width: "100%",
    minWidth: 0,
  },
  requestCard: {
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "clamp(12px, 3vw, 18px)",
    minWidth: 0,
    maxWidth: "100%",
    width: "100%",
    boxSizing: "border-box",
    overflow: "hidden",
  },
  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "10px",
    marginBottom: "15px",
    minWidth: 0,
  },
  priority: {
    color: "#ffffff",
    borderRadius: "5px",
    padding: "5px 8px",
    fontSize: "10px",
    fontWeight: 800,
  },
  pending: {
    display: "flex",
    alignItems: "center",
    gap: "5px",
    color: "#a16207",
    fontSize: "12px",
    fontWeight: 700,
  },
  assignedBadge: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "5px",
    color: "#166534",
    fontSize: "11px",
    fontWeight: 800,
    minWidth: 0,
  },
  emergencyTitle: {
    fontSize: "18px",
    margin: "0 0 15px",
    overflowWrap: "anywhere",
  },
  detail: {
    display: "flex",
    alignItems: "flex-start",
    gap: "9px",
    color: "#475569",
    fontSize: "13px",
    lineHeight: 1.5,
    marginBottom: "11px",
    overflowWrap: "anywhere",
    minWidth: 0,
  },
  vehiclePanel: {
    background: "#eff6ff",
    border: "1px solid #dbeafe",
    borderRadius: "9px",
    padding: "13px",
    marginTop: "16px",
    minWidth: 0,
    maxWidth: "100%",
    boxSizing: "border-box",
    overflowWrap: "anywhere",
  },
  vehicleHeading: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "7px",
    color: "#1d4ed8",
    fontSize: "11px",
    fontWeight: 700,
    marginBottom: "9px",
    minWidth: 0,
  },
  vehicleCode: {
    display: "block",
    fontSize: "19px",
    color: "#172033",
    overflowWrap: "anywhere",
  },
  vehicleInfo: {
    display: "grid",
    gap: "6px",
    color: "#475569",
    fontSize: "12px",
    marginTop: "9px",
    overflowWrap: "anywhere",
    minWidth: 0,
  },
  presencePanel: {
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    borderRadius: "9px",
    padding: "14px",
    marginTop: "15px",
    minWidth: 0,
    maxWidth: "100%",
    boxSizing: "border-box",
    overflow: "hidden",
  },
  presenceHeading: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    color: "#166534",
    fontSize: "13px",
    fontWeight: 800,
    minWidth: 0,
  },
  presenceDescription: {
    color: "#64748b",
    fontSize: "11px",
    lineHeight: 1.6,
    margin: "9px 0",
    overflowWrap: "anywhere",
  },
  presenceStatusRow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontSize: "12px",
    margin: "11px 0",
    minWidth: 0,
    overflowWrap: "anywhere",
  },
  presenceIndicator: {
    width: "9px",
    height: "9px",
    borderRadius: "50%",
    flexShrink: 0,
  },
  presenceTimestamp: {
    color: "#64748b",
    fontSize: "10px",
    margin: "7px 0",
    overflowWrap: "anywhere",
  },
  presenceButtons: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "8px",
    marginTop: "12px",
    width: "100%",
    minWidth: 0,
  },
  withVehicleButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "7px",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "none",
    borderRadius: "7px",
    padding: "10px 6px",
    background: "#15803d",
    color: "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: "11px",
    overflowWrap: "anywhere",
  },
  awayVehicleButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "7px",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "none",
    borderRadius: "7px",
    padding: "10px 6px",
    background: "#dc2626",
    color: "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: "11px",
    overflowWrap: "anywhere",
  },
  presenceDisclaimer: {
    display: "flex",
    alignItems: "flex-start",
    gap: "7px",
    color: "#92400e",
    background: "#fffbeb",
    border: "1px solid #fde68a",
    borderRadius: "7px",
    padding: "9px",
    marginTop: "12px",
    fontSize: "10px",
    lineHeight: 1.5,
    minWidth: 0,
    boxSizing: "border-box",
    overflowWrap: "anywhere",
  },
  gpsPanel: {
    background: "#f8fafc",
    border: "1px solid #cbd5e1",
    borderRadius: "9px",
    padding: "14px",
    marginTop: "15px",
    minWidth: 0,
    maxWidth: "100%",
    boxSizing: "border-box",
    overflow: "hidden",
  },
  gpsHeading: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    color: "#1d4ed8",
    fontSize: "13px",
    fontWeight: 800,
    minWidth: 0,
  },
  gpsDescription: {
    color: "#64748b",
    fontSize: "11px",
    lineHeight: 1.5,
    margin: "9px 0",
    overflowWrap: "anywhere",
  },
  gpsStatus: {
    display: "flex",
    alignItems: "flex-start",
    gap: "8px",
    color: "#334155",
    fontSize: "12px",
    margin: "10px 0",
    minWidth: 0,
    overflowWrap: "anywhere",
  },
  gpsIndicator: {
    width: "9px",
    height: "9px",
    borderRadius: "50%",
    flexShrink: 0,
    marginTop: "3px",
  },
  gpsCoordinates: {
    display: "grid",
    gap: "5px",
    color: "#334155",
    fontSize: "11px",
    overflowWrap: "anywhere",
    marginTop: "10px",
    minWidth: 0,
  },
  gpsTimestamp: {
    color: "#64748b",
    fontSize: "10px",
    marginTop: "8px",
    overflowWrap: "anywhere",
  },
  gpsError: {
    display: "flex",
    alignItems: "flex-start",
    gap: "7px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    borderRadius: "7px",
    padding: "9px",
    fontSize: "11px",
    lineHeight: 1.5,
    marginTop: "10px",
    minWidth: 0,
    overflowWrap: "anywhere",
  },
  gpsPresenceWarning: {
    display: "flex",
    alignItems: "flex-start",
    gap: "7px",
    color: "#92400e",
    background: "#fffbeb",
    border: "1px solid #fde68a",
    borderRadius: "7px",
    padding: "9px",
    marginTop: "10px",
    fontSize: "11px",
    lineHeight: 1.5,
    minWidth: 0,
    overflowWrap: "anywhere",
  },
  gpsStartButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "none",
    borderRadius: "8px",
    padding: "11px",
    marginTop: "12px",
    background: "#15803d",
    color: "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: "12px",
  },
  gpsStopButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "none",
    borderRadius: "8px",
    padding: "11px",
    marginTop: "12px",
    background: "#dc2626",
    color: "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: "12px",
  },
  gpsDisclaimer: {
    color: "#94a3b8",
    fontSize: "10px",
    lineHeight: 1.5,
    marginTop: "10px",
    overflowWrap: "anywhere",
  },
  mapLoading: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: "9px",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    minHeight: "180px",
    marginTop: "16px",
    border: "1px solid #dbeafe",
    borderRadius: "12px",
    background: "#f8fafc",
    color: "#64748b",
    fontSize: "12px",
    overflow: "hidden",
  },
  hospitalJourneyNotice: {
    display: "flex",
    alignItems: "flex-start",
    gap: "10px",
    padding: "12px",
    marginTop: "12px",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    borderRadius: "9px",
    color: "#9a3412",
    fontSize: "12px",
    lineHeight: 1.5,
    minWidth: 0,
    boxSizing: "border-box",
    overflowWrap: "anywhere",
  },
  statusButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "none",
    borderRadius: "8px",
    padding: "12px",
    marginTop: "15px",
    background: "#2563eb",
    color: "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
    overflowWrap: "anywhere",
  },
  assignmentMeta: {
    display: "flex",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "8px",
    borderTop: "1px solid #e2e8f0",
    paddingTop: "12px",
    marginTop: "14px",
    color: "#94a3b8",
    fontSize: "10px",
    overflowWrap: "anywhere",
    minWidth: 0,
  },
  requestMeta: {
    display: "flex",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "8px",
    borderTop: "1px solid #e2e8f0",
    paddingTop: "12px",
    marginTop: "14px",
    marginBottom: "16px",
    color: "#94a3b8",
    fontSize: "10px",
    minWidth: 0,
    overflowWrap: "anywhere",
  },
  label: {
    display: "block",
    color: "#334155",
    fontWeight: 700,
    fontSize: "12px",
    marginBottom: "8px",
    overflowWrap: "anywhere",
  },
  select: {
    display: "block",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    padding: "11px",
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    background: "#ffffff",
    color: "#172033",
    marginBottom: "13px",
    fontSize: "13px",
  },
  acceptButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "none",
    borderRadius: "8px",
    padding: "12px",
    background: "#2563eb",
    color: "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
  },
  warningText: {
    color: "#b45309",
    fontSize: "12px",
    lineHeight: 1.5,
    overflowWrap: "anywhere",
  },
  empty: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "10px",
    padding: "45px 15px",
    color: "#64748b",
    textAlign: "center",
    minWidth: 0,
    overflowWrap: "anywhere",
  },
  qrSuccess: {
    display: "flex",
    alignItems: "flex-start",
    gap: "8px",
    padding: "10px",
    marginTop: "10px",
    borderRadius: "8px",
    background: "#dcfce7",
    color: "#166534",
    fontSize: "11px",
    lineHeight: 1.5,
    minWidth: 0,
    boxSizing: "border-box",
    overflowWrap: "anywhere",
  },
  movementModalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 99999,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "12px",
    boxSizing: "border-box",
    background: "rgba(15, 23, 42, 0.78)",
    backdropFilter: "blur(6px)",
    overflowY: "auto",
  },
  movementModal: {
    width: "100%",
    maxWidth: "440px",
    maxHeight: "90vh",
    boxSizing: "border-box",
    overflowY: "auto",
    overflowX: "hidden",
    background: "#ffffff",
    border: "1px solid #fecaca",
    borderRadius: "18px",
    padding: "clamp(16px, 4vw, 28px)",
    boxShadow: "0 25px 80px rgba(0, 0, 0, 0.3)",
    textAlign: "center",
  },
  movementModalIcon: {
    display: "grid",
    placeItems: "center",
    width: "65px",
    height: "65px",
    borderRadius: "50%",
    background: "#fee2e2",
    color: "#dc2626",
    margin: "0 auto 15px",
  },
  movementModalBadge: {
    display: "inline-block",
    maxWidth: "100%",
    boxSizing: "border-box",
    background: "#fef2f2",
    color: "#b91c1c",
    borderRadius: "20px",
    padding: "6px 11px",
    fontSize: "10px",
    fontWeight: 800,
    letterSpacing: "0.8px",
    overflowWrap: "anywhere",
  },
  movementModalTitle: {
    color: "#991b1b",
    fontSize: "clamp(19px, 5vw, 23px)",
    fontWeight: 800,
    margin: "16px 0 10px",
    overflowWrap: "anywhere",
  },
  movementModalDescription: {
    color: "#475569",
    fontSize: "13px",
    lineHeight: 1.7,
    margin: "0 0 17px",
    overflowWrap: "anywhere",
  },
  movementDistance: {
    display: "grid",
    gap: "5px",
    background: "#fff7ed",
    border: "1px solid #fed7aa",
    borderRadius: "12px",
    padding: "15px",
    color: "#9a3412",
    minWidth: 0,
    overflowWrap: "anywhere",
  },
  movementModalQuestion: {
    color: "#172033",
    fontSize: "14px",
    fontWeight: 700,
    margin: "20px 0 12px",
    overflowWrap: "anywhere",
  },
  movementModalButtons: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "10px",
    width: "100%",
    minWidth: 0,
  },
  movementAwayButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "none",
    borderRadius: "9px",
    padding: "13px",
    background: "#dc2626",
    color: "#ffffff",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
    overflowWrap: "anywhere",
  },
  movementConfirmButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "none",
    borderRadius: "9px",
    padding: "13px",
    background: "#15803d",
    color: "#ffffff",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
    overflowWrap: "anywhere",
  },
  movementModalDisclaimer: {
    display: "flex",
    alignItems: "flex-start",
    gap: "7px",
    textAlign: "left",
    color: "#92400e",
    background: "#fffbeb",
    border: "1px solid #fde68a",
    borderRadius: "8px",
    padding: "10px",
    marginTop: "16px",
    fontSize: "10px",
    lineHeight: 1.5,
    minWidth: 0,
    boxSizing: "border-box",
    overflowWrap: "anywhere",
  },
  footer: {
    textAlign: "center",
    color: "#94a3b8",
    fontSize: "12px",
    padding: "25px 0 5px",
    overflowWrap: "anywhere",
  },
};
