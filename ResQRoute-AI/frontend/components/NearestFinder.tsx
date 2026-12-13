
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Ambulance,
  Building2,
  Crosshair,
  MapPin,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";

import {
  getAmbulances,
  getHospitals,
} from "../lib/api";

const PuneMap = dynamic(
  () => import("./PuneMap"),
  {
    ssr: false,
    loading: () => (
      <div className="resqroute-map-empty">
        Loading pickup selection map…
      </div>
    ),
  }
);

type AmbulanceRecord =
  Awaited<ReturnType<typeof getAmbulances>>[number];

type HospitalRecord =
  Awaited<ReturnType<typeof getHospitals>>[number];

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

function validCoordinates(
  latitude: unknown,
  longitude: unknown
): boolean {
  const lat = Number(latitude);
  const lon = Number(longitude);

  return (
    latitude !== null &&
    latitude !== undefined &&
    longitude !== null &&
    longitude !== undefined &&
    String(latitude).trim() !== "" &&
    String(longitude).trim() !== "" &&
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

  const c =
    2 *
    Math.atan2(
      Math.sqrt(a),
      Math.sqrt(1 - a)
    );

  return earthRadius * c;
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

function formatDistance(distance: number) {
  return distance < 1
    ? `${(distance * 1000).toFixed(0)} m`
    : `${distance.toFixed(2)} km`;
}

export default function NearestFinder() {
  const [ambulances, setAmbulances] =
    useState<AmbulanceRecord[]>([]);

  const [hospitals, setHospitals] =
    useState<HospitalRecord[]>([]);

  const [pickup, setPickup] =
    useState<PickupLocation | null>(null);

  const [latitudeInput, setLatitudeInput] =
    useState("");

  const [longitudeInput, setLongitudeInput] =
    useState("");

  const [locationSource, setLocationSource] =
    useState("");

  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [dataError, setDataError] = useState("");

  const automaticLocationRequested = useRef(false);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setDataError("");

    try {
      const [
        ambulanceRecords,
        hospitalRecords,
      ] = await Promise.all([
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

  function selectPickup(
    location: PickupLocation,
    source: string
  ) {
    setPickup(location);
    setLatitudeInput(location.latitude.toFixed(6));
    setLongitudeInput(location.longitude.toFixed(6));
    setLocationSource(source);
    setError("");
  }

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
    []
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
      setError(
        "Enter valid latitude and longitude values."
      );
      return;
    }

    selectPickup(
      { latitude, longitude },
      "Manually entered coordinates"
    );
  }

  const nearbyAmbulances: NearbyAmbulance[] =
    pickup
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
            (
              item
            ): item is NearbyAmbulance =>
              item !== null
          )
          .sort(
            (a, b) => a.distance - b.distance
          )
      : [];

  const nearbyHospitals: NearbyHospital[] =
    pickup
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
            (
              item
            ): item is NearbyHospital =>
              item !== null
          )
          .sort(
            (a, b) => a.distance - b.distance
          )
      : [];

  return (
    <div style={{ display: "grid", gap: "18px" }}>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Choose pickup location</h2>
            <p>
              Your location is detected automatically when
              this page opens, with your browser's permission.
            </p>
          </div>
          <MapPin size={21} />
        </div>

        <div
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
            {locating
              ? "Getting location…"
              : "Use my location"}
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
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "12px",
            marginBottom: "12px",
          }}
        >
          <label>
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

          <label>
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

      <section className="panel map-panel">
        <div className="panel-heading">
          <div>
            <h2>Select on Pune map</h2>
            <p>
              Your detected location appears on the map.
              You can also click another point.
            </p>
          </div>
          <span className="tag">Interactive selection</span>
        </div>

        <PuneMap
          ambulances={ambulances}
          hospitals={hospitals}
          selectedLocation={pickup}
          onLocationSelect={(location) =>
            selectPickup(location, "Map selection")
          }
        />
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Nearest ambulances</h2>
            <p>
              Ranked by straight-line distance from your
              selected pickup point.
            </p>
          </div>
          <Ambulance size={21} />
        </div>

        {!pickup ? (
          <div className="empty-state">
            <MapPin size={24} />
            <strong>
              {locating
                ? "Finding your location…"
                : "Select a pickup location first"}
            </strong>
            <span>
              Allow GPS access, enter coordinates, or click the map.
            </span>
          </div>
        ) : loading ? (
          <div className="empty-state">
            Loading ambulance records…
          </div>
        ) : nearbyAmbulances.length === 0 ? (
          <div className="empty-state">
            No ambulance records with valid coordinates
            were found.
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
                {nearbyAmbulances.map(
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
                        <strong>
                          {formatDistance(distance)}
                        </strong>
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
            {nearbyAmbulances.length} ambulance records
            with valid coordinates.
          </p>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Nearest hospitals</h2>
            <p>
              Ranked by straight-line distance. Record status
              is shown separately.
            </p>
          </div>
          <Building2 size={21} />
        </div>

        {!pickup ? (
          <div className="empty-state">
            <MapPin size={24} />
            <strong>Select a pickup location first</strong>
            <span>
              Hospital distances will appear after selection.
            </span>
          </div>
        ) : loading ? (
          <div className="empty-state">
            Loading hospital records…
          </div>
        ) : nearbyHospitals.length === 0 ? (
          <div className="empty-state">
            No hospital records with valid coordinates
            were found.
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
                        <strong>
                          {formatDistance(distance)}
                        </strong>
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
            {nearbyHospitals.length} hospital records
            with valid coordinates.
          </p>
        )}
      </section>

      <div
        className="form-warning"
        style={{
          padding: "14px",
          borderRadius: "10px",
          lineHeight: 1.6,
        }}
      >
        <ShieldAlert size={18} />
        <div>
          <strong>Simulation and distance disclaimer</strong>
          <p>
            Distances are straight-line calculations using
            stored demonstration coordinates. They are not
            road distances or travel-time estimates. Ambulance
            coordinates are not live GPS positions. Hospital
            records and recorded capacity do not confirm
            emergency service availability. This feature does
            not dispatch or assign an ambulance and is not
            connected to emergency services.
          </p>
        </div>
      </div>
    </div>
  );
}
