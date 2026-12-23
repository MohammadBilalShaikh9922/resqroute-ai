
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { type LatLngExpression } from "leaflet";

import {
  MapContainer,
  CircleMarker,
  Popup,
  TileLayer,
  Polyline,
  useMap,
  useMapEvents,
} from "react-leaflet";

type MapRecord = {
  id?: string;
  name?: string;
  vehicle_code?: string;
  vehicle_type?: string;
  operator_name?: string;
  status?: string;
  address?: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  is_active?: boolean;
  [key: string]: unknown;
};

type PickupLocation = {
  latitude: number;
  longitude: number;
};

type LiveLocation = {
  ambulance_id: string;
  vehicle_code: string;
  vehicle_type: string;
  status: string;
  latitude: number;
  longitude: number;
  recorded_at: string;
  last_used_at: string | null;
};

type PuneMapProps = {
  ambulances: MapRecord[];
  hospitals: MapRecord[];
  liveLocations?: LiveLocation[];
  compact?: boolean;
  selectedLocation?: PickupLocation | null;
  onLocationSelect?: (location: PickupLocation) => void;
  nearestAmbulanceId?: string | null;
  nearestHospitalId?: string | null;
  showRoutePlanner?: boolean;
  mobileMapStyle?: boolean;
};

type MappedAmbulance = {
  item: MapRecord;
  position: [number, number];
  key: string;
  liveLocation: LiveLocation | undefined;
};

type MappedHospital = {
  item: MapRecord;
  position: [number, number];
  key: string;
};

type RouteResult = {
  coordinates: [number, number][];
  distanceKm: number;
  durationMinutes: number;
  originType: "driver GPS" | "stored demo coordinates";
};

const INDIA_CENTER: LatLngExpression = [22.5, 82.0];

const INDIA_BOUNDS: [[number, number], [number, number]] = [
  [6.0, 67.5],
  [37.5, 98.0],
];

function getCoordinates(
  record: {
    latitude?: number | string | null;
    longitude?: number | string | null;
  }
): [number, number] | null {
  const latitude = Number(record.latitude);
  const longitude = Number(record.longitude);

  if (
    record.latitude === null ||
    record.latitude === undefined ||
    record.longitude === null ||
    record.longitude === undefined ||
    String(record.latitude).trim() === "" ||
    String(record.longitude).trim() === "" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  return [latitude, longitude];
}

function getFreshness(value: string) {
  const timestamp = new Date(value).getTime();

  if (!Number.isFinite(timestamp)) return "Unknown";

  const ageSeconds = (Date.now() - timestamp) / 1000;

  if (ageSeconds < 0) return "Unknown";
  if (ageSeconds <= 60) return "Recent GPS update";
  if (ageSeconds <= 300) return "GPS update becoming stale";

  return "Stale GPS update";
}

function MapClickHandler({
  onLocationSelect,
}: {
  onLocationSelect?: (location: PickupLocation) => void;
}) {
  useMapEvents({
    click(event) {
      if (!onLocationSelect) return;

      onLocationSelect({
        latitude: event.latlng.lat,
        longitude: event.latlng.lng,
      });
    },
  });

  return null;
}

/**
 * Detects the viewer's location once when the map opens.
 * If location is unavailable or permission is denied,
 * the map falls back to the India-wide view.
 */
function LocateUserOnMap({
  onLocated,
}: {
  onLocated: (location: PickupLocation | null) => void;
}) {
  const map = useMap();

  useEffect(() => {
    let active = true;

    const showIndiaFallback = () => {
      if (!active) return;

      onLocated(null);

      map.fitBounds(INDIA_BOUNDS, {
        padding: [20, 20],
        animate: false,
      });
    };

    if (!navigator.geolocation) {
      showIndiaFallback();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!active) return;

        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        if (
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude) ||
          latitude < -90 ||
          latitude > 90 ||
          longitude < -180 ||
          longitude > 180
        ) {
          showIndiaFallback();
          return;
        }

        const location = { latitude, longitude };

        onLocated(location);

        map.setView(
          [latitude, longitude],
          13,
          { animate: true }
        );
      },
      () => {
        showIndiaFallback();
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );

    return () => {
      active = false;
    };
  }, [map, onLocated]);

  return null;
}

/**
 * Allows the user to recenter the map on their current GPS location.
 */
function RecenterUserLocation({
  onLocated,
}: {
  onLocated: (location: PickupLocation) => void;
}) {
  const map = useMap();
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");

  const locateUser = () => {
    if (!navigator.geolocation) {
      setError("GPS is not supported by this browser.");
      return;
    }

    setLocating(true);
    setError("");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        if (
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude) ||
          latitude < -90 ||
          latitude > 90 ||
          longitude < -180 ||
          longitude > 180
        ) {
          setLocating(false);
          setError("The device returned an invalid location.");
          return;
        }

        const location = { latitude, longitude };

        onLocated(location);

        map.setView(
          [latitude, longitude],
          16,
          { animate: true }
        );

        setLocating(false);
      },
      (geoError) => {
        setLocating(false);

        if (geoError.code === geoError.PERMISSION_DENIED) {
          setError("Please allow location permission in your browser.");
        } else if (geoError.code === geoError.TIMEOUT) {
          setError("Location request timed out. Please try again.");
        } else {
          setError("Unable to get your location. Please try again.");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  return (
    <div
      style={{
        position: "absolute",
        top: 12,
        right: 12,
        zIndex: 1000,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        gap: 6,
      }}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        onClick={locateUser}
        disabled={locating}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "11px 15px",
          border: "1px solid #d1d5db",
          borderRadius: 12,
          background: "#ffffff",
          color: "#1d4ed8",
          fontSize: 13,
          fontWeight: 750,
          boxShadow: "0 3px 12px rgba(0,0,0,0.18)",
          cursor: locating ? "wait" : "pointer",
          opacity: locating ? 0.7 : 1,
        }}
      >
        <span style={{ fontSize: 18 }}>◎</span>
        {locating ? "Locating..." : "My Location"}
      </button>

      {error && (
        <div
          role="alert"
          style={{
            maxWidth: 220,
            padding: "8px 10px",
            borderRadius: 8,
            background: "#ffffff",
            color: "#b91c1c",
            fontSize: 11,
            boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}

function CenterOnSelectedLocation({
  location,
}: {
  location?: PickupLocation | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!location) return;

    if (
      !Number.isFinite(location.latitude) ||
      !Number.isFinite(location.longitude)
    ) {
      return;
    }

    map.setView(
      [location.latitude, location.longitude],
      Math.max(map.getZoom(), 14),
      { animate: true }
    );
  }, [location?.latitude, location?.longitude, map]);

  return null;
}

function FitRouteBounds({
  coordinates,
}: {
  coordinates: [number, number][];
}) {
  const map = useMap();

  useEffect(() => {
    if (coordinates.length > 1) {
      map.fitBounds(coordinates, {
        padding: [35, 35],
      });
    }
  }, [coordinates, map]);

  return null;
}

function getAmbulanceLabel(item: MapRecord) {
  return item.vehicle_code || item.name || "Demo ambulance";
}

function getHospitalLabel(item: MapRecord) {
  return item.name || "Demo hospital";
}

export default function PuneMap({
  ambulances,
  hospitals,
  liveLocations = [],
  compact = false,
  selectedLocation = null,
  onLocationSelect,
  nearestAmbulanceId = null,
  nearestHospitalId = null,
  showRoutePlanner = true,
  mobileMapStyle = false,
}: PuneMapProps) {
  const [selectedAmbulance, setSelectedAmbulance] = useState("");
  const [selectedHospital, setSelectedHospital] = useState("");
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState("");
  const [userLocation, setUserLocation] =
    useState<PickupLocation | null>(null);

  const handleUserLocated = useCallback(
    (location: PickupLocation | null) => {
      setUserLocation(location);
    },
    []
  );

  const handleUserRecentered = useCallback(
    (location: PickupLocation) => {
      setUserLocation(location);
    },
    []
  );

  const mappedAmbulances = useMemo<MappedAmbulance[]>(() => {
    return ambulances
      .map((item, index) => {
        const key = String(item.id ?? `ambulance-${index}`);

        const liveLocation = liveLocations.find(
          (location) =>
            String(location.ambulance_id) === String(item.id)
        );

        const position = liveLocation
          ? getCoordinates(liveLocation)
          : getCoordinates(item);

        return {
          item,
          position,
          key,
          liveLocation:
            position && liveLocation ? liveLocation : undefined,
        };
      })
      .filter(
        (entry): entry is MappedAmbulance =>
          entry.position !== null
      );
  }, [ambulances, liveLocations]);

  const mappedHospitals = useMemo<MappedHospital[]>(() => {
    return hospitals
      .map((item, index) => ({
        item,
        position: getCoordinates(item),
        key: String(item.id ?? `hospital-${index}`),
      }))
      .filter(
        (entry): entry is MappedHospital =>
          entry.position !== null
      );
  }, [hospitals]);

  useEffect(() => {
    if (
      !mappedAmbulances.some(
        (item) => item.key === selectedAmbulance
      )
    ) {
      setSelectedAmbulance(mappedAmbulances[0]?.key ?? "");
    }
  }, [mappedAmbulances, selectedAmbulance]);

  useEffect(() => {
    if (
      !mappedHospitals.some(
        (item) => item.key === selectedHospital
      )
    ) {
      setSelectedHospital(mappedHospitals[0]?.key ?? "");
    }
  }, [mappedHospitals, selectedHospital]);

  const calculateRoute = useCallback(async () => {
    const ambulance = mappedAmbulances.find(
      (item) => item.key === selectedAmbulance
    );

    const hospital = mappedHospitals.find(
      (item) => item.key === selectedHospital
    );

    if (!ambulance || !hospital) {
      setRouteError(
        "Please select an ambulance and a hospital with valid coordinates."
      );
      return;
    }

    setRouteLoading(true);
    setRouteError("");
    setRoute(null);

    try {
      const [ambulanceLat, ambulanceLon] = ambulance.position;
      const [hospitalLat, hospitalLon] = hospital.position;

      const url =
        `https://router.project-osrm.org/route/v1/driving/` +
        `${ambulanceLon},${ambulanceLat};${hospitalLon},${hospitalLat}` +
        `?overview=full&geometries=geojson&steps=false`;

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(
          "The routing service could not calculate this route."
        );
      }

      const data = await response.json();

      if (
        data.code !== "Ok" ||
        !Array.isArray(data.routes) ||
        !data.routes[0]?.geometry?.coordinates
      ) {
        throw new Error(
          "No road route was found between these coordinates."
        );
      }

      const result = data.routes[0];

      const coordinates: [number, number][] =
        result.geometry.coordinates.map(
          (point: [number, number]) => [point[1], point[0]]
        );

      setRoute({
        coordinates,
        distanceKm: result.distance / 1000,
        durationMinutes: result.duration / 60,
        originType: ambulance.liveLocation
          ? "driver GPS"
          : "stored demo coordinates",
      });
    } catch (error) {
      setRouteError(
        error instanceof Error
          ? error.message
          : "Could not calculate the route. Please try again."
      );
    } finally {
      setRouteLoading(false);
    }
  }, [
    mappedAmbulances,
    mappedHospitals,
    selectedAmbulance,
    selectedHospital,
  ]);

  function handleAmbulanceChange(value: string) {
    setSelectedAmbulance(value);
    setRoute(null);
    setRouteError("");
  }

  function handleHospitalChange(value: string) {
    setSelectedHospital(value);
    setRoute(null);
    setRouteError("");
  }

  const pickupPosition: [number, number] | null =
    selectedLocation &&
    Number.isFinite(selectedLocation.latitude) &&
    Number.isFinite(selectedLocation.longitude) &&
    selectedLocation.latitude >= -90 &&
    selectedLocation.latitude <= 90 &&
    selectedLocation.longitude >= -180 &&
    selectedLocation.longitude <= 180
      ? [selectedLocation.latitude, selectedLocation.longitude]
      : null;

  const gpsCount = mappedAmbulances.filter(
    (item) => item.liveLocation
  ).length;

  return (
    <div className="resq-map-layout">
      <style jsx>{`
        .resq-map-layout {
          display: flex;
          flex-direction: column;
          gap: 22px;
          width: 100%;
          min-width: 0;
        }

        .resq-card {
          min-width: 0;
          padding: 21px;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          background: #ffffff;
          box-shadow: 0 3px 10px rgba(15, 23, 42, 0.045);
        }

        .resq-card-title {
          margin: 0;
          color: #111827;
          font-size: 16px;
          font-weight: 750;
        }

        .resq-card-description {
          margin: 6px 0 0;
          color: #64748b;
          font-size: 12px;
          line-height: 1.7;
        }

        .resq-status-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 13px;
          padding: 15px 18px;
        }

        .resq-status-item {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          color: #64748b;
          font-size: 12px;
        }

        .resq-status-dot {
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background: #0891b2;
        }

        .resq-separator {
          color: #d1d5db;
        }

        .resq-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 17px;
          margin-top: 20px;
        }

        .resq-field {
          display: flex;
          flex-direction: column;
          gap: 9px;
          min-width: 0;
          color: #374151;
          font-size: 12px;
          font-weight: 700;
        }

        .resq-select {
          width: 100%;
          min-width: 0;
          min-height: 46px;
          padding: 10px 12px;
          border: 1px solid #d1d5db;
          border-radius: 10px;
          background: #ffffff;
          color: #111827;
          font-size: 13px;
          outline: none;
        }

        .resq-select:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
        }

        .resq-calculate {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 44px;
          margin-top: 19px;
          padding: 11px 19px;
          border: 0;
          border-radius: 10px;
          background: #2563eb;
          color: #ffffff;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }

        .resq-calculate:hover:not(:disabled) {
          background: #1d4ed8;
        }

        .resq-calculate:disabled {
          cursor: not-allowed;
          opacity: 0.5;
        }

        .resq-error {
          margin-top: 13px;
          padding: 12px;
          border: 1px solid #fecaca;
          border-radius: 9px;
          background: #fef2f2;
          color: #b91c1c;
          font-size: 12px;
          line-height: 1.6;
        }

        .resq-result-heading {
          margin: 22px 0 12px;
          color: #374151;
          font-size: 12px;
          font-weight: 700;
        }

        .resq-result-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 13px;
        }

        .resq-result-card {
          min-width: 0;
          padding: 17px;
          border: 1px solid #dbeafe;
          border-radius: 12px;
          background: #eff6ff;
        }

        .resq-result-label {
          margin: 0;
          color: #64748b;
          font-size: 11px;
          font-weight: 600;
        }

        .resq-result-value {
          margin: 10px 0 0;
          color: #1e40af;
          font-size: 23px;
          font-weight: 800;
          overflow-wrap: anywhere;
        }

        .resq-result-note {
          margin: 6px 0 0;
          color: #64748b;
          font-size: 10px;
          line-height: 1.5;
        }

        .resq-pickup {
          padding: 15px;
          border: 1px solid #bfdbfe;
          border-radius: 12px;
          background: #eff6ff;
          color: #1e40af;
          font-size: 12px;
        }

        .resq-pickup p {
          margin: 6px 0 0;
          line-height: 1.7;
        }

        .resq-legend {
          display: flex;
          flex-wrap: wrap;
          gap: 12px 20px;
          padding: 2px 4px;
          color: #64748b;
          font-size: 11px;
        }

        .resq-legend-item {
          display: inline-flex;
          align-items: center;
          gap: 7px;
        }

        .resq-legend-dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
        }

        .resq-map-card {
          overflow: hidden;
          padding: 0;
        }

        .resq-map-heading {
          padding: 17px 20px;
          border-bottom: 1px solid #e5e7eb;
        }

        .resq-map-frame {
          width: 100%;
          min-width: 0;
          overflow: hidden;
          position: relative;
        }

        .resq-map-layout :global(.leaflet-popup) {
          max-width: min(280px, calc(100vw - 40px)) !important;
        }

        .resq-map-layout :global(.leaflet-popup-content-wrapper) {
          min-width: 210px;
          max-width: 280px;
          border-radius: 12px;
        }

        .resq-map-layout :global(.leaflet-popup-content) {
          width: auto !important;
          min-width: 175px;
          max-width: 245px;
          margin: 12px 14px;
          color: #1f2937;
          font-family: Arial, sans-serif;
          font-size: 13px;
          line-height: 1.6;
          white-space: normal !important;
          word-break: normal !important;
          overflow-wrap: break-word;
        }

        .resq-map-layout :global(.leaflet-popup-content strong) {
          display: inline;
          white-space: normal;
          word-break: normal;
        }

        .resq-map-layout :global(.leaflet-popup-content small) {
          display: block;
          margin-top: 5px;
          white-space: normal;
          line-height: 1.5;
        }

        .resq-map-note {
          margin: 0;
          color: #64748b;
          font-size: 11px;
          line-height: 1.8;
        }

        @media (max-width: 750px) {
          .resq-map-layout {
            gap: 16px;
          }

          .resq-card {
            padding: 16px;
          }

          .resq-result-grid {
            grid-template-columns: 1fr;
          }

          .resq-result-card {
            padding: 14px;
          }

          .resq-result-value {
            font-size: 21px;
          }
        }

        @media (max-width: 560px) {
          .resq-form-grid {
            grid-template-columns: 1fr;
          }

          .resq-status-row {
            gap: 9px;
          }

          .resq-separator {
            display: none;
          }

          .resq-calculate {
            width: 100%;
          }
        }

        :global(.dark) .resq-card {
          border-color: #374151;
          background: #111827;
        }

        :global(.dark) .resq-card-title,
        :global(.dark) .resq-field {
          color: #f9fafb;
        }

        :global(.dark) .resq-card-description,
        :global(.dark) .resq-status-item,
        :global(.dark) .resq-map-note {
          color: #9ca3af;
        }

        :global(.dark) .resq-select {
          border-color: #4b5563;
          background: #1f2937;
          color: #f9fafb;
        }

        :global(.dark) .resq-map-heading {
          border-color: #374151;
        }

        :global(.dark) .resq-result-card {
          border-color: #1e40af;
          background: #172554;
        }

        :global(.dark) .resq-result-value {
          color: #bfdbfe;
        }

        :global(.dark) .resq-result-label,
        :global(.dark) .resq-result-note {
          color: #9ca3af;
        }

        :global(.dark) .resq-pickup {
          border-color: #1e40af;
          background: #172554;
          color: #bfdbfe;
        }

        :global(.dark) .resq-legend {
          color: #d1d5db;
        }
      `}</style>

      {/* GPS STATUS CARD */}
      <section className="resq-card resq-status-row">
        <span className="resq-status-item">
          <span className="resq-status-dot" />
          <strong>{gpsCount}</strong> ambulance driver GPS positions
        </span>

        <span className="resq-separator">|</span>

        <span className="resq-status-item">
          {mappedAmbulances.length} ambulance coordinates
        </span>

        <span className="resq-separator">|</span>

        <span className="resq-status-item">
          {mappedHospitals.length} hospital coordinates
        </span>
      </section>

      {/* ROAD ROUTE PLANNER CARD */}
      {showRoutePlanner && (
        <section className="resq-card">
          <h3 className="resq-card-title">Road route planner</h3>

          <p className="resq-card-description">
            A driver's latest submitted GPS position is preferred as the
            route starting point when available.
          </p>

          <div className="resq-form-grid">
            <label className="resq-field">
              Select ambulance

              <select
                value={selectedAmbulance}
                onChange={(event) =>
                  handleAmbulanceChange(event.target.value)
                }
                disabled={mappedAmbulances.length === 0}
                className="resq-select"
              >
                {mappedAmbulances.length === 0 ? (
                  <option value="">No valid ambulance coordinates</option>
                ) : (
                  mappedAmbulances.map((item) => (
                    <option key={item.key} value={item.key}>
                      {getAmbulanceLabel(item.item)}
                      {item.liveLocation
                        ? " · Driver GPS"
                        : " · Stored position"}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="resq-field">
              Select hospital

              <select
                value={selectedHospital}
                onChange={(event) =>
                  handleHospitalChange(event.target.value)
                }
                disabled={mappedHospitals.length === 0}
                className="resq-select"
              >
                {mappedHospitals.length === 0 ? (
                  <option value="">No valid hospital coordinates</option>
                ) : (
                  mappedHospitals.map((item) => (
                    <option key={item.key} value={item.key}>
                      {getHospitalLabel(item.item)}
                    </option>
                  ))
                )}
              </select>
            </label>
          </div>

          <button
            type="button"
            onClick={() => void calculateRoute()}
            disabled={
              routeLoading ||
              mappedAmbulances.length === 0 ||
              mappedHospitals.length === 0
            }
            className="resq-calculate"
          >
            {routeLoading ? "Calculating route..." : "Calculate route"}
          </button>

          {routeError && (
            <div role="alert" className="resq-error">
              {routeError}
            </div>
          )}

          {route && (
            <>
              <h4 className="resq-result-heading">
                Calculated route results
              </h4>

              <div className="resq-result-grid">
                <article className="resq-result-card">
                  <p className="resq-result-label">Road distance</p>
                  <p className="resq-result-value">
                    {route.distanceKm.toFixed(2)} km
                  </p>
                  <p className="resq-result-note">
                    OSRM road-network distance
                  </p>
                </article>

                <article className="resq-result-card">
                  <p className="resq-result-label">Baseline duration</p>
                  <p className="resq-result-value">
                    {route.durationMinutes.toFixed(0)} min
                  </p>
                  <p className="resq-result-note">
                    Not a live traffic estimate
                  </p>
                </article>

                <article className="resq-result-card">
                  <p className="resq-result-label">Route starting point</p>
                  <p className="resq-result-value">
                    {route.originType === "driver GPS"
                      ? "Driver GPS"
                      : "Stored coordinates"}
                  </p>
                  <p className="resq-result-note">
                    {route.originType === "driver GPS"
                      ? "Latest submitted driver-device position"
                      : "Stored demo ambulance position"}
                  </p>
                </article>
              </div>
            </>
          )}
        </section>
      )}

      {/* PICKUP SELECTION CARD */}
      {onLocationSelect && (
        <section className="resq-pickup">
          <strong>Requestor pickup selection</strong>
          <p>
            Click anywhere on the map to select a pickup location.
            The blue P marker represents the selected point.
          </p>

          {pickupPosition && (
            <p>
              Coordinates: {pickupPosition[0].toFixed(6)},{" "}
              {pickupPosition[1].toFixed(6)}
            </p>
          )}
        </section>
      )}

      {/* MAP LEGEND */}
      <div className="resq-legend">
        <span className="resq-legend-item">
          <span
            className="resq-legend-dot"
            style={{ background: "#0891b2" }}
          />
          Driver GPS position
        </span>

        <span className="resq-legend-item">
          <span
            className="resq-legend-dot"
            style={{ background: "#dc2626" }}
          />
          Stored ambulance position
        </span>

        <span className="resq-legend-item">
          <span
            className="resq-legend-dot"
            style={{ background: "#15803d" }}
          />
          Hospital
        </span>

        <span className="resq-legend-item">
          <span
            className="resq-legend-dot"
            style={{ background: "#2563eb" }}
          />
          Your location
        </span>

        {onLocationSelect && (
          <span className="resq-legend-item">
            <strong style={{ color: "#2563eb" }}>P</strong>
            Pickup location
          </span>
        )}

        {nearestAmbulanceId && (
          <span className="resq-legend-item">
            <strong style={{ color: "#b45309" }}>★</strong>
            Nearest ambulance
          </span>
        )}

        {nearestHospitalId && (
          <span className="resq-legend-item">
            <strong style={{ color: "#7c3aed" }}>★</strong>
            Nearest hospital
          </span>
        )}
      </div>

      {/* MAP CARD */}
      <section className="resq-card resq-map-card">
        <div className="resq-map-heading">
          <h3 className="resq-card-title">
            India Ambulance Network
          </h3>
          <p className="resq-card-description">
            Map centred on your location when GPS permission is available.
            Ambulance and hospital markers show available stored records.
          </p>
        </div>

        <div
          className="resq-map-frame"
          style={{
            height: compact ? "320px" : "480px",
            minHeight: compact ? "320px" : "480px",
          }}
        >
          <MapContainer
            center={INDIA_CENTER}
            zoom={5}
            scrollWheelZoom
            style={{
              width: "100%",
              height: "100%",
            }}
          >
            <TileLayer
              attribution={
                mobileMapStyle
                  ? '&copy; OpenStreetMap contributors &copy; CARTO'
                  : '&copy; OpenStreetMap contributors'
              }
              url={
                mobileMapStyle
                  ? "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                  : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              }
            />

            <LocateUserOnMap onLocated={handleUserLocated} />

            <RecenterUserLocation
              onLocated={handleUserRecentered}
            />

            <MapClickHandler onLocationSelect={onLocationSelect} />

            <CenterOnSelectedLocation location={selectedLocation} />

            {/* USER LOCATION MARKER */}
            {userLocation && (
              <CircleMarker
                center={[
                  userLocation.latitude,
                  userLocation.longitude,
                ]}
                radius={9}
                pathOptions={{
                  color: "#ffffff",
                  weight: 3,
                  fillColor: "#2563eb",
                  fillOpacity: 1,
                }}
              >
                <Popup>
                  <strong>Your current location</strong>
                  <br />
                  Latitude: {userLocation.latitude.toFixed(6)}
                  <br />
                  Longitude: {userLocation.longitude.toFixed(6)}
                  <br />
                  <small>
                    Location provided by this device's browser GPS.
                  </small>
                </Popup>
              </CircleMarker>
            )}

            {/* AMBULANCE MARKERS */}
            {mappedAmbulances.map(
              ({ item, position, key, liveLocation }) => {
                const isNearest =
                  nearestAmbulanceId !== null &&
                  nearestAmbulanceId !== undefined &&
                  String(item.id) === String(nearestAmbulanceId);

                const isGPS = Boolean(liveLocation);

                return (
                  <CircleMarker
                    key={key}
                    center={position}
                    radius={isNearest ? 13 : isGPS ? 11 : 10}
                    pathOptions={{
                      color: "#ffffff",
                      weight: 3,
                      fillColor: isNearest
                        ? "#f59e0b"
                        : isGPS
                          ? "#0891b2"
                          : "#dc2626",
                      fillOpacity: 1,
                    }}
                  >
                    <Popup>
                      <strong>{getAmbulanceLabel(item)}</strong>

                      {isNearest && (
                        <>
                          <br />
                          <strong style={{ color: "#b45309" }}>
                            ★ Nearest available ambulance
                          </strong>
                        </>
                      )}

                      <br />
                      Type: {item.vehicle_type || "Not available"}
                      <br />
                      Status: {item.status || "Not available"}
                      <br />
                      Position: {isGPS ? "Driver GPS" : "Stored demo coordinates"}

                      {liveLocation && (
                        <>
                          <br />
                          GPS freshness: {getFreshness(liveLocation.recorded_at)}
                          <br />
                          Recorded: {new Date(liveLocation.recorded_at).toLocaleString()}
                        </>
                      )}

                      <br />
                      <small>
                        {isGPS
                          ? "Submitted from the driver's browser/device; not independently verified vehicle movement."
                          : "No GPS record available. Showing stored demo coordinates."}
                      </small>
                    </Popup>
                  </CircleMarker>
                );
              }
            )}

            {/* HOSPITAL MARKERS */}
            {mappedHospitals.map(({ item, position, key }) => {
              const isNearest =
                nearestHospitalId !== null &&
                nearestHospitalId !== undefined &&
                String(item.id) === String(nearestHospitalId);

              return (
                <CircleMarker
                  key={key}
                  center={position}
                  radius={isNearest ? 13 : 10}
                  pathOptions={{
                    color: "#ffffff",
                    weight: 3,
                    fillColor: isNearest ? "#7c3aed" : "#15803d",
                    fillOpacity: 1,
                  }}
                >
                  <Popup>
                    <strong>{getHospitalLabel(item)}</strong>

                    {isNearest && (
                      <>
                        <br />
                        <strong style={{ color: "#7c3aed" }}>
                          ★ Nearest hospital record
                        </strong>
                      </>
                    )}

                    <br />
                    Address: {item.address || "Not available"}
                    <br />
                    Status:{" "}
                    {item.is_active === undefined
                      ? "Not available"
                      : item.is_active
                        ? "Active record"
                        : "Inactive record"}
                    <br />
                    <small>
                      Recorded hospital coordinates — not live capacity data.
                    </small>
                  </Popup>
                </CircleMarker>
              );
            })}

            {/* PICKUP MARKER */}
            {pickupPosition && (
              <CircleMarker
                center={pickupPosition}
                radius={12}
                pathOptions={{
                  color: "#ffffff",
                  weight: 3,
                  fillColor: "#2563eb",
                  fillOpacity: 1,
                }}
              >
                <Popup>
                  <strong>Selected pickup location</strong>
                  <br />
                  Latitude: {pickupPosition[0].toFixed(6)}
                  <br />
                  Longitude: {pickupPosition[1].toFixed(6)}
                </Popup>
              </CircleMarker>
            )}

            {/* ROUTE LINE */}
            {route && (
              <>
                <Polyline
                  positions={route.coordinates}
                  pathOptions={{
                    color: "#2563eb",
                    weight: 5,
                    opacity: 0.85,
                  }}
                />

                <FitRouteBounds coordinates={route.coordinates} />
              </>
            )}
          </MapContainer>
        </div>
      </section>

      <p className="resq-map-note">
        Research prototype only. The viewer's location is obtained through
        browser geolocation permission. Driver GPS markers use the latest
        submitted browser/device coordinates when available. These are
        separate location sources. Old GPS records remain identifiable by
        their timestamps and freshness labels. Stored coordinates are used
        when no valid GPS record exists. OSRM routes use OpenStreetMap road
        data and provide baseline duration estimates, not live traffic or
        emergency navigation. Hospital coordinates and capacity are not
        live availability information. The India-wide view does not mean
        that ambulance or hospital records are available in every region.
      </p>
    </div>
  );
}
