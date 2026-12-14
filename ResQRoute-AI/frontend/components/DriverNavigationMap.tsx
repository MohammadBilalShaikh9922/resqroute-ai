
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Popup,
  useMap,
} from "react-leaflet";
import {
  LocateFixed,
  Navigation,
  MapPin,
  Hospital,
  Clock3,
  Route as RouteIcon,
  RefreshCw,
} from "lucide-react";
import L from "leaflet";

import "leaflet/dist/leaflet.css";

type Coordinate = {
  latitude: number;
  longitude: number;
};

type NavigationStep = {
  instruction: string;
  distance: number;
  duration: number;
};

type Props = {
  driverPosition: Coordinate | null;
  pickup: Coordinate | null;
  hospital: Coordinate | null;
  hospitalName: string | null;
  navigationStage: "pickup" | "hospital";
};

type RouteResult = {
  coordinates: [number, number][];
  distance: number;
  duration: number;
  steps: NavigationStep[];
};

type OSRMStep = {
  distance?: number;
  duration?: number;
  name?: string;
  maneuver?: {
    type?: string;
    modifier?: string;
  };
};

type OSRMResponse = {
  code?: string;
  routes?: {
    distance: number;
    duration: number;
    geometry: {
      coordinates: [number, number][];
    };
    legs?: {
      steps?: OSRMStep[];
    }[];
  }[];
};

const createIcon = (
  color: string,
  symbol: string,
  size: number
) =>
  L.divIcon({
    className: "resqroute-map-marker",
    html: `
      <div style="
        width:${size}px;
        height:${size}px;
        border-radius:50%;
        background:${color};
        border:4px solid #ffffff;
        box-shadow:0 3px 12px rgba(15,23,42,.35);
        display:flex;
        align-items:center;
        justify-content:center;
        color:#ffffff;
        font-size:${size > 40 ? 19 : 16}px;
        font-weight:900;
        box-sizing:border-box;
      ">${symbol}</div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2)],
  });

const driverIcon = createIcon("#2563eb", "A", 46);
const pickupIcon = createIcon("#16a34a", "P", 38);
const hospitalIcon = createIcon("#dc2626", "H", 38);

function distanceBetween(a: Coordinate, b: Coordinate) {
  const earthRadius = 6371000;
  const toRadians = (value: number) => (value * Math.PI) / 180;

  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const deltaLat = toRadians(b.latitude - a.latitude);
  const deltaLng = toRadians(b.longitude - a.longitude);

  const value =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) *
      Math.cos(lat2) *
      Math.sin(deltaLng / 2);

  return (
    earthRadius *
    2 *
    Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))
  );
}

/**
 * Fits the map when the destination changes or GPS first becomes available.
 * It deliberately does not reset the zoom on every GPS update.
 */
function MapUpdater({
  driverPosition,
  destination,
  destinationKey,
}: {
  driverPosition: Coordinate | null;
  destination: Coordinate | null;
  destinationKey: string;
}) {
  const map = useMap();

  useEffect(() => {
    if (driverPosition && destination) {
      const bounds = L.latLngBounds(
        [driverPosition.latitude, driverPosition.longitude],
        [destination.latitude, destination.longitude]
      );

      map.fitBounds(bounds, {
        padding: [65, 65],
        maxZoom: 16,
      });
    } else if (driverPosition) {
      map.setView(
        [driverPosition.latitude, driverPosition.longitude],
        15
      );
    } else if (destination) {
      map.setView(
        [destination.latitude, destination.longitude],
        14
      );
    }
  }, [
    map,
    destinationKey,
    Boolean(driverPosition),
    destination?.latitude,
    destination?.longitude,
  ]);

  return null;
}

/** A manual recenter control for the driver's current GPS position. */
function MapFollowControl({
  driverPosition,
}: {
  driverPosition: Coordinate | null;
}) {
  const map = useMap();

  return (
    <div className="resqroute-follow-control">
      <button
        type="button"
        disabled={!driverPosition}
        onClick={() => {
          if (!driverPosition) return;

          map.flyTo(
            [driverPosition.latitude, driverPosition.longitude],
            16,
            { duration: 0.8 }
          );
        }}
        title="Center map on your current GPS position"
        aria-label="Recenter map on driver"
      >
        <LocateFixed size={17} />
        <span>My location</span>
      </button>

      <style jsx>{`
        .resqroute-follow-control {
          position: absolute;
          z-index: 500;
          top: 12px;
          right: 12px;
        }

        .resqroute-follow-control button {
          display: flex;
          align-items: center;
          gap: 7px;
          border: 1px solid #cbd5e1;
          border-radius: 9px;
          background: #ffffff;
          color: #1e293b;
          padding: 10px 12px;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.18);
        }

        .resqroute-follow-control button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
}

function formatDistance(meters: number) {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }

  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDuration(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));

  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;

  return `${hours} hr ${remaining} min`;
}

function describeManeuver(step: OSRMStep) {
  const type = step.maneuver?.type;
  const modifier = step.maneuver?.modifier;
  const roadName = step.name?.trim();

  if (type === "depart") {
    return "Start driving";
  }

  if (type === "arrive") {
    return "You have reached your destination";
  }

  const action = modifier
    ? modifier.charAt(0).toUpperCase() + modifier.slice(1)
    : type === "turn"
      ? "Turn"
      : "Continue";

  return roadName ? `${action} on ${roadName}` : action;
}

function DriverNavigationMap({
  driverPosition,
  pickup,
  hospital,
  hospitalName,
  navigationStage,
}: Props) {
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState("");

  const lastRoutedPosition = useRef<Coordinate | null>(null);
  const lastDestinationKey = useRef("");
  const requestNumber = useRef(0);

  const destination = useMemo(() => {
    return navigationStage === "hospital" ? hospital : pickup;
  }, [
    navigationStage,
    hospital?.latitude,
    hospital?.longitude,
    pickup?.latitude,
    pickup?.longitude,
  ]);

  const destinationName =
    navigationStage === "hospital"
      ? hospitalName || "Selected demonstration hospital"
      : "Requester pickup point";

  const destinationKey = destination
    ? `${navigationStage}:${destination.latitude}:${destination.longitude}`
    : `${navigationStage}:unavailable`;

  useEffect(() => {
    if (!driverPosition || !destination) {
      requestNumber.current += 1;
      setRoute(null);
      setRouteLoading(false);
      setRouteError(
        !driverPosition
          ? "Start GPS tracking to calculate the road route."
          : "Destination coordinates are unavailable."
      );
      return;
    }

    const destinationChanged =
      lastDestinationKey.current !== destinationKey;

    const movedEnough =
      !lastRoutedPosition.current ||
      distanceBetween(
        lastRoutedPosition.current,
        driverPosition
      ) >= 100;

    if (!destinationChanged && !movedEnough) {
      return;
    }

    lastDestinationKey.current = destinationKey;
    lastRoutedPosition.current = driverPosition;

    const currentRequest = ++requestNumber.current;
    let cancelled = false;

    const loadRoute = async () => {
      setRouteLoading(true);
      setRouteError("");

      // Clear the previous route when the destination changes.
      setRoute(null);

      try {
        const start =
          `${driverPosition.longitude},${driverPosition.latitude}`;

        const end =
          `${destination.longitude},${destination.latitude}`;

        const url =
          "https://router.project-osrm.org/route/v1/driving/" +
          `${start};${end}` +
          "?overview=full&geometries=geojson&steps=true";

        const response = await fetch(url);

        if (!response.ok) {
          throw new Error(
            "The road-routing service is unavailable."
          );
        }

        const data: OSRMResponse = await response.json();

        if (
          data.code !== "Ok" ||
          !Array.isArray(data.routes) ||
          !data.routes[0]
        ) {
          throw new Error(
            "No road route was found for this destination."
          );
        }

        const selectedRoute = data.routes[0];

        const coordinates: [number, number][] =
          selectedRoute.geometry.coordinates.map(
            ([longitude, latitude]) => [
              latitude,
              longitude,
            ]
          );

        const steps: NavigationStep[] = [];

        for (const leg of selectedRoute.legs || []) {
          for (const step of leg.steps || []) {
            steps.push({
              instruction: describeManeuver(step),
              distance: step.distance || 0,
              duration: step.duration || 0,
            });
          }
        }

        if (
          !cancelled &&
          currentRequest === requestNumber.current
        ) {
          setRoute({
            coordinates,
            distance: selectedRoute.distance,
            duration: selectedRoute.duration,
            steps,
          });
        }
      } catch (error) {
        if (
          !cancelled &&
          currentRequest === requestNumber.current
        ) {
          setRoute(null);
          setRouteError(
            error instanceof Error
              ? error.message
              : "Could not calculate the road route."
          );
        }
      } finally {
        if (
          !cancelled &&
          currentRequest === requestNumber.current
        ) {
          setRouteLoading(false);
        }
      }
    };

    void loadRoute();

    return () => {
      cancelled = true;
    };
  }, [
    driverPosition?.latitude,
    driverPosition?.longitude,
    destinationKey,
  ]);

  const initialCenter: [number, number] = driverPosition
    ? [driverPosition.latitude, driverPosition.longitude]
    : pickup
      ? [pickup.latitude, pickup.longitude]
      : [18.5204, 73.8567];

  return (
    <section style={styles.container}>
      <div style={styles.header}>
        <div style={styles.headerContent}>
          <div style={styles.eyebrow}>
            <Navigation size={14} />
            DRIVER NAVIGATION
          </div>

          <h3 style={styles.title}>
            {navigationStage === "pickup"
              ? "Navigate to requester"
              : "Navigate to hospital"}
          </h3>

          <p style={styles.destination}>
            Destination: {destinationName}
          </p>
        </div>

        <span style={styles.stageBadge}>
          {navigationStage === "pickup"
            ? "STAGE 1 · PICKUP"
            : "STAGE 2 · HOSPITAL"}
        </span>
      </div>

      <div style={styles.mapWrapper}>
        <MapContainer
          center={initialCenter}
          zoom={14}
          scrollWheelZoom
          zoomControl
          style={styles.map}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapUpdater
            driverPosition={driverPosition}
            destination={destination}
            destinationKey={destinationKey}
          />

          <MapFollowControl driverPosition={driverPosition} />

          {driverPosition && (
            <Marker
              position={[
                driverPosition.latitude,
                driverPosition.longitude,
              ]}
              icon={driverIcon}
              zIndexOffset={1000}
            >
              <Popup>
                <strong>Ambulance / Driver</strong>
                <br />
                Current device GPS position
              </Popup>
            </Marker>
          )}

          {pickup && (
            <Marker
              position={[
                pickup.latitude,
                pickup.longitude,
              ]}
              icon={pickupIcon}
            >
              <Popup>
                <strong>Pickup location</strong>
                <br />
                Demonstration requester point
              </Popup>
            </Marker>
          )}

          {hospital && (
            <Marker
              position={[
                hospital.latitude,
                hospital.longitude,
              ]}
              icon={hospitalIcon}
            >
              <Popup>
                <strong>{hospitalName || "Demo hospital"}</strong>
                <br />
                Demonstration destination
              </Popup>
            </Marker>
          )}

          {route && (
            <>
              <Polyline
                positions={route.coordinates}
                pathOptions={{
                  color: "#ffffff",
                  weight: 10,
                  opacity: 0.9,
                  lineCap: "round",
                  lineJoin: "round",
                }}
              />

              <Polyline
                positions={route.coordinates}
                pathOptions={{
                  color: "#2563eb",
                  weight: 6,
                  opacity: 1,
                  lineCap: "round",
                  lineJoin: "round",
                }}
              />
            </>
          )}
        </MapContainer>
      </div>

      <div style={styles.legend}>
        <span>
          <i style={{ background: "#2563eb" }} />
          Driver GPS
        </span>

        <span>
          <i style={{ background: "#16a34a" }} />
          Pickup
        </span>

        <span>
          <i style={{ background: "#dc2626" }} />
          Hospital
        </span>
      </div>

      {!driverPosition && (
        <div style={styles.gpsNotice}>
          <LocateFixed size={17} />
          Start GPS tracking to display your current position
          and calculate the road route.
        </div>
      )}

      {routeLoading && (
        <div style={styles.loading}>
          <RefreshCw size={16} className="driver-spin" />
          Calculating road route...
        </div>
      )}

      {routeError && (
        <div role="alert" style={styles.error}>
          {routeError}
        </div>
      )}

      {route && (
        <>
          <div style={styles.metrics}>
            <div style={styles.metric}>
              <div style={styles.metricHeading}>
                <RouteIcon size={17} />
                ROAD DISTANCE
              </div>
              <strong style={styles.metricValue}>
                {formatDistance(route.distance)}
              </strong>
              <span style={styles.metricDescription}>
                Calculated road route
              </span>
            </div>

            <div style={styles.metric}>
              <div style={styles.metricHeading}>
                <Clock3 size={17} />
                BASELINE ETA
              </div>
              <strong style={styles.metricValue}>
                {formatDuration(route.duration)}
              </strong>
              <span style={styles.metricDescription}>
                Routing-service estimate
              </span>
            </div>
          </div>

          <div style={styles.directions}>
            <div style={styles.directionsHeader}>
              <div>
                <h4 style={styles.directionsTitle}>
                  Turn-by-turn directions
                </h4>
                <p style={styles.directionsDescription}>
                  Route instructions from the OSRM routing service
                </p>
              </div>

              <span style={styles.stepCount}>
                {route.steps.length} steps
              </span>
            </div>

            {route.steps.length === 0 ? (
              <p style={styles.info}>
                No individual route instructions were provided.
              </p>
            ) : (
              <ol style={styles.steps}>
                {route.steps.map((step, index) => (
                  <li key={`${index}-${step.instruction}`}>
                    <div style={styles.stepNumber}>
                      {index + 1}
                    </div>

                    <div style={styles.stepContent}>
                      <strong>{step.instruction}</strong>
                      <span>
                        {formatDistance(step.distance)} ·{" "}
                        {formatDuration(step.duration)}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </>
      )}

      <p style={styles.disclaimer}>
        Demonstration navigation only. Routes and travel estimates
        use OpenStreetMap data and the public OSRM routing service.
        They do not include live traffic, emergency priority or
        guaranteed arrival times. GPS depends on browser permission
        and connectivity. Mobile browsers may suspend background
        tracking.
      </p>
    </section>
  );
}

export default DriverNavigationMap;

const styles: Record<string, React.CSSProperties> = {
  container: {
    border: "1px solid #dbeafe",
    borderRadius: "14px",
    padding: "18px",
    background: "#ffffff",
    marginTop: "16px",
    minWidth: 0,
    boxShadow: "0 3px 12px rgba(15, 23, 42, 0.04)",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: "12px",
    marginBottom: "16px",
  },
  headerContent: {
    minWidth: 0,
    flex: 1,
  },
  eyebrow: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
    color: "#2563eb",
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "1px",
  },
  title: {
    color: "#172033",
    fontSize: "20px",
    fontWeight: 800,
    margin: "7px 0",
    overflowWrap: "anywhere",
  },
  destination: {
    color: "#64748b",
    fontSize: "12px",
    lineHeight: 1.6,
    overflowWrap: "anywhere",
    margin: 0,
  },
  stageBadge: {
    background: "#eff6ff",
    color: "#1d4ed8",
    padding: "8px 11px",
    borderRadius: "20px",
    fontSize: "10px",
    fontWeight: 900,
  },
  mapWrapper: {
    position: "relative",
    height: "500px",
    width: "100%",
    overflow: "hidden",
    borderRadius: "12px",
    border: "1px solid #cbd5e1",
    background: "#e2e8f0",
    isolation: "isolate",
  },
  map: {
    height: "100%",
    width: "100%",
    zIndex: 1,
  },
  legend: {
    display: "flex",
    flexWrap: "wrap",
    gap: "18px",
    marginTop: "13px",
    color: "#475569",
    fontSize: "11px",
    fontWeight: 700,
  },
  gpsNotice: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    padding: "12px",
    marginTop: "13px",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    borderRadius: "9px",
    color: "#1e40af",
    fontSize: "12px",
    lineHeight: 1.5,
  },
  loading: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    marginTop: "13px",
    color: "#2563eb",
    fontSize: "12px",
    fontWeight: 700,
  },
  error: {
    background: "#fff7ed",
    color: "#9a3412",
    border: "1px solid #fed7aa",
    borderRadius: "8px",
    padding: "12px",
    fontSize: "12px",
    lineHeight: 1.5,
    marginTop: "13px",
  },
  metrics: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "12px",
    marginTop: "16px",
  },
  metric: {
    display: "grid",
    gap: "7px",
    padding: "16px",
    background: "#eff6ff",
    border: "1px solid #dbeafe",
    borderRadius: "11px",
    minWidth: 0,
  },
  metricHeading: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
    color: "#1d4ed8",
    fontSize: "10px",
    fontWeight: 900,
    letterSpacing: "0.5px",
  },
  metricValue: {
    color: "#172033",
    fontSize: "27px",
    fontWeight: 900,
    overflowWrap: "anywhere",
  },
  metricDescription: {
    color: "#64748b",
    fontSize: "11px",
  },
  directions: {
    marginTop: "19px",
    border: "1px solid #e2e8f0",
    borderRadius: "11px",
    padding: "15px",
    background: "#ffffff",
  },
  directionsHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "10px",
    marginBottom: "14px",
  },
  directionsTitle: {
    fontSize: "15px",
    margin: 0,
    color: "#172033",
    fontWeight: 800,
  },
  directionsDescription: {
    color: "#64748b",
    fontSize: "11px",
    margin: "5px 0 0",
    lineHeight: 1.5,
  },
  stepCount: {
    color: "#1d4ed8",
    background: "#eff6ff",
    borderRadius: "20px",
    padding: "6px 10px",
    fontSize: "10px",
    fontWeight: 800,
  },
  steps: {
    display: "grid",
    gap: "0",
    padding: 0,
    margin: 0,
    listStyle: "none",
  },
  stepNumber: {
    display: "grid",
    placeItems: "center",
    width: "25px",
    height: "25px",
    borderRadius: "50%",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: "11px",
    fontWeight: 900,
    flexShrink: 0,
  },
  stepContent: {
    display: "grid",
    gap: "5px",
    minWidth: 0,
    paddingBottom: "15px",
  },
  info: {
    color: "#64748b",
    fontSize: "12px",
    lineHeight: 1.5,
  },
  disclaimer: {
    marginTop: "17px",
    color: "#94a3b8",
    fontSize: "10px",
    lineHeight: 1.7,
  },
};
