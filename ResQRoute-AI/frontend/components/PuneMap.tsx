
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { divIcon, type LatLngExpression } from "leaflet";

import {
  MapContainer,
  Marker,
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
};

type MappedRecord = {
  item: MapRecord;
  position: [number, number];
  key: string;
  liveLocation: LiveLocation | undefined;
};

type RouteResult = {
  coordinates: [number, number][];
  distanceKm: number;
  durationMinutes: number;
  originType: "driver GPS" | "stored demo coordinates";
};

const PUNE_CENTER: LatLngExpression = [18.5204, 73.8567];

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

function createMarkerIcon(
  type:
    | "ambulance"
    | "live-ambulance"
    | "hospital"
    | "pickup"
    | "nearest-ambulance"
    | "nearest-hospital"
) {
  const styles = {
    ambulance: {
      background: "#dc2626",
      label: "A",
    },
    "live-ambulance": {
      background: "#0891b2",
      label: "GPS",
    },
    hospital: {
      background: "#15803d",
      label: "H",
    },
    pickup: {
      background: "#2563eb",
      label: "P",
    },
    "nearest-ambulance": {
      background: "#f59e0b",
      label: "★",
    },
    "nearest-hospital": {
      background: "#7c3aed",
      label: "★",
    },
  };

  const marker = styles[type];

  const isGPS = type === "live-ambulance";

  return divIcon({
    className: "resqroute-map-marker",
    html: `
      <div style="
        width: ${isGPS ? "46px" : "40px"};
        height: ${isGPS ? "46px" : "40px"};
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: ${marker.background};
        color: white;
        border: 3px solid white;
        box-shadow: 0 2px 12px rgba(0,0,0,0.35);
        font-size: ${isGPS ? "11px" : "17px"};
        font-weight: 900;
      ">
        ${marker.label}
      </div>
    `,
    iconSize: [isGPS ? 46 : 40, isGPS ? 46 : 40],
    iconAnchor: [isGPS ? 23 : 20, isGPS ? 23 : 20],
    popupAnchor: [0, -20],
  });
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
}: PuneMapProps) {
  const [selectedAmbulance, setSelectedAmbulance] = useState("");
  const [selectedHospital, setSelectedHospital] = useState("");
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState("");

  const ambulanceIcon = useMemo(
    () => createMarkerIcon("ambulance"),
    []
  );

  const liveAmbulanceIcon = useMemo(
    () => createMarkerIcon("live-ambulance"),
    []
  );

  const hospitalIcon = useMemo(
    () => createMarkerIcon("hospital"),
    []
  );

  const pickupIcon = useMemo(
    () => createMarkerIcon("pickup"),
    []
  );

  const nearestAmbulanceIcon = useMemo(
    () => createMarkerIcon("nearest-ambulance"),
    []
  );

  const nearestHospitalIcon = useMemo(
    () => createMarkerIcon("nearest-hospital"),
    []
  );

  const mappedAmbulances = useMemo(() => {
    return ambulances
      .map((item, index) => {
        const key = String(item.id ?? `ambulance-${index}`);

        const liveLocation = liveLocations.find(
          (location) =>
            String(location.ambulance_id) === String(item.id)
        );

        // Prefer the driver's latest submitted GPS coordinates.
        // Fall back to stored demo coordinates when no GPS exists.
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
        (entry): entry is MappedRecord =>
          entry.position !== null
      );
  }, [ambulances, liveLocations]);

  const mappedHospitals = useMemo(
    () =>
      hospitals
        .map((item, index) => ({
          item,
          position: getCoordinates(item),
          key: String(item.id ?? `hospital-${index}`),
        }))
        .filter(
          (entry): entry is MappedRecord =>
            entry.position !== null
        ),
    [hospitals]
  );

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
    <div className="resqroute-map-wrapper space-y-4">

      {/* MAP STATUS */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 text-sm dark:border-gray-800 dark:bg-gray-950">
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-cyan-500" />
          <strong>{gpsCount}</strong>
          <span className="text-gray-500">GPS positions</span>
        </span>

        <span className="text-gray-300">|</span>

        <span className="text-gray-500">
          {mappedAmbulances.length} ambulance coordinates
        </span>

        <span className="text-gray-300">|</span>

        <span className="text-gray-500">
          {mappedHospitals.length} hospital coordinates
        </span>
      </div>

      {/* ROUTE PLANNER */}
      <section className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
        <div className="mb-3">
          <h3 className="font-semibold">Road route planner</h3>
          <p className="mt-1 text-xs text-gray-500">
            A driver's latest submitted GPS position is preferred
            as the route starting point when available.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-xs font-semibold">
            Select ambulance

            <select
              value={selectedAmbulance}
              onChange={(event) =>
                handleAmbulanceChange(event.target.value)
              }
              disabled={mappedAmbulances.length === 0}
              className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-gray-900 dark:border-gray-700"
            >
              {mappedAmbulances.length === 0 ? (
                <option value="">No valid ambulance coordinates</option>
              ) : (
                mappedAmbulances.map((item) => (
                  <option key={item.key} value={item.key}>
                    {getAmbulanceLabel(item.item)}
                    {item.liveLocation ? " · Driver GPS" : " · Stored position"}
                  </option>
                ))
              )}
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-semibold">
            Select hospital

            <select
              value={selectedHospital}
              onChange={(event) =>
                handleHospitalChange(event.target.value)
              }
              disabled={mappedHospitals.length === 0}
              className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-gray-900 dark:border-gray-700"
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
          className="mt-3 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {routeLoading ? "Calculating route..." : "Calculate route"}
        </button>

        {routeError && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {routeError}
          </p>
        )}

        {route && (
          <div className="mt-3 flex flex-wrap gap-5 rounded-lg bg-blue-50 p-3 text-blue-900 dark:bg-blue-950 dark:text-blue-100">
            <div>
              <strong>{route.distanceKm.toFixed(2)} km</strong>
              <p className="text-xs">Road distance</p>
            </div>

            <div>
              <strong>{route.durationMinutes.toFixed(0)} min</strong>
              <p className="text-xs">Baseline duration</p>
            </div>

            <div>
              <strong>
                {route.originType === "driver GPS"
                  ? "Driver GPS"
                  : "Stored coordinates"}
              </strong>
              <p className="text-xs">Route starting point</p>
            </div>
          </div>
        )}
      </section>

      {/* PICKUP SELECTION */}
      {onLocationSelect && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-100">
          <strong>Requestor pickup selection</strong>
          <p className="mt-1 text-xs">
            Click anywhere on the map to select a pickup location.
            The blue P marker represents the selected point.
          </p>

          {pickupPosition && (
            <p className="mt-2 font-mono text-xs">
              {pickupPosition[0].toFixed(6)},{" "}
              {pickupPosition[1].toFixed(6)}
            </p>
          )}
        </div>
      )}

      {/* MAP LEGEND */}
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-600 dark:text-gray-300">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-cyan-600" />
          Driver GPS position
        </span>

        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-red-600" />
          Stored ambulance position
        </span>

        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-green-700" />
          Hospital
        </span>

        {onLocationSelect && (
          <span className="flex items-center gap-1.5">
            <strong className="text-blue-600">P</strong>
            Pickup location
          </span>
        )}

        {nearestAmbulanceId && (
          <span className="font-semibold text-amber-600">
            ★ Nearest ambulance
          </span>
        )}

        {nearestHospitalId && (
          <span className="font-semibold text-purple-600">
            ★ Nearest hospital
          </span>
        )}
      </div>

      {/* MAP */}
      <div
        className="resqroute-map-frame overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800"
        style={{
          height: compact ? "320px" : "480px",
          minHeight: compact ? "320px" : "480px",
        }}
      >
        <MapContainer
          center={PUNE_CENTER}
          zoom={12}
          scrollWheelZoom
          style={{
            width: "100%",
            height: "100%",
          }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapClickHandler onLocationSelect={onLocationSelect} />

          <CenterOnSelectedLocation location={selectedLocation} />

          {/* AMBULANCES */}
          {mappedAmbulances.map(({ item, position, key, liveLocation }) => {
            const isNearest =
              nearestAmbulanceId !== null &&
              nearestAmbulanceId !== undefined &&
              String(item.id) === String(nearestAmbulanceId);

            const isGPS = Boolean(liveLocation);

            return (
              <Marker
                key={key}
                position={position}
                icon={
                  isNearest
                    ? nearestAmbulanceIcon
                    : isGPS
                      ? liveAmbulanceIcon
                      : ambulanceIcon
                }
                zIndexOffset={isNearest || isGPS ? 800 : 0}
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
              </Marker>
            );
          })}

          {/* HOSPITALS */}
          {mappedHospitals.map(({ item, position, key }) => {
            const isNearest =
              nearestHospitalId !== null &&
              nearestHospitalId !== undefined &&
              String(item.id) === String(nearestHospitalId);

            return (
              <Marker
                key={key}
                position={position}
                icon={isNearest ? nearestHospitalIcon : hospitalIcon}
                zIndexOffset={isNearest ? 800 : 0}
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
              </Marker>
            );
          })}

          {/* REQUESTOR PICKUP */}
          {pickupPosition && (
            <Marker
              position={pickupPosition}
              icon={pickupIcon}
              zIndexOffset={1000}
            >
              <Popup>
                <strong>Selected pickup location</strong>
                <br />
                Latitude: {pickupPosition[0].toFixed(6)}
                <br />
                Longitude: {pickupPosition[1].toFixed(6)}
              </Popup>
            </Marker>
          )}

          {/* ROUTE */}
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

      <p className="text-xs leading-5 text-gray-500">
        Research prototype only. Driver GPS markers use the latest
        submitted browser/device coordinates when available. Old GPS
        records remain identifiable by their timestamps and freshness
        labels. Stored coordinates are used when no valid GPS record
        exists. OSRM routes use OpenStreetMap road data and provide
        baseline duration estimates, not live traffic or emergency
        navigation. Hospital coordinates and capacity are not live
        availability information.
      </p>
    </div>
  );
}
