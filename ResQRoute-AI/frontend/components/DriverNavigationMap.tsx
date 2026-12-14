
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

const createIcon = (color: string, symbol: string) =>
  L.divIcon({
    className: "driver-navigation-marker",
    html: `
      <div style="
        width:36px;
        height:36px;
        border-radius:50%;
        background:${color};
        border:3px solid white;
        box-shadow:0 2px 9px rgba(0,0,0,.3);
        display:flex;
        align-items:center;
        justify-content:center;
        color:white;
        font-size:17px;
        font-weight:bold;
      ">${symbol}</div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });

const driverIcon = createIcon("#2563eb", "A");
const pickupIcon = createIcon("#16a34a", "P");
const hospitalIcon = createIcon("#dc2626", "H");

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
      Math.sin(deltaLng / 2) ** 2;

  return (
    earthRadius *
    2 *
    Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))
  );
}

function MapUpdater({
  driverPosition,
  destination,
}: {
  driverPosition: Coordinate | null;
  destination: Coordinate | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (driverPosition && destination) {
      const bounds = L.latLngBounds(
        [driverPosition.latitude, driverPosition.longitude],
        [destination.latitude, destination.longitude]
      );

      map.fitBounds(bounds, {
        padding: [45, 45],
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
    driverPosition?.latitude,
    driverPosition?.longitude,
    destination?.latitude,
    destination?.longitude,
  ]);

  return null;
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

  const action =
    modifier
      ? modifier.charAt(0).toUpperCase() + modifier.slice(1)
      : type === "turn"
        ? "Turn"
        : "Continue";

  return roadName
    ? `${action} on ${roadName}`
    : action;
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

      // Do not display the old route as if it led to the new destination.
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
            ? "STAGE 1"
            : "STAGE 2"}
        </span>
      </div>

      <div style={styles.mapWrapper}>
        <MapContainer
          center={initialCenter}
          zoom={14}
          scrollWheelZoom
          style={styles.map}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapUpdater
            driverPosition={driverPosition}
            destination={destination}
          />

          {driverPosition && (
            <Marker
              position={[
                driverPosition.latitude,
                driverPosition.longitude,
              ]}
              icon={driverIcon}
            >
              <Popup>
                Your current device GPS position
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
              <Popup>Requester pickup point</Popup>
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
                {hospitalName || "Demo hospital"}
              </Popup>
            </Marker>
          )}

          {route && (
            <Polyline
              positions={route.coordinates}
              pathOptions={{
                color: "#2563eb",
                weight: 6,
                opacity: 0.85,
              }}
            />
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

      {routeLoading && (
        <p style={styles.info}>
          Calculating road route...
        </p>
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
              <strong>
                {formatDistance(route.distance)}
              </strong>
              <span>Road distance</span>
            </div>

            <div style={styles.metric}>
              <strong>
                {formatDuration(route.duration)}
              </strong>
              <span>Baseline travel estimate</span>
            </div>
          </div>

          <div style={styles.directions}>
            <h4 style={styles.directionsTitle}>
              Turn-by-turn directions
            </h4>

            {route.steps.length === 0 ? (
              <p style={styles.info}>
                No individual route instructions were provided.
              </p>
            ) : (
              <ol style={styles.steps}>
                {route.steps.map((step, index) => (
                  <li key={`${index}-${step.instruction}`}>
                    <strong>{step.instruction}</strong>
                    <span>
                      {formatDistance(step.distance)} ·{" "}
                      {formatDuration(step.duration)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </>
      )}

      <p style={styles.disclaimer}>
        Demonstration navigation only. Routes and travel
        estimates use OpenStreetMap data and the public OSRM
        routing service. They do not include live traffic,
        emergency priority or guaranteed arrival times.
        GPS depends on browser permission and connectivity.
        Mobile browsers may suspend background tracking.
      </p>
    </section>
  );
}

export default DriverNavigationMap;

const styles: Record<string, React.CSSProperties> = {
  container: {
    border: "1px solid #dbeafe",
    borderRadius: "12px",
    padding: "16px",
    background: "#ffffff",
    marginTop: "16px",
    minWidth: 0,
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: "12px",
    marginBottom: "14px",
  },
  headerContent: {
    minWidth: 0,
    flex: 1,
  },
  eyebrow: {
    color: "#2563eb",
    fontSize: "10px",
    fontWeight: 800,
    letterSpacing: "1px",
  },
  title: {
    color: "#172033",
    fontSize: "18px",
    margin: "6px 0",
  },
  destination: {
    color: "#64748b",
    fontSize: "12px",
    lineHeight: 1.5,
    overflowWrap: "anywhere",
  },
  stageBadge: {
    background: "#eff6ff",
    color: "#1d4ed8",
    padding: "7px 10px",
    borderRadius: "20px",
    fontSize: "10px",
    fontWeight: 800,
  },
  mapWrapper: {
    height: "360px",
    width: "100%",
    overflow: "hidden",
    borderRadius: "10px",
    border: "1px solid #e2e8f0",
  },
  map: {
    height: "100%",
    width: "100%",
    zIndex: 1,
  },
  legend: {
    display: "flex",
    flexWrap: "wrap",
    gap: "15px",
    marginTop: "12px",
    color: "#475569",
    fontSize: "11px",
  },
  info: {
    color: "#64748b",
    fontSize: "12px",
    lineHeight: 1.5,
  },
  error: {
    background: "#fff7ed",
    color: "#9a3412",
    border: "1px solid #fed7aa",
    borderRadius: "8px",
    padding: "11px",
    fontSize: "12px",
    marginTop: "12px",
  },
  metrics: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "10px",
    marginTop: "15px",
  },
  metric: {
    display: "grid",
    gap: "5px",
    padding: "13px",
    background: "#eff6ff",
    borderRadius: "9px",
    minWidth: 0,
  },
  directions: {
    marginTop: "18px",
    borderTop: "1px solid #e2e8f0",
    paddingTop: "15px",
  },
  directionsTitle: {
    fontSize: "14px",
    margin: "0 0 12px",
    color: "#172033",
  },
  steps: {
    display: "grid",
    gap: "12px",
    paddingLeft: "23px",
    color: "#334155",
    fontSize: "12px",
  },
  disclaimer: {
    marginTop: "16px",
    color: "#94a3b8",
    fontSize: "10px",
    lineHeight: 1.6,
  },
};
