
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polyline,
  Popup,
  useMap,
} from "react-leaflet";
import {
  LocateFixed,
  Navigation,
  Clock3,
  Route as RouteIcon,
  RefreshCw,
  Volume2,
  VolumeX,
  Play,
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
  location: Coordinate | null;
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
    location?: [number, number];
  };
};

type OSRMResponse = {
  code?: string;
  waypoints?: {
    distance?: number;
    location?: [number, number];
    name?: string;
  }[];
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
 * Updates the map when the driver or destination becomes available.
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
    driverPosition?.latitude,
    driverPosition?.longitude,
    destination?.latitude,
    destination?.longitude,
  ]);

  return null;
}

/**
 * Manual control for centering the map on the driver's GPS position.
 */
/**
 * Recalculate Leaflet dimensions after the dashboard panel is laid out
 * or resized. This prevents a blank map when mounted in a changing panel.
 */
function MapSizeInvalidator() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    let frame = 0;

    const invalidate = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        map.invalidateSize({ pan: false, animate: false });
      });
    };

    invalidate();

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(invalidate)
        : null;

    if (observer) observer.observe(container);
    window.addEventListener("resize", invalidate);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", invalidate);
    };
  }, [map]);

  return null;
}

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

  if (type === "roundabout" || type === "rotary") {
    return modifier
      ? `At the roundabout, take the ${modifier} exit`
      : "Continue through the roundabout";
  }

  if (type === "merge") {
    return roadName
      ? `Merge onto ${roadName}`
      : "Merge onto the road";
  }

  if (type === "on ramp") {
    return roadName
      ? `Take the ramp onto ${roadName}`
      : "Take the ramp";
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
  const [routeWarning, setRouteWarning] = useState("");

  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [lastSpokenInstruction, setLastSpokenInstruction] = useState(
    "Voice navigation is turned off."
  );

  const voiceEnabledRef = useRef(false);
  const activeStepIndexRef = useRef(0);
  const lastRoutedPosition = useRef<Coordinate | null>(null);
  const lastDestinationKey = useRef("");
  const requestNumber = useRef(0);
  const lastRouteRequestAt = useRef(0);
  const arrivedDestinationRef = useRef("");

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

  /**
   * Uses the phone's built-in speech synthesis.
   * Voice is enabled only after the driver presses Enable Voice.
   */
  const speak = useCallback((message: string) => {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      !voiceEnabledRef.current
    ) {
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = "en-IN";
    utterance.rate = 0.92;
    utterance.pitch = 1;
    utterance.volume = 1;

    window.speechSynthesis.speak(utterance);
    setLastSpokenInstruction(message);
  }, []);

  const enableVoice = useCallback(() => {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window)
    ) {
      setRouteError(
        "Voice navigation is not supported by this browser."
      );
      return;
    }

    voiceEnabledRef.current = true;
    setVoiceEnabled(true);

    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();

    const nextStep = route?.steps[activeStepIndexRef.current];

    speak(
      nextStep?.instruction ||
        "Voice navigation is enabled. Follow the route on the map."
    );
  }, [route, speak]);

  const disableVoice = useCallback(() => {
    voiceEnabledRef.current = false;
    setVoiceEnabled(false);

    if (
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      window.speechSynthesis.cancel();
    }

    setLastSpokenInstruction("Voice navigation is muted.");
  }, []);

  const replayInstruction = useCallback(() => {
    const currentStep = route?.steps[activeStepIndexRef.current];

    if (currentStep) {
      speak(currentStep.instruction);
      return;
    }

    if (lastSpokenInstruction) {
      speak(lastSpokenInstruction);
    }
  }, [route, speak, lastSpokenInstruction]);

  /**
   * Clear route data when the driver changes destination or loses GPS.
   */
  useEffect(() => {
    if (!driverPosition || !destination) {
      requestNumber.current += 1;
      setRoute(null);
      setRouteWarning("");
      setRouteLoading(false);
      setActiveStepIndex(0);
      activeStepIndexRef.current = 0;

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

    const distanceFromRoute = route?.coordinates.length
      ? route.coordinates.reduce((nearest, [latitude, longitude]) => {
          return Math.min(
            nearest,
            distanceBetween(driverPosition, { latitude, longitude })
          );
        }, Number.POSITIVE_INFINITY)
      : 0;
    const offRoute = Boolean(
      route &&
      route.coordinates.length > 0 &&
      distanceFromRoute > 100
    );
    const rerouteCooldownPassed =
      Date.now() - lastRouteRequestAt.current >= 15000;

    if (
      !destinationChanged &&
      !movedEnough &&
      !(offRoute && rerouteCooldownPassed)
    ) {
      return;
    }

    lastDestinationKey.current = destinationKey;
    lastRoutedPosition.current = driverPosition;
    lastRouteRequestAt.current = Date.now();

    if (destinationChanged) {
      setRoute(null);
      setActiveStepIndex(0);
      activeStepIndexRef.current = 0;
      arrivedDestinationRef.current = "";
    }

    const currentRequest = ++requestNumber.current;
    let cancelled = false;

    const loadRoute = async () => {
      setRouteLoading(true);
      setRouteError("");

      try {
        const start =
          `${driverPosition.longitude},${driverPosition.latitude}`;

        const end =
          `${destination.longitude},${destination.latitude}`;

        const url =
          "https://router.project-osrm.org/route/v1/driving/" +
          `${start};${end}` +
          "?overview=full&geometries=geojson&steps=true&alternatives=3&continue_straight=default";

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

        // Prefer the fastest road option returned by OSRM.
        // Alternatives still depend on OpenStreetMap road coverage.
        const selectedRoute = [...data.routes].sort(
          (first, second) => first.duration - second.duration
        )[0];

        const snapDistances = (data.waypoints || [])
          .map((waypoint) => waypoint.distance || 0);
        const maximumSnapDistance = snapDistances.length
          ? Math.max(...snapDistances)
          : 0;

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
            const instruction = describeManeuver(step);

            steps.push({
              instruction,
              distance: step.distance || 0,
              duration: step.duration || 0,
              location: step.maneuver?.location
                ? {
                    latitude: step.maneuver.location[1],
                    longitude: step.maneuver.location[0],
                  }
                : null,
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
          setRouteWarning(
            maximumSnapDistance > 100
              ? `Routing service placed a route endpoint about ${Math.round(maximumSnapDistance)} m from the supplied GPS point. Check the map and destination pin before following directions.`
              : ""
          );

          if (destinationChanged) {
            setActiveStepIndex(0);
            activeStepIndexRef.current = 0;
          } else {
            setActiveStepIndex((previous) => {
              const next = Math.min(
                previous,
                Math.max(steps.length - 1, 0)
              );

              activeStepIndexRef.current = next;
              return next;
            });
          }

          if (voiceEnabledRef.current) {
            speak("Route updated.");
          }
        }
      } catch (error) {
        if (
          !cancelled &&
          currentRequest === requestNumber.current
        ) {
          setRoute(null);
          setRouteWarning("");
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
    destination?.latitude,
    destination?.longitude,
    route?.coordinates,
    speak,
  ]);

  /**
   * Automatically announces the next maneuver when the driver
   * approaches its location.
   */
  useEffect(() => {
    if (
      !driverPosition ||
      !route ||
      route.steps.length === 0
    ) {
      return;
    }

    const currentIndex = activeStepIndexRef.current;
    const nextStep = route.steps[currentIndex];

    if (!nextStep?.location) {
      return;
    }

    const distanceToManeuver = distanceBetween(
      driverPosition,
      nextStep.location
    );

    // Written guidance advances with GPS even when voice is muted.
    if (distanceToManeuver <= 45) {
      if (voiceEnabled) {
        speak(nextStep.instruction);
      }

      const nextIndex = currentIndex + 1;
      activeStepIndexRef.current = nextIndex;
      setActiveStepIndex(nextIndex);
    }
  }, [
    voiceEnabled,
    driverPosition?.latitude,
    driverPosition?.longitude,
    route,
    activeStepIndex,
    speak,
  ]);

  /**
   * Stop speech when the component is removed.
   */
  useEffect(() => {
    return () => {
      voiceEnabledRef.current = false;

      if (
        typeof window !== "undefined" &&
        "speechSynthesis" in window
      ) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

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
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapSizeInvalidator />

          <MapUpdater
            driverPosition={driverPosition}
            destination={destination}
            destinationKey={destinationKey}
          />

          <MapFollowControl driverPosition={driverPosition} />

          {/* Driver GPS marker */}
          {driverPosition && (
            <CircleMarker
              center={[
                driverPosition.latitude,
                driverPosition.longitude,
              ]}
              radius={13}
              pathOptions={{
                color: "#ffffff",
                weight: 4,
                fillColor: "#2563eb",
                fillOpacity: 1,
              }}
              bubblingMouseEvents={false}
            >
              <Popup className="driver-navigation-popup" maxWidth={280} minWidth={190}>
                <strong>Ambulance / Driver</strong>
                <br />
                Current device GPS position
              </Popup>
            </CircleMarker>
          )}

          {/* Pickup marker */}
          {pickup && (
            <CircleMarker
              center={[
                pickup.latitude,
                pickup.longitude,
              ]}
              radius={11}
              pathOptions={{
                color: "#ffffff",
                weight: 4,
                fillColor: "#16a34a",
                fillOpacity: 1,
              }}
              bubblingMouseEvents={false}
            >
              <Popup className="driver-navigation-popup" maxWidth={280} minWidth={190}>
                <strong>Pickup location</strong>
                <br />
                Demonstration requester point
              </Popup>
            </CircleMarker>
          )}

          {/* Hospital marker */}
          {hospital && (
            <CircleMarker
              center={[
                hospital.latitude,
                hospital.longitude,
              ]}
              radius={11}
              pathOptions={{
                color: "#ffffff",
                weight: 4,
                fillColor: "#dc2626",
                fillOpacity: 1,
              }}
              bubblingMouseEvents={false}
            >
              <Popup className="driver-navigation-popup" maxWidth={280} minWidth={190}>
                <strong>
                  {hospitalName || "Demo hospital"}
                </strong>
                <br />
                Demonstration destination
              </Popup>
            </CircleMarker>
          )}

          {/* Road route */}
          {route && (
            <>
              <Polyline
                positions={route.coordinates}
                pane="overlayPane"
                interactive={false}
                smoothFactor={1}
                pathOptions={{
                  color: "#ffffff",
                  weight: 11,
                  opacity: 1,
                  lineCap: "round",
                  lineJoin: "round",
                }}
              />

              <Polyline
                positions={route.coordinates}
                pane="overlayPane"
                interactive={false}
                smoothFactor={1}
                pathOptions={{
                  color: "#1d4ed8",
                  weight: 7,
                  opacity: 1,
                  lineCap: "round",
                  lineJoin: "round",
                }}
              />
            </>
          )}
        </MapContainer>
      </div>

      {/* Map legend */}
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

      {/* Voice navigation controls */}
      <div style={styles.voicePanel}>
        <div style={styles.voiceHeader}>
          <div style={styles.voiceTitle}>
            <Volume2 size={19} />
            <div>
              <strong>Voice navigation</strong>
              <span>
                {voiceEnabled
                  ? "Automatic announcements enabled"
                  : "Tap below to enable spoken directions"}
              </span>
            </div>
          </div>

          <span
            style={{
              ...styles.voiceStatus,
              ...(voiceEnabled
                ? styles.voiceStatusActive
                : styles.voiceStatusMuted),
            }}
          >
            {voiceEnabled ? "VOICE ON" : "VOICE OFF"}
          </span>
        </div>

        <div style={styles.voiceButtons}>
          {!voiceEnabled ? (
            <button
              type="button"
              onClick={enableVoice}
              style={styles.enableVoiceButton}
            >
              <Volume2 size={17} />
              Enable Voice
            </button>
          ) : (
            <button
              type="button"
              onClick={disableVoice}
              style={styles.muteButton}
            >
              <VolumeX size={17} />
              Mute Voice
            </button>
          )}

          <button
            type="button"
            onClick={replayInstruction}
            disabled={!route || route.steps.length === 0}
            style={styles.replayButton}
          >
            <Play size={16} />
            Replay
          </button>
        </div>

        <p style={styles.lastInstruction}>
          <span>Last announcement:</span>
          {lastSpokenInstruction}
        </p>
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

      {routeWarning && (
        <div role="status" style={styles.warning}>
          {routeWarning}
        </div>
      )}

      {route && route.steps.length > 0 && (
        <div style={styles.guidancePanel}>
          <div style={styles.guidanceHeading}>
            <div>
              <span style={styles.guidanceEyebrow}>FOLLOW THIS ROUTE</span>
              <strong>Turn-by-turn directions</strong>
            </div>
            <span style={styles.stepCount}>
              {Math.min(activeStepIndex + 1, route.steps.length)} / {route.steps.length}
            </span>
          </div>

          <div style={styles.currentStep}>
            <span style={styles.currentStepLabel}>NEXT INSTRUCTION</span>
            <strong>
              {route.steps[activeStepIndex]?.instruction ||
                "Continue along the highlighted route"}
            </strong>
            <span>
              {route.steps[activeStepIndex]
                ? formatDistance(route.steps[activeStepIndex].distance)
                : ""}
            </span>
          </div>

          <ol style={styles.stepList}>
            {route.steps.map((step, index) => (
              <li
                key={`${index}-${step.instruction}`}
                style={{
                  ...styles.stepItem,
                  ...(index === activeStepIndex
                    ? styles.activeStepItem
                    : {}),
                }}
              >
                <span style={styles.stepNumber}>{index + 1}</span>
                <span style={styles.stepText}>
                  <strong>{step.instruction}</strong>
                  <small>{formatDistance(step.distance)}</small>
                </span>
                {index === activeStepIndex && (
                  <span style={styles.nowLabel}>NOW</span>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {route && (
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
      )}

      <style jsx global>{`
        .driver-navigation-popup .leaflet-popup-content-wrapper {
          min-width: 190px !important;
          max-width: 280px !important;
          border-radius: 12px !important;
        }
        .driver-navigation-popup .leaflet-popup-content {
          width: auto !important;
          min-width: 160px !important;
          max-width: 250px !important;
          margin: 12px 15px !important;
          color: #172033 !important;
          font-size: 13px !important;
          line-height: 1.55 !important;
          white-space: normal !important;
          overflow-wrap: break-word !important;
          word-break: normal !important;
        }
        .driver-navigation-popup .leaflet-popup-content strong {
          display: inline !important;
          white-space: normal !important;
          word-break: normal !important;
        }
      `}</style>

      <p style={styles.disclaimer}>
        Demonstration navigation only. Routes and travel estimates
        use OpenStreetMap data and the public OSRM routing service.
        They do not include live traffic, emergency priority or
        guaranteed arrival times. Voice announcements depend on
        browser speech support, GPS updates and connectivity.
        Keep the phone safely mounted and do not operate it while
        driving.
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
  voicePanel: {
    marginTop: "16px",
    padding: "15px",
    border: "1px solid #dbeafe",
    borderRadius: "12px",
    background: "#f8fbff",
    minWidth: 0,
  },
  voiceHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
  },
  voiceTitle: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    color: "#1d4ed8",
    minWidth: 0,
  },
  voiceStatus: {
    padding: "6px 10px",
    borderRadius: "20px",
    fontSize: "10px",
    fontWeight: 900,
    letterSpacing: "0.5px",
  },
  voiceStatusActive: {
    color: "#166534",
    background: "#dcfce7",
  },
  voiceStatusMuted: {
    color: "#64748b",
    background: "#e2e8f0",
  },
  voiceButtons: {
    display: "flex",
    flexWrap: "wrap",
    gap: "9px",
    marginTop: "14px",
  },
  enableVoiceButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "11px 15px",
    border: "none",
    borderRadius: "9px",
    background: "#2563eb",
    color: "#ffffff",
    fontSize: "12px",
    fontWeight: 800,
    cursor: "pointer",
  },
  muteButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "11px 15px",
    border: "1px solid #fecaca",
    borderRadius: "9px",
    background: "#fff1f2",
    color: "#b91c1c",
    fontSize: "12px",
    fontWeight: 800,
    cursor: "pointer",
  },
  replayButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "11px 15px",
    border: "1px solid #cbd5e1",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#334155",
    fontSize: "12px",
    fontWeight: 800,
    cursor: "pointer",
  },
  lastInstruction: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px",
    margin: "13px 0 0",
    color: "#334155",
    fontSize: "11px",
    lineHeight: 1.6,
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
  warning: {
    marginTop: "12px",
    padding: "12px 14px",
    border: "1px solid #f1d49a",
    borderRadius: "9px",
    color: "#7c4a03",
    background: "#fff8e8",
    fontSize: "12px",
    lineHeight: 1.55,
  },
  guidancePanel: {
    marginTop: "16px",
    padding: "15px",
    border: "1px solid #cbd5e1",
    borderRadius: "12px",
    background: "#f8fafc",
  },
  guidanceHeading: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    color: "#172033",
    fontSize: "14px",
  },
  guidanceEyebrow: {
    display: "block",
    marginBottom: "5px",
    color: "#2563eb",
    fontSize: "9px",
    fontWeight: 900,
    letterSpacing: "1px",
  },
  stepCount: {
    flex: "0 0 auto",
    padding: "6px 9px",
    borderRadius: "20px",
    color: "#1d4ed8",
    background: "#dbeafe",
    fontSize: "10px",
    fontWeight: 900,
  },
  currentStep: {
    display: "grid",
    gap: "7px",
    marginTop: "13px",
    padding: "14px",
    border: "1px solid #93c5fd",
    borderRadius: "10px",
    color: "#172033",
    background: "#eff6ff",
  },
  currentStepLabel: {
    color: "#1d4ed8",
    fontSize: "9px",
    fontWeight: 900,
    letterSpacing: "0.8px",
  },
  stepList: {
    display: "grid",
    gap: "7px",
    maxHeight: "270px",
    overflowY: "auto",
    margin: "13px 0 0",
    padding: 0,
    listStyle: "none",
  },
  stepItem: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "10px",
    border: "1px solid #e2e8f0",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#334155",
  },
  activeStepItem: {
    borderColor: "#60a5fa",
    background: "#eff6ff",
  },
  stepNumber: {
    display: "grid",
    placeItems: "center",
    flex: "0 0 25px",
    width: "25px",
    height: "25px",
    borderRadius: "50%",
    color: "#1d4ed8",
    background: "#dbeafe",
    fontSize: "10px",
    fontWeight: 900,
  },
  stepText: {
    display: "grid",
    flex: 1,
    gap: "4px",
    minWidth: 0,
    fontSize: "12px",
    lineHeight: 1.45,
  },
  nowLabel: {
    flex: "0 0 auto",
    color: "#166534",
    fontSize: "9px",
    fontWeight: 900,
  },
  disclaimer: {
    marginTop: "17px",
    color: "#94a3b8",
    fontSize: "10px",
    lineHeight: 1.7,
  },
};
