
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
    <div className="rounded-xl border p-8 text-center text-sm text-gray-500">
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
  if (!value) return "Unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Invalid timestamp";
  }

  return date.toLocaleString();
}

function getFreshness(value: string) {
  const ageSeconds =
    (Date.now() - new Date(value).getTime()) / 1000;

  if (!Number.isFinite(ageSeconds) || ageSeconds < 0) {
    return "Unknown";
  }

  if (ageSeconds <= 60) return "Recent";
  if (ageSeconds <= 300) return "Becoming stale";

  return "Stale";
}

function freshnessClass(value: string) {
  switch (getFreshness(value)) {
    case "Recent":
      return "bg-green-500/10 text-green-600";
    case "Becoming stale":
      return "bg-amber-500/10 text-amber-600";
    case "Stale":
      return "bg-red-500/10 text-red-600";
    default:
      return "bg-gray-500/10 text-gray-500";
  }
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
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);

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

      {/* MAP OVERVIEW */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-950">

        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
          <div>
            <h2 className="text-lg font-semibold">
              Pune monitoring map
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Demonstration ambulance and hospital locations
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${
              trackingEnabled
                ? "bg-green-500/10 text-green-600"
                : "bg-gray-500/10 text-gray-500"
            }`}>
              {trackingEnabled ? "GPS polling enabled" : "GPS polling stopped"}
            </span>

            <span className="rounded-full bg-gray-500/10 px-3 py-1 text-xs text-gray-500">
              {locations.length} GPS records
            </span>
          </div>
        </div>

        <div className="p-3 sm:p-4">
          <PuneMap
            ambulances={ambulances}
            hospitals={hospitals}
          />
        </div>
      </section>

      {/* GPS RECORDS */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-950">

        <div className="flex flex-col gap-2 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
          <div>
            <h2 className="text-lg font-semibold">
              GPS monitoring records
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Latest recorded driver-device locations
            </p>
          </div>

          {lastFetched && (
            <p className="text-xs text-gray-500">
              Last fetched: {formatTimestamp(lastFetched)}
            </p>
          )}
        </div>

        {locations.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-sm text-gray-500">
              No GPS records loaded.
            </p>
            <p className="mt-1 text-xs text-gray-400">
              Open administrator controls to retrieve records.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500 dark:bg-gray-900">
                <tr>
                  <th className="px-4 py-3 font-medium">Vehicle</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Coordinates</th>
                  <th className="px-4 py-3 font-medium">GPS freshness</th>
                  <th className="px-4 py-3 font-medium">Recorded</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {locations.map((location) => (
                  <tr key={location.ambulance_id}>
                    <td className="px-4 py-3 font-semibold">
                      {location.vehicle_code}
                    </td>

                    <td className="px-4 py-3">
                      {location.status}
                    </td>

                    <td className="px-4 py-3 font-mono text-xs">
                      {Number(location.latitude).toFixed(5)},{" "}
                      {Number(location.longitude).toFixed(5)}
                    </td>

                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${freshnessClass(location.recorded_at)}`}>
                        {getFreshness(location.recorded_at)}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-xs text-gray-500">
                      {formatTimestamp(location.recorded_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ADMINISTRATOR CONTROLS */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-950">

        <button
          type="button"
          onClick={() => setAdminPanelOpen(!adminPanelOpen)}
          aria-expanded={adminPanelOpen}
          className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-gray-50 dark:hover:bg-gray-900"
        >
          <div>
            <h2 className="font-semibold">
              Administrator controls
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Protected GPS access and monitoring settings
            </p>
          </div>

          <span className="text-xl text-gray-500">
            {adminPanelOpen ? "−" : "+"}
          </span>
        </button>

        {adminPanelOpen && (
          <div className="space-y-4 border-t border-gray-200 p-4 dark:border-gray-800">

            <div>
              <label
                htmlFor="tracking-admin-password"
                className="mb-2 block text-sm font-medium"
              >
                Administrator password
              </label>

              <input
                id="tracking-admin-password"
                type="password"
                value={adminPassword}
                onChange={(event) => setAdminPassword(event.target.value)}
                placeholder="Enter administrator password"
                autoComplete="current-password"
                className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-gray-700"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void loadLocations()}
                disabled={loading || !adminPassword.trim()}
                className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Loading records..." : "Load GPS records"}
              </button>

              <button
                type="button"
                onClick={stopTracking}
                disabled={!trackingEnabled}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:hover:bg-gray-900"
              >
                Stop auto-refresh
              </button>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-gray-500">
              <span>
                Auto-refresh:{" "}
                <strong>
                  {trackingEnabled ? "Every 5 seconds" : "Stopped"}
                </strong>
              </span>

              <span>
                GPS records: <strong>{locations.length}</strong>
              </span>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-600"
              >
                {error}
              </div>
            )}
          </div>
        )}
      </section>

      {/* PROTOTYPE NOTICE */}
      <div className="rounded-xl bg-gray-100 p-3 text-xs leading-5 text-gray-500 dark:bg-gray-900">
        Research and demonstration prototype only. GPS records represent
        the driver's device location when the browser submits an update.
        Five-second polling retrieves saved records; it does not guarantee
        continuous background GPS tracking. Stored hospital capacity and
        route duration are not live availability or traffic information.
      </div>
    </div>
  );
}
