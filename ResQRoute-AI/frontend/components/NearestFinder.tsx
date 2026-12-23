
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { saveMobileBrowserRequest } from "./MobileRecentRequests";
import {
  Ambulance,
  Building2,
  Crosshair,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Star,
  Siren,
  CheckCircle2,
  Clock3,
} from "lucide-react";

import {
  createRequest,
  getAmbulances,
  getHospitals,
} from "../lib/api";

const PuneMap = dynamic(() => import("./PuneMap"), {
  ssr: false,
  loading: () => (
    <div className="resqroute-map-empty">
      Loading pickup selection map…
    </div>
  ),
});

type AmbulanceRecord =
  Awaited<ReturnType<typeof getAmbulances>>[number];

type HospitalRecord =
  Awaited<ReturnType<typeof getHospitals>>[number];

type CreatedRequest =
  Awaited<ReturnType<typeof createRequest>>;

type PickupLocation = {
  latitude: number;
  longitude: number;
};

type NearbyAmbulance = {
  record: AmbulanceRecord;
  distance: number;
};

type NearbyHospital = {
  record: HospitalRecord;
  distance: number;
};

type RequestPriority = "high" | "critical";

function validCoordinates(
  latitude: unknown,
  longitude: unknown
): boolean {
  if (
    latitude === null ||
    latitude === undefined ||
    longitude === null ||
    longitude === undefined ||
    String(latitude).trim() === "" ||
    String(longitude).trim() === ""
  ) {
    return false;
  }

  const lat = Number(latitude);
  const lon = Number(longitude);

  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function distanceInKm(
  first: PickupLocation,
  second: PickupLocation
): number {
  const earthRadius = 6371;
  const toRadians = (degrees: number) =>
    (degrees * Math.PI) / 180;

  const latitudeDifference = toRadians(
    second.latitude - first.latitude
  );

  const longitudeDifference = toRadians(
    second.longitude - first.longitude
  );

  const a =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(toRadians(first.latitude)) *
      Math.cos(toRadians(second.latitude)) *
      Math.sin(longitudeDifference / 2) ** 2;

  return (
    earthRadius *
    2 *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  );
}

function getDistance(
  pickup: PickupLocation,
  latitude: unknown,
  longitude: unknown
): number | null {
  if (!validCoordinates(latitude, longitude)) {
    return null;
  }

  return distanceInKm(pickup, {
    latitude: Number(latitude),
    longitude: Number(longitude),
  });
}

function formatDistance(distance: number): string {
  return distance < 1
    ? `${(distance * 1000).toFixed(0)} m`
    : `${distance.toFixed(2)} km`;
}

const sectionStyle: React.CSSProperties = {
  width: "100%",
  minWidth: 0,
  boxSizing: "border-box",
};

const responsiveGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
  gap: "14px",
  width: "100%",
  minWidth: 0,
};

const infoCardStyle: React.CSSProperties = {
  minWidth: 0,
  padding: "18px",
  borderRadius: "12px",
  boxSizing: "border-box",
  overflowWrap: "anywhere",
};

export default function NearestFinder() {
  const [ambulances, setAmbulances] =
    useState<AmbulanceRecord[]>([]);

  const [hospitals, setHospitals] =
    useState<HospitalRecord[]>([]);

  const [pickup, setPickup] =
    useState<PickupLocation | null>(null);

  const [latitudeInput, setLatitudeInput] = useState("");
  const [longitudeInput, setLongitudeInput] = useState("");
  const [locationSource, setLocationSource] = useState("");

  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [dataError, setDataError] = useState("");

  const [submittingPriority, setSubmittingPriority] =
    useState<RequestPriority | null>(null);

  const [requestError, setRequestError] = useState("");
  const [callerName, setCallerName] = useState("");
  const [contactNumber, setContactNumber] = useState("");

  const [createdRequest, setCreatedRequest] =
    useState<CreatedRequest | null>(null);

  const automaticLocationRequested = useRef(false);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setDataError("");

    try {
      const [ambulanceRecords, hospitalRecords] =
        await Promise.all([
          getAmbulances(),
          getHospitals(),
        ]);

      setAmbulances(ambulanceRecords);
      setHospitals(hospitalRecords);
    } catch (e) {
      setDataError(
        e instanceof Error
          ? e.message
          : "Could not load ambulance and hospital records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const selectPickup = useCallback(
    (location: PickupLocation, source: string) => {
      setPickup(location);
      setLatitudeInput(location.latitude.toFixed(6));
      setLongitudeInput(location.longitude.toFixed(6));
      setLocationSource(source);
      setError("");
      setCreatedRequest(null);
      setRequestError("");
    },
    []
  );

  const useCurrentLocation = useCallback(
    (automatic = false) => {
      setError("");

      if (!navigator.geolocation) {
        setError(
          "Geolocation is not supported by this browser. Please select a location manually."
        );
        return;
      }

      setLocating(true);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          selectPickup(
            {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            },
            "Browser GPS"
          );

          setLocating(false);
        },
        (locationError) => {
          let message =
            "Could not obtain your current location.";

          if (locationError.code === 1) {
            message =
              "Location permission was denied. Allow location access in your browser settings, or select a point manually.";
          } else if (locationError.code === 2) {
            message =
              "Your current location is unavailable. Try again or select a point manually.";
          } else if (locationError.code === 3) {
            message =
              "Location request timed out. Please try again.";
          }

          if (automatic) {
            message =
              "Automatic location detection was unsuccessful. You can click Use my location to retry or select a location manually. " +
              message;
          }

          setError(message);
          setLocating(false);
        },
        {
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 30000,
        }
      );
    },
    [selectPickup]
  );

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    if (automaticLocationRequested.current) {
      return;
    }

    automaticLocationRequested.current = true;
    useCurrentLocation(true);
  }, [useCurrentLocation]);

  function applyManualCoordinates() {
    const latitude = Number(latitudeInput);
    const longitude = Number(longitudeInput);

    if (
      latitudeInput.trim() === "" ||
      longitudeInput.trim() === "" ||
      !validCoordinates(latitude, longitude)
    ) {
      setError("Enter valid latitude and longitude values.");
      return;
    }

    selectPickup(
      { latitude, longitude },
      "Manually entered coordinates"
    );
  }

  async function submitDemoRequest(
    priority: RequestPriority
  ) {
    if (!pickup) {
      setRequestError(
        "Please detect or select a pickup location first."
      );
      return;
    }

    if (callerName.trim().length < 2) {
      setRequestError("Please enter your name.");
      return;
    }

    if (contactNumber.trim().length < 7) {
      setRequestError("Please enter a valid contact number.");
      return;
    }

    if (submittingPriority !== null) {
      return;
    }

    setSubmittingPriority(priority);
    setRequestError("");
    setCreatedRequest(null);

    try {
      const result = await createRequest({
        caller_name: callerName.trim(),
        contact_number: contactNumber.trim(),
        pickup_address: `GPS pickup: ${pickup.latitude.toFixed(6)}, ${pickup.longitude.toFixed(6)}`,
        emergency_type: "General Emergency",
        priority,
        notes:
          "Demo request created from the selected browser or map location. No ambulance dispatch or assignment triggered.",
        latitude: pickup.latitude,
        longitude: pickup.longitude,
      });

      saveMobileBrowserRequest({
        id: result.id,
        caller_name: result.caller_name,
        contact_number: result.contact_number,
        pickup_address: result.pickup_address,
        emergency_type: result.emergency_type,
        priority: result.priority,
        status: result.status,
        created_at: result.created_at,
      });

      setCreatedRequest(result);
    } catch (e) {
      setRequestError(
        e instanceof Error
          ? e.message
          : "Could not create the demonstration request. Please try again."
      );
    } finally {
      setSubmittingPriority(null);
    }
  }

  const nearbyAmbulances: NearbyAmbulance[] = pickup
    ? ambulances
        .map((record) => {
          const distance = getDistance(
            pickup,
            record.latitude,
            record.longitude
          );

          return distance === null
            ? null
            : { record, distance };
        })
        .filter(
          (item): item is NearbyAmbulance => item !== null
        )
        .sort((a, b) => a.distance - b.distance)
    : [];

  const nearbyHospitals: NearbyHospital[] = pickup
    ? hospitals
        .map((record) => {
          const distance = getDistance(
            pickup,
            record.latitude,
            record.longitude
          );

          return distance === null
            ? null
            : { record, distance };
        })
        .filter(
          (item): item is NearbyHospital => item !== null
        )
        .sort((a, b) => a.distance - b.distance)
    : [];

  const topFiveAvailableAmbulances = nearbyAmbulances
    .filter(
      ({ record }) =>
        String(record.status || "").toLowerCase() ===
        "available"
    )
    .slice(0, 5);

  const nearestAvailableAmbulance =
    topFiveAvailableAmbulances[0] ?? null;

  const nearestActiveHospital =
    nearbyHospitals.find(
      ({ record }) => record.is_active === true
    ) ?? null;

  return (
    <div
      className="resq-nearest-root"
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)",
        gap: "18px",
        width: "100%",
        minWidth: 0,
        maxWidth: "100%",
        boxSizing: "border-box",
        overflowX: "hidden",
      }}
    >
      <style jsx>{`
        .resq-nearest-root :global(.panel) {
          width: 100%;
          min-width: 0;
          max-width: 100%;
          box-sizing: border-box;
          overflow: hidden;
        }

        .resq-nearest-root :global(.panel-heading) {
          min-width: 0;
          flex-wrap: wrap;
          gap: 12px;
        }

        .resq-nearest-root :global(.panel-heading > div) {
          min-width: 0;
          flex: 1 1 220px;
        }

        .resq-nearest-root :global(.panel p),
        .resq-nearest-root :global(.panel h2),
        .resq-nearest-root :global(.panel h3) {
          overflow-wrap: anywhere;
        }

        .resq-nearest-root :global(.table-wrap) {
          width: 100%;
          max-width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }

        .resq-nearest-root :global(table) {
          min-width: 620px;
          width: 100%;
        }

        .resq-nearest-root input {
          max-width: 100%;
          min-width: 0;
          box-sizing: border-box;
          font-size: 16px;
        }

        .resq-nearest-root button {
          max-width: 100%;
          box-sizing: border-box;
          white-space: normal;
        }

        .resq-nearest-root .resource-card {
          min-width: 0;
          overflow-wrap: anywhere;
        }

        @media (max-width: 600px) {
          .resq-nearest-root {
            gap: 14px;
          }

          .resq-nearest-root :global(.panel) {
            padding: 16px;
          }

          .resq-nearest-root :global(.panel-heading h2) {
            font-size: 19px;
            line-height: 1.35;
          }

          .resq-nearest-root :global(.panel-heading p) {
            font-size: 13px;
            line-height: 1.55;
          }

          .resq-nearest-root .location-actions {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr);
          }

          .resq-nearest-root .location-actions button {
            width: 100%;
            justify-content: center;
          }

          .resq-nearest-root .coordinate-grid {
            grid-template-columns: minmax(0, 1fr) !important;
          }

          .resq-nearest-root .priority-grid {
            grid-template-columns: minmax(0, 1fr) !important;
          }
        }
      `}</style>

      {/* PICKUP LOCATION */}
      <section className="panel" style={sectionStyle}>
        <div className="panel-heading">
          <div>
            <h2>Choose pickup location</h2>
            <p>
              Your location is detected automatically when
              this page opens, with your browser&apos;s permission.
            </p>
          </div>
          <MapPin size={21} />
        </div>

        <div
          className="location-actions"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "10px",
            marginBottom: "18px",
          }}
        >
          <button
            type="button"
            className="primary-button"
            onClick={() => useCurrentLocation(false)}
            disabled={locating}
          >
            <Crosshair size={17} />
            {locating ? "Getting location…" : "Use my location"}
          </button>

          <button
            type="button"
            className="secondary-button"
            onClick={() => void loadRecords()}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh records
          </button>
        </div>

        {locating && (
          <div
            className="empty-state"
            style={{ marginBottom: "14px" }}
          >
            <Crosshair size={22} />
            <strong>Detecting your current location…</strong>
            <span>
              Please allow location access when your browser asks.
            </span>
          </div>
        )}

        <div
          className="coordinate-grid"
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 180px), 1fr))",
            gap: "12px",
            marginBottom: "12px",
          }}
        >
          <label style={{ minWidth: 0 }}>
            <strong style={{ fontSize: "12px" }}>
              Latitude
            </strong>
            <input
              type="number"
              step="any"
              value={latitudeInput}
              onChange={(event) =>
                setLatitudeInput(event.target.value)
              }
              placeholder="18.5204"
              style={{
                width: "100%",
                marginTop: "6px",
                padding: "11px",
                border: "1px solid #cbd5e1",
                borderRadius: "8px",
              }}
            />
          </label>

          <label style={{ minWidth: 0 }}>
            <strong style={{ fontSize: "12px" }}>
              Longitude
            </strong>
            <input
              type="number"
              step="any"
              value={longitudeInput}
              onChange={(event) =>
                setLongitudeInput(event.target.value)
              }
              placeholder="73.8567"
              style={{
                width: "100%",
                marginTop: "6px",
                padding: "11px",
                border: "1px solid #cbd5e1",
                borderRadius: "8px",
              }}
            />
          </label>
        </div>

        <button
          type="button"
          className="secondary-button"
          onClick={applyManualCoordinates}
        >
          <MapPin size={16} />
          Apply manual coordinates
        </button>

        {locationSource && pickup && (
          <div
            style={{
              marginTop: "14px",
              padding: "12px",
              borderRadius: "9px",
              background: "#eff6ff",
              color: "#1e40af",
              fontSize: "13px",
              overflowWrap: "anywhere",
            }}
          >
            <strong>Pickup selected · {locationSource}</strong>
            <p style={{ marginTop: "5px" }}>
              {pickup.latitude.toFixed(6)},{" "}
              {pickup.longitude.toFixed(6)}
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="alert error"
            style={{ marginTop: "12px" }}
          >
            {error}
          </div>
        )}

        {dataError && (
          <div
            role="alert"
            className="alert error"
            style={{ marginTop: "12px" }}
          >
            {dataError}
          </div>
        )}
      </section>

      {/* NEAREST RESOURCES */}
      <section className="panel" style={sectionStyle}>
        <div className="panel-heading">
          <div>
            <h2>Your nearest emergency resources</h2>
            <p>
              Automatically ranked from your selected pickup
              location.
            </p>
          </div>
          <Star size={21} />
        </div>

        {!pickup ? (
          <div className="empty-state">
            <MapPin size={24} />
            <strong>Waiting for your location</strong>
            <span>
              Allow GPS access or select a pickup location manually.
            </span>
          </div>
        ) : loading ? (
          <div className="empty-state">
            Calculating nearest resources…
          </div>
        ) : (
          <div style={responsiveGridStyle}>
            <div
              className="resource-card"
              style={{
                ...infoCardStyle,
                border: "1px solid #fcd34d",
                background: "#fffbeb",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "8px",
                  color: "#92400e",
                  fontWeight: 700,
                  fontSize: "13px",
                }}
              >
                <Ambulance size={20} />
                Nearest available ambulance
              </div>

              {nearestAvailableAmbulance ? (
                <>
                  <h3
                    style={{
                      marginTop: "14px",
                      color: "#78350f",
                    }}
                  >
                    {nearestAvailableAmbulance.record.vehicle_code}
                  </h3>

                  <div
                    style={{
                      fontSize: "clamp(24px, 6vw, 28px)",
                      fontWeight: 800,
                      color: "#b45309",
                      marginTop: "5px",
                    }}
                  >
                    {formatDistance(
                      nearestAvailableAmbulance.distance
                    )}
                  </div>

                  <p
                    style={{
                      fontSize: "13px",
                      marginTop: "8px",
                      color: "#78350f",
                    }}
                  >
                    {nearestAvailableAmbulance.record.vehicle_type ||
                      "Type unavailable"}
                    {" · "}
                    {nearestAvailableAmbulance.record.last_known_address ||
                      "Location unavailable"}
                  </p>

                  <span className="status status-available">
                    Recorded status: available
                  </span>
                </>
              ) : (
                <p style={{ marginTop: "14px", color: "#92400e" }}>
                  No available ambulance records with valid coordinates.
                </p>
              )}
            </div>

            <div
              className="resource-card"
              style={{
                ...infoCardStyle,
                border: "1px solid #c4b5fd",
                background: "#f5f3ff",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "8px",
                  color: "#5b21b6",
                  fontWeight: 700,
                  fontSize: "13px",
                }}
              >
                <Building2 size={20} />
                Nearest active hospital record
              </div>

              {nearestActiveHospital ? (
                <>
                  <h3
                    style={{
                      marginTop: "14px",
                      color: "#4c1d95",
                    }}
                  >
                    {nearestActiveHospital.record.name}
                  </h3>

                  <div
                    style={{
                      fontSize: "clamp(24px, 6vw, 28px)",
                      fontWeight: 800,
                      color: "#6d28d9",
                      marginTop: "5px",
                    }}
                  >
                    {formatDistance(
                      nearestActiveHospital.distance
                    )}
                  </div>

                  <p
                    style={{
                      fontSize: "13px",
                      marginTop: "8px",
                      color: "#5b21b6",
                    }}
                  >
                    {nearestActiveHospital.record.address ||
                      "Address unavailable"}
                  </p>

                  <span className="status">
                    Active database record
                  </span>
                </>
              ) : (
                <p style={{ marginTop: "14px", color: "#5b21b6" }}>
                  No active hospital records with valid coordinates.
                </p>
              )}
            </div>
          </div>
        )}

        <p
          style={{
            marginTop: "12px",
            color: "#64748b",
            fontSize: "12px",
          }}
        >
          Results are based on straight-line distance and stored
          demonstration coordinates.
        </p>
      </section>

      {/* DEMONSTRATION REQUEST CREATION */}
      <section className="panel" style={sectionStyle}>
        <div className="panel-heading">
          <div>
            <h2>Create emergency request</h2>
            <p>
              Select a priority to create a demonstration request
              using your selected pickup coordinates.
            </p>
          </div>
          <Siren size={22} />
        </div>

        {!pickup ? (
          <div className="empty-state">
            <MapPin size={24} />
            <strong>Pickup location required</strong>
            <span>
              Detect your location or select a point on the map
              before creating a request.
            </span>
          </div>
        ) : (
          <>
            <div
              style={{
                padding: "12px",
                background: "#eff6ff",
                color: "#1e40af",
                borderRadius: "9px",
                fontSize: "13px",
                marginBottom: "14px",
                overflowWrap: "anywhere",
              }}
            >
              <strong>Request pickup location</strong>
              <p style={{ marginTop: "5px" }}>
                {pickup.latitude.toFixed(6)},{" "}
                {pickup.longitude.toFixed(6)}
              </p>
              <p style={{ marginTop: "4px" }}>
                Source: {locationSource || "Selected location"}
              </p>
            </div>

            {/* CALLER DETAILS */}
            <div
              style={{
                display: "grid",
                gap: "12px",
                marginBottom: "16px",
              }}
            >
              <label style={{ display: "grid", gap: "6px" }}>
                <strong style={{ fontSize: "13px" }}>
                  Your name
                </strong>
                <input
                  type="text"
                  value={callerName}
                  onChange={(event) =>
                    setCallerName(event.target.value)
                  }
                  placeholder="Enter your full name"
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "13px",
                    border: "1px solid #d1d5db",
                    borderRadius: "9px",
                    fontSize: "14px",
                  }}
                />
              </label>

              <label style={{ display: "grid", gap: "6px" }}>
                <strong style={{ fontSize: "13px" }}>
                  Contact number
                </strong>
                <input
                  type="tel"
                  value={contactNumber}
                  onChange={(event) =>
                    setContactNumber(event.target.value)
                  }
                  placeholder="Enter your phone number"
                  required
                  minLength={7}
                  maxLength={20}
                  autoComplete="tel"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "13px",
                    border: "1px solid #d1d5db",
                    borderRadius: "9px",
                    fontSize: "14px",
                  }}
                />
              </label>
            </div>

            <div
              className="priority-grid"
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
                gap: "12px",
              }}
            >
              <button
                type="button"
                onClick={() => void submitDemoRequest("high")}
                disabled={submittingPriority !== null}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexWrap: "wrap",
                  gap: "9px",
                  padding: "15px",
                  border: "1px solid #f59e0b",
                  borderRadius: "10px",
                  background: "#fffbeb",
                  color: "#92400e",
                  fontWeight: 800,
                  cursor:
                    submittingPriority !== null
                      ? "not-allowed"
                      : "pointer",
                  opacity:
                    submittingPriority !== null ? 0.6 : 1,
                }}
              >
                <Siren size={19} />
                {submittingPriority === "high"
                  ? "Creating request…"
                  : "HIGH PRIORITY"}
              </button>

              <button
                type="button"
                onClick={() => void submitDemoRequest("critical")}
                disabled={submittingPriority !== null}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexWrap: "wrap",
                  gap: "9px",
                  padding: "15px",
                  border: "1px solid #dc2626",
                  borderRadius: "10px",
                  background: "#fef2f2",
                  color: "#991b1b",
                  fontWeight: 800,
                  cursor:
                    submittingPriority !== null
                      ? "not-allowed"
                      : "pointer",
                  opacity:
                    submittingPriority !== null ? 0.6 : 1,
                }}
              >
                <ShieldAlert size={19} />
                {submittingPriority === "critical"
                  ? "Creating request…"
                  : "CRITICAL PRIORITY"}
              </button>
            </div>
          </>
        )}

        {submittingPriority && (
          <div
            className="empty-state"
            style={{ marginTop: "14px" }}
          >
            <Clock3 size={20} />
            <strong>Creating demonstration request…</strong>
            <span>Please wait while the request is saved.</span>
          </div>
        )}

        {requestError && (
          <div
            role="alert"
            className="alert error"
            style={{ marginTop: "14px" }}
          >
            {requestError}
          </div>
        )}

        {createdRequest && (
          <div
            role="status"
            style={{
              marginTop: "16px",
              padding: "16px",
              border: "1px solid #86efac",
              borderRadius: "10px",
              background: "#f0fdf4",
              color: "#166534",
              overflowWrap: "anywhere",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "8px",
                fontWeight: 800,
              }}
            >
              <CheckCircle2 size={21} />
              Demonstration request created
            </div>

            <p style={{ marginTop: "10px", fontSize: "13px" }}>
              <strong>Request ID:</strong> {createdRequest.id}
            </p>

            <p style={{ marginTop: "5px", fontSize: "13px" }}>
              <strong>Priority:</strong>{" "}
              {String(createdRequest.priority).toUpperCase()}
            </p>

            <p style={{ marginTop: "5px", fontSize: "13px" }}>
              <strong>Request status:</strong>{" "}
              {createdRequest.status}
            </p>

            <p
              style={{
                marginTop: "10px",
                fontSize: "12px",
                lineHeight: 1.6,
              }}
            >
              This request has been saved as a demonstration
              record only. No ambulance has been booked,
              assigned or dispatched, and no emergency service
              has been contacted.
            </p>
          </div>
        )}

        <div
          className="form-warning"
          style={{
            marginTop: "14px",
            padding: "12px",
            borderRadius: "9px",
            lineHeight: 1.6,
          }}
        >
          <ShieldAlert size={18} />
          <div style={{ minWidth: 0 }}>
            <strong>Important</strong>
            <p>
              This feature creates a sample request in the
              prototype database. It does not contact emergency
              services or guarantee assistance. Do not use it
              to request real emergency help.
            </p>
          </div>
        </div>
      </section>

      {/* MAP */}
      <section
        className="panel map-panel"
        style={sectionStyle}
      >
        <div className="panel-heading">
          <div>
            <h2>Pickup and nearest resources map</h2>
            <p>
              Highlighted markers identify the nearest available
              ambulance and nearest active hospital record.
            </p>
          </div>
          <span className="tag">Interactive map</span>
        </div>

        <div style={{ width: "100%", minWidth: 0 }}>
          <PuneMap
            ambulances={topFiveAvailableAmbulances.map(
              ({ record }) => record
            )}
            hospitals={hospitals}
            selectedLocation={pickup}
            onLocationSelect={(location) =>
              selectPickup(location, "Map selection")
            }
            nearestAmbulanceId={
              nearestAvailableAmbulance?.record.id
                ? String(nearestAvailableAmbulance.record.id)
                : null
            }
            nearestHospitalId={
              nearestActiveHospital?.record.id
                ? String(nearestActiveHospital.record.id)
                : null
            }
          />
        </div>
      </section>

      {/* FIVE NEAREST AVAILABLE AMBULANCES */}
      <section className="panel" style={sectionStyle}>
        <div className="panel-heading">
          <div>
            <h2>Five nearest available ambulances</h2>
            <p>
              Only the five closest ambulances with available
              status are shown.
            </p>
          </div>
          <Ambulance size={21} />
        </div>

        {!pickup ? (
          <div className="empty-state">
            Select a pickup location first.
          </div>
        ) : loading ? (
          <div className="empty-state">
            Loading ambulance records…
          </div>
        ) : topFiveAvailableAmbulances.length === 0 ? (
          <div className="empty-state">
            No ambulance records with valid coordinates were found.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>AMBULANCE</th>
                  <th>TYPE</th>
                  <th>RECORDED LOCATION</th>
                  <th>STATUS</th>
                  <th>DISTANCE</th>
                </tr>
              </thead>
              <tbody>
                {topFiveAvailableAmbulances.map(
                  ({ record, distance }) => (
                    <tr key={record.id}>
                      <td>
                        <strong>{record.vehicle_code}</strong>
                        <small>Demonstration record</small>
                      </td>
                      <td>{record.vehicle_type || "Unknown"}</td>
                      <td>
                        {record.last_known_address ||
                          "Not available"}
                      </td>
                      <td>
                        <span
                          className={`status status-${record.status}`}
                        >
                          {record.status || "Unknown"}
                        </span>
                      </td>
                      <td>
                        <strong>{formatDistance(distance)}</strong>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}

        {pickup && (
          <p
            style={{
              marginTop: "12px",
              color: "#64748b",
              fontSize: "12px",
            }}
          >
            Showing {topFiveAvailableAmbulances.length} of the
            five closest available ambulances.
          </p>
        )}
      </section>

      {/* HOSPITALS */}
      <section className="panel" style={sectionStyle}>
        <div className="panel-heading">
          <div>
            <h2>All hospital records by distance</h2>
            <p>
              Closest records appear first. Active status is
              shown separately.
            </p>
          </div>
          <Building2 size={21} />
        </div>

        {!pickup ? (
          <div className="empty-state">
            Select a pickup location first.
          </div>
        ) : loading ? (
          <div className="empty-state">
            Loading hospital records…
          </div>
        ) : nearbyHospitals.length === 0 ? (
          <div className="empty-state">
            No hospital records with valid coordinates were found.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>HOSPITAL</th>
                  <th>ADDRESS</th>
                  <th>RECORD STATUS</th>
                  <th>DISTANCE</th>
                </tr>
              </thead>
              <tbody>
                {nearbyHospitals.map(
                  ({ record, distance }) => (
                    <tr key={record.id}>
                      <td>
                        <strong>{record.name}</strong>
                        <small>Demonstration record</small>
                      </td>
                      <td>{record.address || "Not available"}</td>
                      <td>
                        <span className="status">
                          {record.is_active
                            ? "Active record"
                            : "Inactive record"}
                        </span>
                      </td>
                      <td>
                        <strong>{formatDistance(distance)}</strong>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}

        {pickup && (
          <p
            style={{
              marginTop: "12px",
              color: "#64748b",
              fontSize: "12px",
            }}
          >
            {nearbyHospitals.length} hospital records with valid
            coordinates.
          </p>
        )}
      </section>

      {/* DISCLAIMER */}
      <div
        className="form-warning"
        style={{
          ...sectionStyle,
          padding: "14px",
          borderRadius: "10px",
          lineHeight: 1.6,
          display: "flex",
          alignItems: "flex-start",
          gap: "10px",
        }}
      >
        <ShieldAlert size={18} style={{ flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <strong>Simulation and distance disclaimer</strong>
          <p>
            Distances are straight-line calculations using stored
            demonstration coordinates. They are not road distances
            or travel-time estimates. Ambulance coordinates are not
            live GPS positions. The available status is a stored
            database status, not confirmed real-time vehicle
            availability. Active hospital records do not confirm
            emergency service availability or available beds. This
            feature does not dispatch or assign an ambulance and is
            not connected to emergency services.
          </p>
        </div>
      </div>
    </div>
  );
}
