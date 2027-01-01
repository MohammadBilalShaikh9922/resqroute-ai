"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Ambulance,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Flag,
  LogOut,
  MapPin,
  Navigation,
  Radio,
  RefreshCw,
  ShieldAlert,
  Square,
  Truck,
  User,
  UserRound,
} from "lucide-react";

import AmbulanceQRScanner from "./AmbulanceQRScanner";
import DriverSelectionQRScanner from "./DriverSelectionQRScanner";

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

import {
  getDriverAmbulanceSelection,
  saveDriverAmbulanceSelection,
  type DriverSelectionAmbulance,
  type DriverAmbulanceQRVerificationResponse,
} from "../lib/driverAmbulanceSelection";

const DriverNavigationMap = dynamic(
  () => import("./DriverNavigationMap"),
  {
    ssr: false,
    loading: () => (
      <div className="driver-map-loading">
        <RefreshCw size={18} className="driver-spin" />
        Loading navigation map...
      </div>
    ),
  }
);

type GPSPosition = {
  latitude: number;
  longitude: number;
};

type MovementWarning = {
  assignmentId: string;
  distance: number;
  source: "gps" | "motion";
};

type VehiclePresenceStatus =
  | "with_vehicle"
  | "away_from_vehicle"
  | "unconfirmed";

const MAX_PHONE_DISTANCE_METRES = 30;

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
    latitude == null ||
    longitude == null ||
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

function calculateDistanceMetres(
  first: GPSPosition,
  second: GPSPosition
): number {
  const radius = 6371000;
  const radians = (degrees: number) => (degrees * Math.PI) / 180;

  const latDifference = radians(second.latitude - first.latitude);
  const lonDifference = radians(second.longitude - first.longitude);
  const firstLat = radians(first.latitude);
  const secondLat = radians(second.latitude);

  const a =
    Math.sin(latDifference / 2) ** 2 +
    Math.cos(firstLat) *
      Math.cos(secondLat) *
      Math.sin(lonDifference / 2) ** 2;

  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDate(value?: string | null): string {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getPresenceLabel(status: VehiclePresenceStatus): string {
  if (status === "with_vehicle") return "With vehicle";
  if (status === "away_from_vehicle") return "Away from vehicle";
  return "Not confirmed";
}

function getPriorityClass(priority?: string): string {
  const value = priority?.toLowerCase() || "low";
  if (value === "critical") return "priority-critical";
  if (value === "high") return "priority-high";
  if (value === "medium") return "priority-medium";
  return "priority-low";
}

function getAmbulanceId(
  ambulance: DriverSelectionAmbulance | DriverAvailableAmbulance | null
): string {
  if (!ambulance) return "";

  return (
    ambulance.id ||
    ("ambulance_id" in ambulance ? ambulance.ambulance_id : "") ||
    ""
  );
}

export default function DriverDashboard() {
  const [driver, setDriver] = useState<CurrentDriver | null>(null);
  const [username, setUsername] = useState("");
  const [authChecking, setAuthChecking] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const [requests, setRequests] = useState<DriverEmergencyRequest[]>([]);
  const [ambulances, setAmbulances] = useState<DriverAvailableAmbulance[]>(
    []
  );
  const [assignments, setAssignments] = useState<DriverAssignment[]>([]);

  // Saved ambulance and dropdown draft must remain separate.
  const [selectionAmbulances, setSelectionAmbulances] = useState<
    DriverSelectionAmbulance[]
  >([]);
  const [savedAmbulanceId, setSavedAmbulanceId] = useState("");
  const [draftAmbulanceId, setDraftAmbulanceId] = useState("");
  const [selectionQrVerifiedAt, setSelectionQrVerifiedAt] = useState<
    string | null
  >(null);
  const [selectionLocked, setSelectionLocked] = useState(false);
  const [selectionLoading, setSelectionLoading] = useState(false);
  const [selectionSaving, setSelectionSaving] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [updatingAssignmentId, setUpdatingAssignmentId] = useState<
    string | null
  >(null);
  const [presenceUpdatingId, setPresenceUpdatingId] = useState<string | null>(
    null
  );

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [success, setSuccess] = useState("");

  const [gpsTracking, setGpsTracking] = useState(false);
  const [gpsStarting, setGpsStarting] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const [gpsPosition, setGpsPosition] = useState<GPSPosition | null>(null);
  const [gpsLastUpdated, setGpsLastUpdated] = useState("");
  const [movementWarning, setMovementWarning] =
    useState<MovementWarning | null>(null);

  const [expandedQR, setExpandedQR] = useState<string | null>(null);
  const [showPendingRequests, setShowPendingRequests] = useState(false);

  const gpsWatchId = useRef<number | null>(null);
  const gpsSending = useRef(false);
  const gpsLastSentAt = useRef(0);
  const gpsAllowed = useRef(false);
  const gpsAssignmentId = useRef<string | null>(null);
  const gpsReferencePosition = useRef<{
    assignmentId: string;
    position: GPSPosition;
  } | null>(null);

  const motionHandler = useRef<((event: DeviceMotionEvent) => void) | null>(
    null
  );
  const lastMotionWarningAt = useRef(0);

  const stopGPSTracking = useCallback(() => {
    if (
      gpsWatchId.current !== null &&
      typeof navigator !== "undefined" &&
      navigator.geolocation
    ) {
      navigator.geolocation.clearWatch(gpsWatchId.current);
    }

    if (
      typeof window !== "undefined" &&
      motionHandler.current
    ) {
      window.removeEventListener("devicemotion", motionHandler.current);
    }

    gpsWatchId.current = null;
    motionHandler.current = null;
    gpsSending.current = false;
    gpsLastSentAt.current = 0;
    gpsReferencePosition.current = null;

    setGpsTracking(false);
    setGpsStarting(false);
    setMovementWarning(null);
  }, []);

  const loadDashboard = useCallback(
    async (showLoader = true) => {
      if (showLoader) setLoading(true);
      else setRefreshing(true);

      setError("");

      try {
        // Load each dashboard section independently. A failure in the
        // assignments or ambulance-selection API must not hide pending requests.
        const [requestResult, assignmentResult, selectionResult] =
          await Promise.allSettled([
            getDriverRequests(),
            getDriverAssignments(),
            getDriverAmbulanceSelection(),
          ]);

        const loadErrors: string[] = [];

        if (requestResult.status === "fulfilled") {
          setRequests(requestResult.value.requests || []);
          setAmbulances(requestResult.value.available_ambulances || []);
        } else {
          loadErrors.push(
            requestResult.reason instanceof Error
              ? `Requests: ${requestResult.reason.message}`
              : "Requests: Could not load pending demonstration requests."
          );
        }

        if (assignmentResult.status === "fulfilled") {
          const currentAssignments = assignmentResult.value.assignments || [];
          setAssignments(currentAssignments);

          const active = currentAssignments.find(
            (item) =>
              item.assignment_status !== "completed" &&
              item.assignment_status !== "cancelled"
          );

          if (!active || active.vehicle_presence_status !== "with_vehicle") {
            gpsAllowed.current = false;
            gpsAssignmentId.current = null;
            stopGPSTracking();
            setGpsPosition(null);
            setGpsLastUpdated("");
          } else {
            gpsAllowed.current = true;
            gpsAssignmentId.current = active.assignment_id;
          }
        } else {
          loadErrors.push(
            assignmentResult.reason instanceof Error
              ? `Assignments: ${assignmentResult.reason.message}`
              : "Assignments: Could not load your assignments."
          );
        }

        if (selectionResult.status === "fulfilled") {
          const selection = selectionResult.value;

          setSelectionAmbulances(selection.available_ambulances || []);

          const selectedId = getAmbulanceId(selection.selected_ambulance);

          setSavedAmbulanceId(selectedId);
          setDraftAmbulanceId(selectedId);
          setSelectionQrVerifiedAt(
            selection.selected_ambulance?.qr_verified_at || null
          );
          setSelectionLocked(Boolean(selection.switching_locked));
        } else {
          loadErrors.push(
            selectionResult.reason instanceof Error
              ? `Ambulance selection: ${selectionResult.reason.message}`
              : "Ambulance selection: Could not load your selected ambulance."
          );
        }

        if (loadErrors.length > 0) {
          setError(loadErrors.join(" | "));
        }
      } catch (err) {
        // Defensive fallback for unexpected errors outside the individual calls.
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

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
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
            "Your driver session has expired. Please log in again."
          );
          setLoading(false);
        }
      } finally {
        if (!cancelled) setAuthChecking(false);
      }
    }

    void checkSession();

    return () => {
      cancelled = true;
    };
  }, [loadDashboard]);

  // Keep the driver's request inbox synchronized while logged in.
  // The backend only returns offers addressed to this driver account.
  useEffect(() => {
    if (!driver) return;

    const refreshTimer = window.setInterval(() => {
      void loadDashboard(false);
    }, 10000);

    return () => {
      window.clearInterval(refreshTimer);
    };
  }, [driver, loadDashboard]);

  useEffect(() => {
    return () => {
      if (
        gpsWatchId.current !== null &&
        typeof navigator !== "undefined" &&
        navigator.geolocation
      ) {
        navigator.geolocation.clearWatch(gpsWatchId.current);
      }

      if (motionHandler.current && typeof window !== "undefined") {
        window.removeEventListener("devicemotion", motionHandler.current);
      }
    };
  }, []);

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const cleanUsername = username.trim();

    if (!cleanUsername) {
      setAuthError("Enter your driver username.");
      return;
    }

    setLoginLoading(true);
    setAuthError("");

    try {
      await loginDriver(cleanUsername);
      const currentDriver = await getCurrentDriver();

      setDriver(currentDriver);
      setUsername("");
      await loadDashboard();
    } catch (err) {
      setDriver(null);
      setAuthError(
        err instanceof Error ? err.message : "Driver login failed."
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

    try {
      await logoutDriver();
    } catch {
      // Clear the local driver view even if the session has expired.
    } finally {
      setDriver(null);
      setRequests([]);
      setAmbulances([]);
      setAssignments([]);
      setSelectionAmbulances([]);
      setSavedAmbulanceId("");
      setDraftAmbulanceId("");
      setSelectionQrVerifiedAt(null);
      setSelectionLocked(false);
      setGpsPosition(null);
      setGpsLastUpdated("");
      setGpsError("");
      setLogoutLoading(false);
      setAuthError("You have been logged out.");
    }
  };

  const handleAmbulanceSelection = async () => {
    if (!draftAmbulanceId) {
      setError("Please select an available ambulance.");
      return;
    }

    if (draftAmbulanceId === savedAmbulanceId) {
      setError("Choose a different ambulance before switching.");
      return;
    }

    if (selectionLocked || activeAssignments.length > 0) {
      setError(
        "Ambulance switching is locked while you have an active assignment."
      );
      return;
    }

    const selected = selectionAmbulances.find(
      (item) => getAmbulanceId(item) === draftAmbulanceId
    );

    if (!selected) {
      setError("The selected ambulance is no longer available.");
      return;
    }

    setSelectionSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await saveDriverAmbulanceSelection(
        draftAmbulanceId
      );

      const newSavedAmbulanceId = getAmbulanceId(
        result.selected_ambulance
      );

      setSavedAmbulanceId(newSavedAmbulanceId);
      setDraftAmbulanceId(newSavedAmbulanceId);

      // Every ambulance switch requires a fresh QR verification.
      setSelectionQrVerifiedAt(null);

      setNotice(
        result.message ||
          `Ambulance ${result.selected_ambulance.vehicle_code} selected. Scan its ambulance QR code to verify it.`
      );

      await loadDashboard(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save your ambulance selection."
      );

      await loadDashboard(false);
    } finally {
      setSelectionSaving(false);
    }
  };

  const handleSelectionQRSuccess = (
    result: DriverAmbulanceQRVerificationResponse
  ) => {
    setSelectionQrVerifiedAt(result.qr_verified_at);
    setNotice(
      result.message ||
        `QR verification successful for ${result.vehicle_code}.`
    );
    setError("");
  };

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
    setNotice("");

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
        setNotice("Presence confirmed. You can now start GPS tracking.");
      } else {
        gpsAllowed.current = false;
        gpsAssignmentId.current = null;
        stopGPSTracking();
        setGpsPosition(null);
        setGpsLastUpdated("");
        setNotice("Marked away from vehicle. GPS tracking has stopped.");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update vehicle presence."
      );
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
          ? { ...item, vehicle_presence_qr_checked_at: qrCheckedAt }
          : item
      )
    );

    setNotice(
      "QR check-in recorded. Please confirm your vehicle presence separately."
    );
  };

  const startGPSTracking = async (assignment: DriverAssignment) => {
    if (gpsWatchId.current !== null) return;

    if (assignment.vehicle_presence_status !== "with_vehicle") {
      setGpsError("Confirm that you are with the ambulance first.");
      return;
    }

    if (typeof window === "undefined" || !navigator.geolocation) {
      setGpsError("This browser does not support GPS location.");
      return;
    }

    if (!window.isSecureContext) {
      setGpsError("GPS tracking requires a secure HTTPS connection.");
      return;
    }

    gpsAllowed.current = true;
    gpsAssignmentId.current = assignment.assignment_id;
    setGpsError("");
    setGpsPosition(null);
    setGpsLastUpdated("");
    setGpsStarting(true);

    // Optional phone-motion detection. GPS continues to work if this
    // sensor is unavailable or permission is denied.
    try {
      if (typeof DeviceMotionEvent !== "undefined") {
        const MotionEventConstructor =
          DeviceMotionEvent as typeof DeviceMotionEvent & {
            requestPermission?: () => Promise<"granted" | "denied">;
          };

        if (
          typeof MotionEventConstructor.requestPermission === "function"
        ) {
          const permission =
            await MotionEventConstructor.requestPermission();

          if (permission !== "granted") {
            setNotice(
              "Phone motion permission was not granted. GPS tracking will still work."
            );
          }
        }

        const handler = (event: DeviceMotionEvent) => {
          if (
            !gpsAllowed.current ||
            gpsAssignmentId.current !== assignment.assignment_id
          ) {
            return;
          }

          const acceleration = event.acceleration;
          const rotation = event.rotationRate;

          let magnitude = 0;

          if (
            acceleration?.x != null &&
            acceleration.y != null &&
            acceleration.z != null
          ) {
            magnitude = Math.sqrt(
              acceleration.x ** 2 +
                acceleration.y ** 2 +
                acceleration.z ** 2
            );
          }

          const rotationMagnitude = Math.max(
            Math.abs(rotation?.alpha || 0),
            Math.abs(rotation?.beta || 0),
            Math.abs(rotation?.gamma || 0)
          );

          const moving =
            magnitude > 2.2 || rotationMagnitude > 35;

          const now = Date.now();

          if (moving && now - lastMotionWarningAt.current > 15000) {
            lastMotionWarningAt.current = now;
            setMovementWarning((current) =>
              current
                ? current
                : {
                    assignmentId: assignment.assignment_id,
                    distance: 0,
                    source: "motion",
                  }
            );
          }
        };

        motionHandler.current = handler;
        window.addEventListener("devicemotion", handler);
      }
    } catch {
      setNotice(
        "Phone motion detection is unavailable. GPS tracking will still work."
      );
    }

    try {
      const watchId = navigator.geolocation.watchPosition(
        async (position) => {
          if (
            !gpsAllowed.current ||
            gpsAssignmentId.current !== assignment.assignment_id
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
              assignment.assignment_id
          ) {
            gpsReferencePosition.current = {
              assignmentId: assignment.assignment_id,
              position: currentPosition,
            };
          } else {
            const distance = calculateDistanceMetres(
              gpsReferencePosition.current.position,
              currentPosition
            );

            if (distance >= MAX_PHONE_DISTANCE_METRES) {
              setMovementWarning((current) =>
                current
                  ? current
                  : {
                      assignmentId: assignment.assignment_id,
                      distance: Math.round(distance),
                      source: "gps",
                    }
              );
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
              gpsAssignmentId.current !== assignment.assignment_id
            ) {
              return;
            }

            await updateDriverGPSLocation({
              latitude: currentPosition.latitude,
              longitude: currentPosition.longitude,
            });

            if (
              gpsAllowed.current &&
              gpsAssignmentId.current === assignment.assignment_id
            ) {
              setGpsLastUpdated(
                new Date().toLocaleTimeString("en-IN")
              );
              setGpsError("");
            }
          } catch (err) {
            if (gpsAllowed.current) {
              setGpsError(
                err instanceof Error
                  ? err.message
                  : "Could not send the GPS update."
              );
            }
          } finally {
            gpsSending.current = false;
          }
        },
        (positionError) => {
          if (!gpsAllowed.current) return;

          let message = "Unable to retrieve your device location.";

          if (positionError.code === positionError.PERMISSION_DENIED) {
            message =
              "Location permission denied. Allow location access in your browser.";
          } else if (
            positionError.code === positionError.POSITION_UNAVAILABLE
          ) {
            message =
              "Device location is unavailable. Check your location settings.";
          } else if (positionError.code === positionError.TIMEOUT) {
            message = "Location request timed out. Please try again.";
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
    } catch {
      gpsAllowed.current = false;
      gpsAssignmentId.current = null;
      setGpsError("Could not start GPS tracking.");
      stopGPSTracking();
    } finally {
      setGpsStarting(false);
    }
  };

  const handleAccept = async (request: DriverEmergencyRequest) => {
    const ambulanceId = savedAmbulanceId;

    if (!ambulanceId) {
      setError("Select and save an available ambulance first.");
      return;
    }

    if (!selectionQrVerifiedAt) {
      setError(
        "Scan and verify the QR code attached to your selected ambulance before accepting a request."
      );
      return;
    }

    if (draftAmbulanceId !== savedAmbulanceId) {
      setError("Save your ambulance selection before accepting a request.");
      return;
    }

    const ambulance =
      selectionAmbulances.find(
        (item) => getAmbulanceId(item) === ambulanceId
      ) ||
      ambulances.find((item) => item.id === ambulanceId);

    if (!ambulance) {
      setError("The selected ambulance is no longer available.");
      return;
    }

    if (selectionSaving) {
      setError("Please wait while your ambulance selection is saved.");
      return;
    }

    setAcceptingId(request.id);
    setError("");
    setNotice("");

    try {
      const result = await acceptDriverRequest(request.id, ambulanceId);
      setNotice(
        `${result.message} Assigned vehicle: ${ambulance.vehicle_code}.`
      );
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

  const handleStatusUpdate = async (assignment: DriverAssignment) => {
    const transition = nextStatus[assignment.assignment_status];

    if (!transition) return;

    setUpdatingAssignmentId(assignment.assignment_id);
    setError("");
    setNotice("");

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

      setNotice(result.message);
      await loadDashboard(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update the assignment."
      );
      await loadDashboard(false);
    } finally {
      setUpdatingAssignmentId(null);
    }
  };

  const confirmStillWithVehicle = () => {
    if (movementWarning && gpsPosition) {
      gpsReferencePosition.current = {
        assignmentId: movementWarning.assignmentId,
        position: gpsPosition,
      };
    }

    setMovementWarning(null);
  };

  const activeAssignments = assignments.filter(
    (item) =>
      item.assignment_status !== "completed" &&
      item.assignment_status !== "cancelled"
  );

  const selectedAmbulance =
    selectionAmbulances.find(
      (item) => getAmbulanceId(item) === savedAmbulanceId
    ) ||
    ambulances.find((item) => item.id === savedAmbulanceId) ||
    null;

  const canSwitchAmbulance =
    !selectionLocked &&
    activeAssignments.length === 0 &&
    !selectionSaving &&
    !selectionLoading;

  if (authChecking) {
    return (
      <main className="driver-auth-page">
        <div className="driver-auth-card">
          <RefreshCw size={28} className="driver-spin" />
          <h2>Checking driver session</h2>
          <p>Please wait...</p>
        </div>
        <DriverStyles />
      </main>
    );
  }

  if (!driver) {
    return (
      <main className="driver-auth-page">
        <div className="driver-auth-card">
          <div className="driver-login-icon">
            <Truck size={30} />
          </div>
          <span className="driver-eyebrow">RESQROUTE AI · DRIVER</span>
          <h1>Driver Login</h1>
          <p>
            Enter your demonstration driver username to access the
            dashboard.
          </p>

          {authError && (
            <div className="driver-alert driver-alert-error" role="alert">
              <AlertTriangle size={18} />
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="driver-login-form">
            <label htmlFor="driver-username">Driver username</label>
            <input
              id="driver-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Enter your username"
              maxLength={50}
              required
              disabled={loginLoading}
            />
            <button
              className="driver-button driver-button-primary"
              type="submit"
              disabled={loginLoading || !username.trim()}
            >
              {loginLoading ? (
                <RefreshCw size={17} className="driver-spin" />
              ) : (
                <User size={17} />
              )}
              {loginLoading ? "Signing in..." : "Login"}
            </button>
          </form>

          <p className="driver-muted">
            Demonstration login only. Username-only access is not secure
            authentication and must not be used for real emergency operations.
          </p>
        </div>
        <DriverStyles />
      </main>
    );
  }

  return (
    <main className="resq-driver-page">
      <header className="driver-header">
        <div className="driver-header-main">
          <span className="driver-eyebrow">
            <Truck size={15} /> RESQROUTE AI · DRIVER
          </span>
          <h1>Driver Dashboard</h1>
          <p>
            Focus on your active assignment and update its progress.
          </p>
          <div className="driver-identity">
            <User size={15} />
            {driver.full_name}
            <span>@{driver.username}</span>
          </div>
        </div>

        <div className="driver-header-actions">
          <button
            type="button"
            className="driver-button driver-button-secondary"
            onClick={() => void loadDashboard(false)}
            disabled={refreshing || loading}
          >
            <RefreshCw
              size={16}
              className={refreshing ? "driver-spin" : ""}
            />
            {refreshing ? "Refreshing" : "Refresh"}
          </button>
          <button
            type="button"
            className="driver-button driver-button-logout"
            onClick={() => void handleLogout()}
            disabled={logoutLoading}
          >
            <LogOut size={16} />
            {logoutLoading ? "Logging out" : "Logout"}
          </button>
        </div>
      </header>

      <div className="driver-simulation-note">
        <ShieldAlert size={18} />
        <span>
          <strong>Simulation only.</strong> Requests, vehicles, GPS updates
          and assignment changes are demonstration records. No real
          ambulance is dispatched or tracked.
        </span>
      </div>

      {error && (
        <div className="driver-alert driver-alert-error" role="alert">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      {notice && (
        <div className="driver-alert driver-alert-success" role="status">
          <CheckCircle2 size={18} />
          {notice}
        </div>
      )}

      {/* Standalone ambulance selector */}
      <section className="driver-section driver-ambulance-selector">
        <div className="driver-section-heading">
          <div>
            <span className="driver-section-kicker">VEHICLE CONTROL</span>
            <h2>My Ambulance</h2>
          </div>
          <span
            className={`driver-selection-status ${
              selectionLocked || activeAssignments.length > 0
                ? "selection-locked"
                : "selection-available"
            }`}
          >
            {selectionLocked || activeAssignments.length > 0
              ? "Locked"
              : "Switch available"}
          </span>
        </div>

        {loading ? (
          <div className="driver-empty">
            <RefreshCw size={21} className="driver-spin" />
            Loading ambulance selection...
          </div>
        ) : (
          <>
            {selectedAmbulance ? (
              <div className="driver-vehicle-summary driver-selected-vehicle">
                <Ambulance size={25} />
                <div>
                  <small>YOUR CURRENTLY SELECTED AMBULANCE</small>
                  <strong>{selectedAmbulance.vehicle_code}</strong>
                  <span>
                    {selectedAmbulance.vehicle_type} ·{" "}
                    {selectedAmbulance.operator_name}
                  </span>
                </div>
                <CheckCircle2
                  size={20}
                  className="driver-selected-check"
                />
              </div>
            ) : (
              <div className="driver-selection-empty">
                <Ambulance size={25} />
                <div>
                  <strong>No ambulance selected</strong>
                  <span>
                    Select an available demonstration ambulance below.
                  </span>
                </div>
              </div>
            )}

            {activeAssignments.length > 0 || selectionLocked ? (
              <div className="driver-selection-lock-note">
                <ShieldAlert size={17} />
                <span>
                  Your ambulance is locked because you have an active
                  assignment. Complete the assignment before switching
                  vehicles.
                </span>
              </div>
            ) : (
              <>
                <label
                  className="driver-select-label"
                  htmlFor="driver-global-ambulance"
                >
                  Choose an available ambulance
                </label>

                <select
                  id="driver-global-ambulance"
                  className="driver-global-ambulance-select"
                  value={draftAmbulanceId}
                  disabled={
                    !canSwitchAmbulance ||
                    selectionAmbulances.length === 0
                  }
                  onChange={(event) =>
                    setDraftAmbulanceId(event.target.value)
                  }
                >
                  <option value="">Select an ambulance</option>
                  {selectionAmbulances.map((ambulance) => (
                    <option
                      key={getAmbulanceId(ambulance)}
                      value={getAmbulanceId(ambulance)}
                    >
                      {ambulance.vehicle_code} — {ambulance.vehicle_type}
                      {ambulance.operator_name
                        ? ` · ${ambulance.operator_name}`
                        : ""}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className="driver-button driver-button-primary driver-full-button"
                  onClick={() => void handleAmbulanceSelection()}
                  disabled={
                    !canSwitchAmbulance ||
                    !draftAmbulanceId ||
                    draftAmbulanceId === savedAmbulanceId ||
                    selectionAmbulances.length === 0
                  }
                >
                  {selectionSaving ? (
                    <RefreshCw size={16} className="driver-spin" />
                  ) : (
                    <Ambulance size={17} />
                  )}
                  {selectionSaving
                    ? "Saving selection..."
                    : "Switch Ambulance"}
                </button>
              </>
            )}

            {selectionAmbulances.length === 0 &&
              activeAssignments.length === 0 && (
                <p className="driver-inline-error">
                  No available demonstration ambulances were returned.
                  Please refresh or contact the administrator.
                </p>
              )}

            {selectedAmbulance && !selectionQrVerifiedAt && (
              <div className="driver-selection-qr-section">
                <div className="driver-selection-qr-heading">
                  <ShieldAlert size={19} />
                  <div>
                    <strong>Verify your selected ambulance</strong>
                    <span>
                      Scan the QR code attached to{" "}
                      {selectedAmbulance.vehicle_code}.
                    </span>
                  </div>
                </div>

                <DriverSelectionQRScanner
                  key={savedAmbulanceId}
                  vehicleCode={selectedAmbulance.vehicle_code}
                  onSuccess={handleSelectionQRSuccess}
                />

                <p className="driver-help-text">
                  Only the active QR code registered to this selected
                  ambulance will pass verification. A QR code belonging to
                  another ambulance will be rejected.
                </p>
              </div>
            )}

            {selectedAmbulance && selectionQrVerifiedAt && (
              <div className="driver-selection-lock-note driver-selection-qr-success">
                <CheckCircle2 size={17} />
                <span>
                  Ambulance QR verified for{" "}
                  <strong>{selectedAmbulance.vehicle_code}</strong> at{" "}
                  {formatDate(selectionQrVerifiedAt)}.
                </span>
              </div>
            )}

            <p className="driver-help-text">
              Select your vehicle and verify its ambulance QR code before
              accepting a request. The selected ambulance will be used for
              your next accepted assignment.
            </p>
          </>
        )}
      </section>

      <section className="driver-section">
        <div className="driver-section-heading">
          <div>
            <span className="driver-section-kicker">YOUR CURRENT WORK</span>
            <h2>Active Journey</h2>
          </div>
          <span className="driver-count">
            {activeAssignments.length} active
          </span>
        </div>

        {loading ? (
          <div className="driver-empty">
            <RefreshCw size={22} className="driver-spin" />
            Loading your assignments...
          </div>
        ) : activeAssignments.length === 0 ? (
          <div className="driver-empty">
            <Ambulance size={30} />
            <h3>No active journey</h3>
            <p>Accepted demonstration assignments will appear here.</p>
          </div>
        ) : (
          <div className="driver-assignment-list">
            {activeAssignments.map((assignment) => {
              const assignmentId = assignment.assignment_id;
              const presenceStatus: VehiclePresenceStatus =
                assignment.vehicle_presence_status || "unconfirmed";
              const isWithVehicle = presenceStatus === "with_vehicle";
              const isAway = presenceStatus === "away_from_vehicle";
              const updating =
                updatingAssignmentId === assignmentId;
              const presenceUpdating =
                presenceUpdatingId === assignmentId;
              const transition = nextStatus[assignment.assignment_status];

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
                <article className="driver-assignment-card" key={assignmentId}>
                  <div className="driver-assignment-top">
                    <span
                      className={`driver-priority ${getPriorityClass(
                        assignment.priority
                      )}`}
                    >
                      {(assignment.priority || "normal").toUpperCase()}
                    </span>
                    <span className="driver-status-pill">
                      {assignment.assignment_status.replace(/_/g, " ")}
                    </span>
                  </div>

                  <h3>{assignment.emergency_type}</h3>

                  <div className="driver-info-line">
                    <MapPin size={17} />
                    <span>{assignment.pickup_address}</span>
                  </div>

                  <div className="driver-info-line">
                    <Clock3 size={17} />
                    <span>Assigned: {formatDate(assignment.assigned_at)}</span>
                  </div>

                  <div className="driver-vehicle-summary">
                    <Ambulance size={21} />
                    <div>
                      <small>YOUR ASSIGNED AMBULANCE</small>
                      <strong>{assignment.vehicle_code}</strong>
                      <span>
                        {assignment.vehicle_type} · {assignment.operator_name}
                      </span>
                    </div>
                  </div>

                  <div className="driver-presence-box">
                    <div className="driver-subheading">
                      <Activity size={18} />
                      <strong>Vehicle presence</strong>
                    </div>

                    <div className="driver-presence-status">
                      <span
                        className={`driver-presence-dot ${
                          isWithVehicle
                            ? "dot-green"
                            : isAway
                              ? "dot-red"
                              : "dot-amber"
                        }`}
                      />
                      <strong>{getPresenceLabel(presenceStatus)}</strong>
                      {assignment.vehicle_presence_confirmed_at && (
                        <small>
                          Confirmed {formatDate(
                            assignment.vehicle_presence_confirmed_at
                          )}
                        </small>
                      )}
                    </div>

                    <div className="driver-button-row">
                      <button
                        type="button"
                        className="driver-button driver-button-presence"
                        onClick={() =>
                          void handleVehiclePresenceChange(
                            assignment,
                            "with_vehicle"
                          )
                        }
                        disabled={presenceUpdating || isWithVehicle}
                      >
                        <CheckCircle2 size={16} />
                        With vehicle
                      </button>
                      <button
                        type="button"
                        className="driver-button driver-button-away"
                        onClick={() =>
                          void handleVehiclePresenceChange(
                            assignment,
                            "away_from_vehicle"
                          )
                        }
                        disabled={presenceUpdating || isAway}
                      >
                        <UserRound size={16} />
                        Away
                      </button>
                    </div>
                    <p className="driver-help-text">
                      Confirm this yourself. Phone movement and QR check-in
                      cannot prove physical presence inside the ambulance.
                    </p>
                  </div>

                  <div className="driver-gps-box">
                    <div className="driver-subheading">
                      <Radio size={18} />
                      <strong>GPS tracking</strong>
                      <span
                        className={`driver-live-label ${
                          gpsTracking && isWithVehicle ? "is-live" : ""
                        }`}
                      >
                        {gpsTracking && isWithVehicle ? "LIVE" : "STOPPED"}
                      </span>
                    </div>

                    {!isWithVehicle && (
                      <p className="driver-help-text">
                        Confirm “With vehicle” to enable GPS tracking.
                      </p>
                    )}

                    {visibleGPSPosition && (
                      <p className="driver-coordinate-text">
                        {visibleGPSPosition.latitude.toFixed(5)},{" "}
                        {visibleGPSPosition.longitude.toFixed(5)}
                      </p>
                    )}

                    {gpsLastUpdated && isWithVehicle && (
                      <p className="driver-help-text">
                        Last server update: {gpsLastUpdated}
                      </p>
                    )}

                    {gpsError && (
                      <div className="driver-inline-error">
                        <AlertTriangle size={15} />
                        {gpsError}
                      </div>
                    )}

                    {!gpsTracking ? (
                      <button
                        type="button"
                        className="driver-button driver-button-primary driver-full-button"
                        onClick={() => void startGPSTracking(assignment)}
                        disabled={
                          gpsStarting ||
                          !isWithVehicle ||
                          gpsWatchId.current !== null
                        }
                      >
                        {gpsStarting ? (
                          <RefreshCw size={16} className="driver-spin" />
                        ) : (
                          <Navigation size={16} />
                        )}
                        {gpsStarting ? "Starting GPS..." : "Start GPS"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="driver-button driver-button-stop driver-full-button"
                        onClick={() => {
                          gpsAllowed.current = false;
                          gpsAssignmentId.current = null;
                          stopGPSTracking();
                        }}
                      >
                        <Square size={15} />
                        Stop GPS
                      </button>
                    )}

                    <p className="driver-help-text">
                      GPS updates are sent while this page is active.
                      Background tracking is not guaranteed.
                    </p>
                  </div>

                  <div className="driver-map-wrap">
                    <DriverNavigationMap
                      driverPosition={visibleGPSPosition}
                      pickup={pickup}
                      hospital={hospital}
                      hospitalName={assignment.hospital_name || null}
                      navigationStage={navigationStage}
                    />
                  </div>

                  {navigationStage === "hospital" && (
                    <div className="driver-stage-note">
                      <Ambulance size={17} />
                      Navigation is directed to the assigned hospital.
                    </div>
                  )}

                  <div className="driver-qr-area">
                    <button
                      type="button"
                      className="driver-accordion-button"
                      onClick={() =>
                        setExpandedQR((current) =>
                          current === assignmentId ? null : assignmentId
                        )
                      }
                      aria-expanded={expandedQR === assignmentId}
                    >
                      <span>
                        <ShieldAlert size={17} />
                        Optional ambulance QR check-in
                      </span>
                      <ChevronDown
                        size={18}
                        className={
                          expandedQR === assignmentId ? "rotate-chevron" : ""
                        }
                      />
                    </button>

                    {expandedQR === assignmentId && (
                      <div className="driver-qr-content">
                        <AmbulanceQRScanner
                          assignmentId={assignmentId}
                          vehicleCode={assignment.vehicle_code}
                          onSuccess={(result) =>
                            handleQRCheckInSuccess(
                              assignmentId,
                              result.qr_checked_at
                            )
                          }
                        />
                        {assignment.vehicle_presence_qr_checked_at && (
                          <p className="driver-help-text">
                            Last QR check-in:{" "}
                            {formatDate(
                              assignment.vehicle_presence_qr_checked_at
                            )}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {transition && (
                    <button
                      type="button"
                      className="driver-button driver-button-primary driver-full-button driver-next-step"
                      onClick={() => void handleStatusUpdate(assignment)}
                      disabled={
                        updating ||
                        updatingAssignmentId !== null ||
                        presenceUpdating
                      }
                    >
                      {updating ? (
                        <RefreshCw size={17} className="driver-spin" />
                      ) : transition.status === "completed" ? (
                        <Flag size={17} />
                      ) : (
                        <Navigation size={17} />
                      )}
                      {updating ? "Updating..." : transition.label}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="driver-section driver-pending-section">
        <button
          type="button"
          className="driver-pending-toggle"
          onClick={() => setShowPendingRequests((current) => !current)}
          aria-expanded={showPendingRequests}
        >
          <span>
            <strong>Pending requests</strong>
            <small>
              {requests.length} request{requests.length === 1 ? "" : "s"}{" "}
              available
            </small>
          </span>
          <ChevronDown
            size={20}
            className={showPendingRequests ? "rotate-chevron" : ""}
          />
        </button>

        {showPendingRequests && (
          <div className="driver-pending-content">
            {loading ? (
              <div className="driver-empty">
                <RefreshCw size={20} className="driver-spin" />
                Loading requests...
              </div>
            ) : requests.length === 0 ? (
              <div className="driver-empty">
                <CheckCircle2 size={27} />
                <h3>No pending requests</h3>
                <p>New demonstration requests will appear here.</p>
              </div>
            ) : (
              <div className="driver-request-list">
                {requests.map((request) => {
                  const busy = acceptingId === request.id;
                  const canAccept =
                    Boolean(savedAmbulanceId) &&
                    Boolean(selectedAmbulance) &&
                    Boolean(selectionQrVerifiedAt) &&
                    draftAmbulanceId === savedAmbulanceId &&
                    !selectionSaving &&
                    !selectionLocked &&
                    activeAssignments.length === 0;

                  return (
                    <article className="driver-request-card" key={request.id}>
                      <div className="driver-assignment-top">
                        <span
                          className={`driver-priority ${getPriorityClass(
                            request.priority
                          )}`}
                        >
                          {(request.priority || "normal").toUpperCase()}
                        </span>
                        <span className="driver-status-pill">Pending</span>
                      </div>

                      <h3>{request.emergency_type}</h3>

                      <div className="driver-info-line">
                        <MapPin size={16} />
                        <span>{request.pickup_address}</span>
                      </div>

                      <div className="driver-info-line">
                        <Clock3 size={16} />
                        <span>{formatDate(request.created_at)}</span>
                      </div>

                      <div className="driver-request-selected-ambulance">
                        <Ambulance size={18} />
                        <div>
                          <small>AMBULANCE FOR THIS REQUEST</small>
                          <strong>
                            {selectedAmbulance
                              ? `${selectedAmbulance.vehicle_code} — ${selectedAmbulance.vehicle_type}`
                              : "No ambulance selected"}
                          </strong>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="driver-button driver-button-primary driver-full-button"
                        onClick={() => void handleAccept(request)}
                        disabled={
                          busy ||
                          !canAccept ||
                          acceptingId !== null ||
                          updatingAssignmentId !== null
                        }
                      >
                        {busy ? (
                          <RefreshCw size={16} className="driver-spin" />
                        ) : (
                          <CheckCircle2 size={16} />
                        )}
                        {busy ? "Accepting..." : "Accept request"}
                      </button>

                      {!selectedAmbulance && (
                        <p className="driver-inline-error">
                          Select and save an available ambulance in the My
                          Ambulance section before accepting a request.
                        </p>
                      )}

                      {selectedAmbulance && !selectionQrVerifiedAt && (
                        <p className="driver-inline-error">
                          Verify the selected ambulance by scanning its QR
                          code before accepting a request.
                        </p>
                      )}

                      {activeAssignments.length > 0 && (
                        <p className="driver-help-text">
                          Complete your current assignment before accepting
                          another request.
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {movementWarning &&
        assignments.some(
          (item) =>
            item.assignment_id === movementWarning.assignmentId &&
            item.vehicle_presence_status === "with_vehicle"
        ) && (
          <div className="driver-modal-overlay">
            <div
              className="driver-movement-modal"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="driver-movement-title"
            >
              <div className="driver-warning-icon">
                <AlertTriangle size={30} />
              </div>
              <span className="driver-eyebrow">PRESENCE CHECK</span>
              <h2 id="driver-movement-title">Phone movement detected</h2>

              {movementWarning.source === "gps" ? (
                <p>
                  Your phone has moved approximately{" "}
                  <strong>{movementWarning.distance} metres</strong> from
                  its starting GPS position.
                </p>
              ) : (
                <p>
                  Your phone motion sensors detected movement. This does
                  not establish how far you are from the ambulance.
                </p>
              )}

              <div className="driver-warning-threshold">
                <span>GPS movement threshold</span>
                <strong>30 metres</strong>
              </div>

              <p>Are you still with your assigned ambulance?</p>

              <div className="driver-modal-actions">
                <button
                  type="button"
                  className="driver-button driver-button-away"
                  onClick={() => {
                    const assignment = assignments.find(
                      (item) =>
                        item.assignment_id === movementWarning.assignmentId
                    );

                    if (assignment) {
                      void handleVehiclePresenceChange(
                        assignment,
                        "away_from_vehicle"
                      );
                    }
                    setMovementWarning(null);
                  }}
                >
                  I'm away
                </button>

                <button
                  type="button"
                  className="driver-button driver-button-primary"
                  onClick={confirmStillWithVehicle}
                >
                  <CheckCircle2 size={16} />
                  I'm still with vehicle
                </button>
              </div>

              <p className="driver-help-text">
                This is a phone movement alert, not proof of the driver's
                physical distance from the ambulance. Your confirmation
                controls the presence status.
              </p>
            </div>
          </div>
        )}

      <footer className="driver-footer">
        ResQRoute AI · Driver module · Demonstration environment
      </footer>

      <DriverStyles />
    </main>
  );
}

function DriverStyles() {
  return (
    <style jsx global>{`
      .resq-driver-page,
      .driver-auth-page {
        box-sizing: border-box;
        width: 100%;
        max-width: 100%;
        min-height: 100vh;
        overflow-x: hidden;
        padding: clamp(14px, 3vw, 30px);
        color: #e5eee8;
        background: #080d0a;
        font-family: inherit;
      }

      .resq-driver-page *,
      .resq-driver-page *::before,
      .resq-driver-page *::after,
      .driver-auth-page *,
      .driver-auth-page *::before,
      .driver-auth-page *::after {
        box-sizing: border-box;
        min-width: 0;
      }

      .driver-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 22px;
        width: 100%;
        max-width: 1180px;
        margin: 0 auto 22px;
      }

      .driver-header-main {
        min-width: 0;
      }

      .driver-eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        color: #65df8a;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 1.3px;
      }

      .driver-header h1 {
        margin: 9px 0 5px;
        color: #f4faf5;
        font-size: clamp(26px, 4vw, 36px);
        line-height: 1.15;
        overflow-wrap: anywhere;
      }

      .driver-header p {
        margin: 0;
        color: #9aaba0;
        font-size: 14px;
        line-height: 1.6;
      }

      .driver-identity {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 7px;
        margin-top: 13px;
        color: #c6d4ca;
        font-size: 13px;
      }

      .driver-identity span {
        color: #82948a;
      }

      .driver-header-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 9px;
      }

      .driver-button {
        display: inline-flex;
        justify-content: center;
        align-items: center;
        gap: 8px;
        min-height: 42px;
        max-width: 100%;
        padding: 10px 14px;
        border: 1px solid transparent;
        border-radius: 10px;
        font: inherit;
        font-size: 13px;
        font-weight: 750;
        line-height: 1.25;
        cursor: pointer;
        transition: background 0.18s ease, border-color 0.18s ease,
          opacity 0.18s ease;
      }

      .driver-button:disabled {
        cursor: not-allowed;
        opacity: 0.48;
      }

      .driver-button-primary {
        color: #061009;
        background: #65df8a;
        border-color: #65df8a;
      }

      .driver-button-primary:hover:not(:disabled) {
        background: #82efa1;
      }

      .driver-button-secondary {
        color: #dce8df;
        background: #141e18;
        border-color: #293a2f;
      }

      .driver-button-logout,
      .driver-button-stop {
        color: #ffc2c2;
        background: #281516;
        border-color: #593033;
      }

      .driver-button-presence {
        flex: 1;
        color: #9af0b0;
        background: #10251a;
        border-color: #28583a;
      }

      .driver-button-away {
        flex: 1;
        color: #ffb7b7;
        background: #2a1718;
        border-color: #613437;
      }

      .driver-full-button {
        width: 100%;
        margin-top: 12px;
      }

      .driver-simulation-note,
      .driver-alert {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        width: 100%;
        max-width: 1180px;
        margin: 0 auto 14px;
        padding: 13px 15px;
        border: 1px solid #51401f;
        border-radius: 11px;
        color: #e9d9ac;
        background: #211c11;
        font-size: 13px;
        line-height: 1.55;
      }

      .driver-simulation-note svg,
      .driver-alert svg {
        flex: 0 0 auto;
        margin-top: 1px;
      }

      .driver-alert-error {
        color: #ffc1c1;
        background: #291719;
        border-color: #613237;
      }

      .driver-alert-success {
        color: #a7edb8;
        background: #10251a;
        border-color: #28583a;
      }

      .driver-section {
        width: 100%;
        max-width: 1180px;
        margin: 24px auto;
        padding: clamp(14px, 2.5vw, 22px);
        overflow: hidden;
        border: 1px solid #23342a;
        border-radius: 16px;
        background: #0d1510;
      }

      .driver-section-heading {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        margin-bottom: 18px;
      }

      .driver-section-kicker {
        color: #65df8a;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 1.3px;
      }

      .driver-section-heading h2 {
        margin: 5px 0 0;
        color: #f0f7f1;
        font-size: clamp(20px, 3vw, 25px);
      }

      .driver-count,
      .driver-status-pill {
        display: inline-flex;
        align-items: center;
        padding: 6px 10px;
        border: 1px solid #31533c;
        border-radius: 30px;
        color: #a6edb7;
        background: #12251a;
        font-size: 11px;
        font-weight: 750;
        text-transform: capitalize;
      }

      .driver-assignment-list,
      .driver-request-list {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
        width: 100%;
      }

      .driver-assignment-card,
      .driver-request-card {
        width: 100%;
        min-width: 0;
        max-width: 100%;
        padding: clamp(14px, 2.5vw, 21px);
        overflow: hidden;
        border: 1px solid #2a3b30;
        border-radius: 14px;
        background: #101a14;
      }

      .driver-assignment-card h3,
      .driver-request-card h3 {
        margin: 13px 0;
        color: #f0f7f1;
        font-size: 20px;
        line-height: 1.35;
        overflow-wrap: anywhere;
      }

      .driver-assignment-top {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
      }

      .driver-priority {
        padding: 5px 9px;
        border-radius: 6px;
        color: #fff;
        font-size: 10px;
        font-weight: 850;
        letter-spacing: 0.6px;
      }

      .priority-critical { background: #a92732; }
      .priority-high { background: #a84c1c; }
      .priority-medium { background: #8b6b17; }
      .priority-low { background: #236b3c; }

      .driver-info-line {
        display: flex;
        align-items: flex-start;
        gap: 9px;
        margin: 10px 0;
        color: #c0cec4;
        font-size: 13px;
        line-height: 1.5;
      }

      .driver-info-line svg {
        flex: 0 0 auto;
        color: #72d992;
        margin-top: 1px;
      }

      .driver-vehicle-summary {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-top: 16px;
        padding: 13px;
        border: 1px solid #294331;
        border-radius: 11px;
        background: #122019;
      }

      .driver-vehicle-summary > svg {
        flex: 0 0 auto;
        color: #70df91;
      }

      .driver-vehicle-summary div {
        display: grid;
        gap: 4px;
      }

      .driver-vehicle-summary small {
        color: #89a393;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 1px;
      }

      .driver-vehicle-summary strong {
        color: #effaf1;
        font-size: 17px;
      }

      .driver-vehicle-summary span {
        color: #a4b5a9;
        font-size: 12px;
        overflow-wrap: anywhere;
      }

      .driver-presence-box,
      .driver-gps-box {
        margin-top: 14px;
        padding: 14px;
        border: 1px solid #2a3c30;
        border-radius: 11px;
        background: #0c1510;
      }

      .driver-subheading {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        color: #e8f4eb;
        font-size: 14px;
      }

      .driver-subheading > svg {
        color: #75df95;
      }

      .driver-presence-status {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin: 13px 0;
        color: #d7e5da;
        font-size: 13px;
      }

      .driver-presence-status small {
        width: 100%;
        padding-left: 17px;
        color: #87998d;
        font-size: 11px;
      }

      .driver-presence-dot {
        width: 9px;
        height: 9px;
        border-radius: 50%;
      }

      .dot-green { background: #4cdb7a; }
      .dot-red { background: #ef6262; }
      .dot-amber { background: #eab64e; }

      .driver-button-row {
        display: flex;
        flex-wrap: wrap;
        gap: 9px;
      }

      .driver-help-text {
        margin: 10px 0 0;
        color: #84968a;
        font-size: 11px;
        line-height: 1.55;
      }

      .driver-live-label {
        margin-left: auto;
        padding: 4px 7px;
        border-radius: 5px;
        color: #a5b2a9;
        background: #202a23;
        font-size: 9px;
        font-weight: 850;
        letter-spacing: 0.8px;
      }

      .driver-live-label.is-live {
        color: #9cf0b2;
        background: #12301e;
      }

      .driver-coordinate-text {
        margin: 12px 0 0;
        color: #c5e7ce;
        font-family: monospace;
        font-size: 12px;
        overflow-wrap: anywhere;
      }

      .driver-inline-error {
        display: flex;
        align-items: flex-start;
        gap: 7px;
        margin-top: 10px;
        color: #ffaaaa;
        font-size: 12px;
        line-height: 1.5;
        overflow-wrap: anywhere;
      }

      .driver-map-wrap {
        display: block;
        width: 100%;
        min-width: 0;
        max-width: 100%;
        margin-top: 15px;
        overflow: hidden;
        border: 1px solid #2a3c30;
        border-radius: 11px;
      }

      .driver-map-loading {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 9px;
        min-height: 150px;
        color: #9caf9f;
        background: #101a14;
        font-size: 13px;
      }

      .driver-stage-note {
        display: flex;
        align-items: center;
        gap: 9px;
        margin-top: 11px;
        padding: 11px;
        border-radius: 9px;
        color: #b9e9c6;
        background: #13271a;
        font-size: 12px;
      }

      .driver-qr-area {
        margin-top: 13px;
        border: 1px solid #2a3b30;
        border-radius: 10px;
        overflow: hidden;
      }

      .driver-accordion-button,
      .driver-pending-toggle {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 13px;
        border: 0;
        color: #d9e8dd;
        background: #142019;
        font: inherit;
        text-align: left;
        cursor: pointer;
      }

      .driver-accordion-button span {
        display: flex;
        align-items: center;
        gap: 9px;
        font-size: 12px;
        font-weight: 750;
      }

      .driver-accordion-button span svg {
        color: #75df95;
      }

      .driver-qr-content {
        padding: 13px;
        overflow: hidden;
      }

      .driver-next-step {
        min-height: 48px;
        margin-top: 16px;
        white-space: normal;
      }

      .driver-pending-section {
        padding: 0;
      }

      .driver-pending-toggle {
        padding: 18px;
        background: transparent;
      }

      .driver-pending-toggle span {
        display: grid;
        gap: 4px;
      }

      .driver-pending-toggle strong {
        color: #eff7f0;
        font-size: 17px;
      }

      .driver-pending-toggle small {
        color: #92a398;
        font-size: 12px;
      }

      .driver-pending-content {
        padding: 0 18px 18px;
      }

      .driver-request-card {
        background: #0c1510;
      }

      .driver-select-label {
        display: block;
        margin-top: 16px;
        color: #b9c9bd;
        font-size: 12px;
        font-weight: 700;
      }

      .driver-request-card select,
      .driver-login-form input,
      .driver-global-ambulance-select {
        display: block;
        width: 100%;
        min-height: 44px;
        margin-top: 8px;
        padding: 10px 12px;
        border: 1px solid #35483a;
        border-radius: 9px;
        outline: none;
        color: #e7f2e9;
        background: #0b130e;
        font: inherit;
        font-size: 13px;
      }

      .driver-request-card select:focus,
      .driver-login-form input:focus,
      .driver-global-ambulance-select:focus {
        border-color: #65df8a;
      }

      .driver-ambulance-selector {
        border-color: #31583c;
        background:
          radial-gradient(
            circle at 95% 0%,
            rgba(69, 173, 99, 0.10),
            transparent 40%
          ),
          #0d1510;
      }

      .driver-selection-status {
        display: inline-flex;
        align-items: center;
        padding: 6px 10px;
        border: 1px solid;
        border-radius: 30px;
        font-size: 11px;
        font-weight: 800;
      }

      .selection-available {
        color: #a6edb7;
        background: #12251a;
        border-color: #31533c;
      }

      .selection-locked {
        color: #f1d49a;
        background: #292113;
        border-color: #68512b;
      }

      .driver-selected-vehicle {
        margin-top: 5px;
        border-color: #39764b;
        background: #12271a;
      }

      .driver-selected-check {
        margin-left: auto;
        color: #70df91;
      }

      .driver-selection-empty {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-top: 5px;
        padding: 15px;
        border: 1px dashed #3c5944;
        border-radius: 11px;
        color: #9aaca0;
        background: #0b130e;
      }

      .driver-selection-empty > svg {
        flex: 0 0 auto;
        color: #70df91;
      }

      .driver-selection-empty div {
        display: grid;
        gap: 4px;
      }

      .driver-selection-empty strong {
        color: #e7f2e9;
        font-size: 14px;
      }

      .driver-selection-empty span {
        color: #8fa194;
        font-size: 12px;
        line-height: 1.5;
      }

      .driver-selection-lock-note {
        display: flex;
        align-items: flex-start;
        gap: 9px;
        margin-top: 14px;
        padding: 12px;
        border: 1px solid #5a4828;
        border-radius: 9px;
        color: #e8d6a9;
        background: #211c12;
        font-size: 12px;
        line-height: 1.55;
      }

      .driver-selection-lock-note svg {
        flex: 0 0 auto;
        margin-top: 1px;
      }

      .driver-selection-qr-section {
        margin-top: 16px;
        padding: 14px;
        border: 1px solid #355d40;
        border-radius: 11px;
        background: #0b1710;
      }

      .driver-selection-qr-heading {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        margin-bottom: 12px;
        color: #77e49a;
      }

      .driver-selection-qr-heading > svg {
        flex: 0 0 auto;
        margin-top: 2px;
      }

      .driver-selection-qr-heading div {
        display: grid;
        gap: 4px;
      }

      .driver-selection-qr-heading strong {
        color: #eaf7ed;
        font-size: 14px;
      }

      .driver-selection-qr-heading span {
        color: #9eb3a3;
        font-size: 12px;
        line-height: 1.5;
      }

      .driver-selection-qr-success {
        color: #a7edb8;
        background: #10251a;
        border-color: #28583a;
      }

      .driver-request-selected-ambulance {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-top: 15px;
        padding: 11px;
        border: 1px solid #294331;
        border-radius: 9px;
        background: #122019;
      }

      .driver-request-selected-ambulance > svg {
        flex: 0 0 auto;
        color: #70df91;
      }

      .driver-request-selected-ambulance div {
        display: grid;
        gap: 4px;
      }

      .driver-request-selected-ambulance small {
        color: #89a393;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 0.8px;
      }

      .driver-request-selected-ambulance strong {
        color: #effaf1;
        font-size: 12px;
        overflow-wrap: anywhere;
      }

      .driver-empty {
        display: grid;
        justify-items: center;
        gap: 9px;
        padding: 34px 14px;
        color: #93a69a;
        text-align: center;
      }

      .driver-empty svg {
        color: #69d98b;
      }

      .driver-empty h3 {
        margin: 0;
        color: #e7f1e9;
        font-size: 17px;
      }

      .driver-empty p {
        margin: 0;
        font-size: 13px;
      }

      .driver-modal-overlay {
        position: fixed;
        z-index: 1000;
        inset: 0;
        display: grid;
        place-items: center;
        padding: 16px;
        overflow-y: auto;
        background: rgba(0, 0, 0, 0.78);
      }

      .driver-movement-modal {
        width: 100%;
        max-width: 440px;
        max-height: calc(100vh - 32px);
        padding: 22px;
        overflow-y: auto;
        border: 1px solid #61472a;
        border-radius: 16px;
        color: #e8f0e9;
        background: #121a14;
        text-align: center;
      }

      .driver-warning-icon,
      .driver-login-icon {
        display: grid;
        place-items: center;
        width: 56px;
        height: 56px;
        margin: 0 auto 13px;
        border-radius: 15px;
        color: #f4c36c;
        background: #302514;
      }

      .driver-movement-modal h2 {
        margin: 10px 0;
        font-size: 22px;
      }

      .driver-movement-modal > p {
        color: #b7c5ba;
        font-size: 13px;
        line-height: 1.6;
      }

      .driver-warning-threshold {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        margin: 16px 0;
        padding: 13px;
        border: 1px solid #514126;
        border-radius: 9px;
        color: #d9c99f;
        background: #211c12;
        font-size: 12px;
      }

      .driver-modal-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 9px;
        margin-top: 16px;
      }

      .driver-modal-actions .driver-button {
        min-height: 48px;
        white-space: normal;
      }

      .driver-footer {
        max-width: 1180px;
        margin: 25px auto 5px;
        color: #68796e;
        font-size: 11px;
        text-align: center;
      }

      .driver-auth-page {
        display: grid;
        place-items: center;
      }

      .driver-auth-card {
        width: 100%;
        max-width: 410px;
        padding: 25px;
        border: 1px solid #2a3c30;
        border-radius: 16px;
        background: #101a14;
        text-align: center;
      }

      .driver-auth-card > h1,
      .driver-auth-card > h2 {
        margin: 12px 0 7px;
        color: #eff7f0;
      }

      .driver-auth-card > p {
        color: #9aaca0;
        font-size: 13px;
        line-height: 1.6;
      }

      .driver-auth-card > .driver-eyebrow {
        justify-content: center;
      }

      .driver-login-form {
        display: grid;
        gap: 9px;
        margin-top: 20px;
        text-align: left;
      }

      .driver-login-form label {
        color: #c8d6cc;
        font-size: 12px;
        font-weight: 700;
      }

      .driver-login-form input {
        margin: 0;
      }

      .driver-login-form .driver-button {
        width: 100%;
        margin-top: 5px;
      }

      .driver-muted {
        margin-top: 18px !important;
        font-size: 11px !important;
      }

      .driver-spin {
        animation: driver-spin 1s linear infinite;
      }

      .rotate-chevron {
        transform: rotate(180deg);
      }

      .driver-accordion-button svg,
      .driver-pending-toggle svg {
        transition: transform 0.2s ease;
        flex: 0 0 auto;
      }

      @keyframes driver-spin {
        to { transform: rotate(360deg); }
      }

      @media (min-width: 760px) {
        .driver-assignment-list {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .driver-request-list {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      @media (max-width: 640px) {
        .resq-driver-page {
          padding: 13px;
        }

        .driver-header {
          display: grid;
          gap: 15px;
        }

        .driver-header-actions {
          display: grid;
          grid-template-columns: 1fr 1fr;
          width: 100%;
        }

        .driver-header-actions .driver-button {
          width: 100%;
        }

        .driver-section {
          margin: 17px auto;
          padding: 13px;
          border-radius: 13px;
        }

        .driver-assignment-card,
        .driver-request-card {
          padding: 13px;
        }

        .driver-section-heading {
          align-items: flex-start;
        }

        .driver-presence-status {
          align-items: flex-start;
        }

        .driver-button-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
        }

        .driver-modal-actions {
          grid-template-columns: 1fr;
        }

        .driver-movement-modal {
          padding: 18px;
        }
      }

      @media (max-width: 360px) {
        .driver-button-row,
        .driver-header-actions {
          grid-template-columns: 1fr;
        }

        .driver-assignment-top {
          align-items: flex-start;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .driver-spin {
          animation-duration: 2.5s;
        }

        .driver-accordion-button svg,
        .driver-pending-toggle svg {
          transition: none;
        }
      }
    `}</style>
  );
}
