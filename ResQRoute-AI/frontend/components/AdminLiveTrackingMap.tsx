
"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  getAdminGPSLocations,
  type AdminGPSLocation,
} from "../lib/api";

const PuneMap = dynamic(() => import("./PuneMap"), {
  ssr: false,
  loading: () => (
    <div className="rounded-xl border p-6 text-center">
      Loading Pune map...
    </div>
  ),
});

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
};

type Props = {
  ambulances: MapRecord[];
  hospitals: MapRecord[];
};

function formatTimestamp(value: string | null) {
  if (!value) return "Timestamp unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Invalid timestamp";
  }

  return date.toLocaleString();
}

function getFreshness(value: string) {
  const ageSeconds = (Date.now() - new Date(value).getTime()) / 1000;

  if (!Number.isFinite(ageSeconds) || ageSeconds < 0) {
    return "Timestamp unavailable";
  }

  if (ageSeconds <= 60) return "Recent GPS update";
  if (ageSeconds <= 300) return "GPS update is becoming stale";

  return "Stale GPS update";
}

export default function AdminLiveTrackingMap({
  ambulances,
  hospitals,
}: Props) {
  const [adminPassword, setAdminPassword] = useState("");
  const [locations, setLocations] = useState<AdminGPSLocation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [trackingEnabled, setTrackingEnabled] = useState(false);
  const [lastFetched, setLastFetched] = useState<string | null>(null);

  const loadLocations = useCallback(async () => {
    if (!adminPassword.trim()) {
      setError("Enter the administrator password first.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const result = await getAdminGPSLocations(adminPassword);

      setLocations(result);
      setLastFetched(new Date().toISOString());
      setTrackingEnabled(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load GPS locations."
      );
    } finally {
      setLoading(false);
    }
  }, [adminPassword]);

  useEffect(() => {
    if (!trackingEnabled || !adminPassword.trim()) return;

    const interval = window.setInterval(() => {
      void loadLocations();
    }, 5000);

    return () => window.clearInterval(interval);
  }, [trackingEnabled, adminPassword, loadLocations]);

  function stopTracking() {
    setTrackingEnabled(false);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border p-4 space-y-4">
        <div>
          <h2 className="text-lg font-semibold">
            Administrator GPS access
          </h2>
          <p className="text-sm opacity-75">
            Enter your administrator password to retrieve protected
            ambulance GPS records.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="password"
            value={adminPassword}
            onChange={(event) => setAdminPassword(event.target.value)}
            placeholder="Administrator password"
            autoComplete="current-password"
            className="min-w-0 flex-1 rounded-lg border bg-transparent px-3 py-2"
          />

          <button
            type="button"
            onClick={() => void loadLocations()}
            disabled={loading || !adminPassword.trim()}
            className="rounded-lg border px-4 py-2 font-medium disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Loading..." : "Load GPS locations"}
          </button>

          <button
            type="button"
            onClick={stopTracking}
            disabled={!trackingEnabled}
            className="rounded-lg border px-4 py-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Stop refresh
          </button>
        </div>

        {error && (
          <p className="text-sm text-red-500" role="alert">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-4 text-sm">
          <span>
            GPS records: <strong>{locations.length}</strong>
          </span>

          <span>
            Auto-refresh:{" "}
            <strong>{trackingEnabled ? "Enabled (5 seconds)" : "Stopped"}</strong>
          </span>

          {lastFetched && (
            <span>
              Last fetched: <strong>{formatTimestamp(lastFetched)}</strong>
            </span>
          )}
        </div>
      </section>

      <PuneMap
        ambulances={ambulances}
        hospitals={hospitals}
      />

      <section className="rounded-xl border p-4 space-y-4">
        <h2 className="text-lg font-semibold">
          Latest ambulance GPS records
        </h2>

        {locations.length === 0 ? (
          <p className="text-sm opacity-75">
            No GPS records loaded yet. Enter the administrator password
            and select Load GPS locations.
          </p>
        ) : (
          <div className="space-y-3">
            {locations.map((location) => (
              <div
                key={location.ambulance_id}
                className="rounded-lg border p-3 space-y-1"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <strong>{location.vehicle_code}</strong>
                  <span className="text-sm">
                    {getFreshness(location.recorded_at)}
                  </span>
                </div>

                <p className="text-sm">
                  Coordinates: {location.latitude}, {location.longitude}
                </p>

                <p className="text-sm opacity-75">
                  Recorded: {formatTimestamp(location.recorded_at)}
                </p>

                <p className="text-sm opacity-75">
                  Vehicle status: {location.status}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="text-xs opacity-70">
        Research prototype only. GPS records represent the driver's
        device location when the browser submits an update. Refreshing
        records does not guarantee continuous background tracking.
      </p>
    </div>
  );
}
