
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  divIcon,
  type LatLngExpression,
} from "leaflet";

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

type PuneMapProps = {
  ambulances: MapRecord[];
  hospitals: MapRecord[];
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
};

type RouteResult = {
  coordinates: [number, number][];
  distanceKm: number;
  durationMinutes: number;
};

const PUNE_CENTER: LatLngExpression = [18.5204, 73.8567];

function getCoordinates(
  record: MapRecord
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

function createMarkerIcon(
  type:
    | "ambulance"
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

  return divIcon({
    className: "resqroute-map-marker",
    html: `
      <div style="
        width: 40px;
        height: 40px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: ${marker.background};
        color: white;
        border: 3px solid white;
        box-shadow: 0 2px 10px rgba(0,0,0,0.35);
        font-size: 17px;
        font-weight: 900;
      ">
        ${marker.label}
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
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
  }, [
    location?.latitude,
    location?.longitude,
    map,
  ]);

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
  return (
    item.vehicle_code ||
    item.name ||
    "Demo ambulance"
  );
}

function getHospitalLabel(item: MapRecord) {
  return item.name || "Demo hospital";
}

export default function PuneMap({
  ambulances,
  hospitals,
  compact = false,
  selectedLocation = null,
  onLocationSelect,
  nearestAmbulanceId = null,
  nearestHospitalId = null,
}: PuneMapProps) {
  const [selectedAmbulance, setSelectedAmbulance] =
    useState("");

  const [selectedHospital, setSelectedHospital] =
    useState("");

  const [route, setRoute] =
    useState<RouteResult | null>(null);

  const [routeLoading, setRouteLoading] =
    useState(false);

  const [routeError, setRouteError] =
    useState("");

  const ambulanceIcon = useMemo(
    () => createMarkerIcon("ambulance"),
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

  const mappedAmbulances = useMemo(
    () =>
      ambulances
        .map((item, index) => ({
          item,
          position: getCoordinates(item),
          key: item.id ?? `ambulance-${index}`,
        }))
        .filter(
          (entry): entry is MappedRecord =>
            entry.position !== null
        ),
    [ambulances]
  );

  const mappedHospitals = useMemo(
    () =>
      hospitals
        .map((item, index) => ({
          item,
          position: getCoordinates(item),
          key: item.id ?? `hospital-${index}`,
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
      setSelectedAmbulance(
        mappedAmbulances[0]?.key ?? ""
      );
    }
  }, [mappedAmbulances, selectedAmbulance]);

  useEffect(() => {
    if (
      !mappedHospitals.some(
        (item) => item.key === selectedHospital
      )
    ) {
      setSelectedHospital(
        mappedHospitals[0]?.key ?? ""
      );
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
      const [ambulanceLat, ambulanceLon] =
        ambulance.position;

      const [hospitalLat, hospitalLon] =
        hospital.position;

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
          (point: [number, number]) => [
            point[1],
            point[0],
          ]
        );

      setRoute({
        coordinates,
        distanceKm: result.distance / 1000,
        durationMinutes: result.duration / 60,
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
      ? [
          selectedLocation.latitude,
          selectedLocation.longitude,
        ]
      : null;

  return (
    <div className="resqroute-map-wrapper">
      <div
        style={{
          padding: "16px",
          marginBottom: "14px",
          border: "1px solid #e2e8f0",
          borderRadius: "12px",
          background: "#ffffff",
        }}
      >
        <div style={{ marginBottom: "12px" }}>
          <strong
            style={{
              color: "#0f172a",
              fontSize: "15px",
            }}
          >
            Road route planner
          </strong>

          <p
            style={{
              color: "#64748b",
              fontSize: "12px",
              marginTop: "4px",
            }}
          >
            Select a demo ambulance and a hospital to
            calculate a baseline road route.
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(190px, 1fr))",
            gap: "12px",
          }}
        >
          <label
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              color: "#334155",
              fontSize: "12px",
              fontWeight: 600,
            }}
          >
            Select ambulance

            <select
              value={selectedAmbulance}
              onChange={(event) =>
                handleAmbulanceChange(event.target.value)
              }
              disabled={mappedAmbulances.length === 0}
              style={{
                width: "100%",
                padding: "10px",
                border: "1px solid #cbd5e1",
                borderRadius: "8px",
                background: "#fff",
                color: "#0f172a",
              }}
            >
              {mappedAmbulances.length === 0 ? (
                <option value="">
                  No valid ambulance coordinates
                </option>
              ) : (
                mappedAmbulances.map((item) => (
                  <option
                    key={item.key}
                    value={item.key}
                  >
                    {getAmbulanceLabel(item.item)}
                  </option>
                ))
              )}
            </select>
          </label>

          <label
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              color: "#334155",
              fontSize: "12px",
              fontWeight: 600,
            }}
          >
            Select hospital

            <select
              value={selectedHospital}
              onChange={(event) =>
                handleHospitalChange(event.target.value)
              }
              disabled={mappedHospitals.length === 0}
              style={{
                width: "100%",
                padding: "10px",
                border: "1px solid #cbd5e1",
                borderRadius: "8px",
                background: "#fff",
                color: "#0f172a",
              }}
            >
              {mappedHospitals.length === 0 ? (
                <option value="">
                  No valid hospital coordinates
                </option>
              ) : (
                mappedHospitals.map((item) => (
                  <option
                    key={item.key}
                    value={item.key}
                  >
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
          style={{
            marginTop: "14px",
            padding: "10px 16px",
            border: "none",
            borderRadius: "8px",
            background:
              routeLoading ||
              mappedAmbulances.length === 0 ||
              mappedHospitals.length === 0
                ? "#94a3b8"
                : "#2563eb",
            color: "#ffffff",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          {routeLoading
            ? "Calculating route…"
            : "Calculate Route"}
        </button>

        {routeError && (
          <p
            role="alert"
            style={{
              color: "#b91c1c",
              fontSize: "13px",
              marginTop: "10px",
            }}
          >
            {routeError}
          </p>
        )}

        {route && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "18px",
              marginTop: "14px",
              padding: "12px",
              borderRadius: "8px",
              background: "#eff6ff",
              color: "#1e3a8a",
            }}
          >
            <div>
              <strong>
                {route.distanceKm.toFixed(2)} km
              </strong>
              <div style={{ fontSize: "11px" }}>
                Road distance
              </div>
            </div>

            <div>
              <strong>
                {route.durationMinutes.toFixed(0)} min
              </strong>
              <div style={{ fontSize: "11px" }}>
                Baseline estimated duration
              </div>
            </div>
          </div>
        )}
      </div>

      {onLocationSelect && (
        <div
          style={{
            padding: "12px 14px",
            marginBottom: "14px",
            border: "1px solid #bfdbfe",
            borderRadius: "10px",
            background: "#eff6ff",
            color: "#1e40af",
            fontSize: "13px",
          }}
        >
          <strong>Manual pickup selection</strong>

          <p style={{ marginTop: "4px" }}>
            Click anywhere on the map to select a pickup
            location. The blue P marker shows your
            selected point.
          </p>

          {pickupPosition && (
            <p style={{ marginTop: "6px" }}>
              Selected coordinates:{" "}
              {pickupPosition[0].toFixed(6)},{" "}
              {pickupPosition[1].toFixed(6)}
            </p>
          )}
        </div>
      )}

      <div className="resqroute-map-legend">
        <span>
          <i className="resqroute-legend-ambulance" />
          Ambulance
        </span>

        <span>
          <i className="resqroute-legend-hospital" />
          Hospital
        </span>

        {nearestAmbulanceId && (
          <span style={{ color: "#b45309", fontWeight: 700 }}>
            ★ Nearest ambulance
          </span>
        )}

        {nearestHospitalId && (
          <span style={{ color: "#7c3aed", fontWeight: 700 }}>
            ★ Nearest hospital
          </span>
        )}

        {onLocationSelect && (
          <span>
            <strong
              style={{
                color: "#2563eb",
                marginRight: "5px",
              }}
            >
              P
            </strong>
            Pickup location
          </span>
        )}

        <span className="resqroute-map-count">
          {mappedAmbulances.length} ambulance coordinates ·{" "}
          {mappedHospitals.length} hospital coordinates
        </span>
      </div>

      <div
        className="resqroute-map-frame"
        style={
          compact
            ? {
                height: "320px",
                minHeight: "320px",
              }
            : {
                minHeight: "480px",
              }
        }
      >
        <MapContainer
          center={PUNE_CENTER}
          zoom={12}
          scrollWheelZoom
          style={{
            width: "100%",
            height: "100%",
            minHeight: compact ? "320px" : "480px",
          }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapClickHandler
            onLocationSelect={onLocationSelect}
          />

          <CenterOnSelectedLocation
            location={selectedLocation}
          />

          {mappedAmbulances.map(
            ({ item, position, key }) => {
              const isNearest =
                nearestAmbulanceId !== null &&
                nearestAmbulanceId !== undefined &&
                String(item.id) === String(nearestAmbulanceId);

              return (
                <Marker
                  key={key}
                  position={position}
                  icon={
                    isNearest
                      ? nearestAmbulanceIcon
                      : ambulanceIcon
                  }
                  zIndexOffset={isNearest ? 800 : 0}
                >
                  <Popup>
                    <strong>
                      {getAmbulanceLabel(item)}
                    </strong>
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
                    Location: {item.address || "Recorded coordinates"}
                    <br />
                    <small>
                      Stored demo coordinates — not live GPS.
                    </small>
                  </Popup>
                </Marker>
              );
            }
          )}

          {mappedHospitals.map(
            ({ item, position, key }) => {
              const isNearest =
                nearestHospitalId !== null &&
                nearestHospitalId !== undefined &&
                String(item.id) === String(nearestHospitalId);

              return (
                <Marker
                  key={key}
                  position={position}
                  icon={
                    isNearest
                      ? nearestHospitalIcon
                      : hospitalIcon
                  }
                  zIndexOffset={isNearest ? 800 : 0}
                >
                  <Popup>
                    <strong>
                      {getHospitalLabel(item)}
                    </strong>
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
                      Recorded hospital coordinates — not live
                      capacity data.
                    </small>
                  </Popup>
                </Marker>
              );
            }
          )}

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

              <FitRouteBounds
                coordinates={route.coordinates}
              />
            </>
          )}
        </MapContainer>
      </div>

      <div className="resqroute-map-disclaimer">
        <strong>Prototype map:</strong> Markers use
        coordinates stored in the database. Routes are
        calculated using OSRM and OpenStreetMap road data.
        Estimated duration is a baseline estimate, not live
        traffic information. This map does not show live GPS
        movement, real-time traffic, emergency dispatch, or
        live hospital availability.
      </div>

      {mappedAmbulances.length === 0 &&
        mappedHospitals.length === 0 && (
          <p className="resqroute-map-empty">
            No valid ambulance or hospital coordinates were
            returned by the API.
          </p>
        )}
    </div>
  );
}
