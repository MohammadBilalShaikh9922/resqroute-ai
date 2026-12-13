
"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  Clock3,
  Radio,
  MapPinned,
  ShieldCheck,
  RefreshCw,
  LockKeyhole,
  ChevronDown,
  ChevronUp,
  MapPin,
} from "lucide-react";

import {
  getAdminGPSLocations,
  type AdminGPSLocation,
} from "../lib/api";

const PuneMap = dynamic(() => import("./PuneMap"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[420px] items-center justify-center rounded-2xl border border-gray-200 bg-gray-50 text-sm text-gray-500 dark:border-gray-800 dark:bg-gray-900">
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

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "medium",
  });
}

function getFreshness(value: string) {
  const timestamp = new Date(value).getTime();

  if (!Number.isFinite(timestamp)) return "Unknown";

  const ageSeconds = (Date.now() - timestamp) / 1000;

  if (ageSeconds < 0) return "Unknown";
  if (ageSeconds <= 60) return "Recent";
  if (ageSeconds <= 300) return "Becoming stale";

  return "Stale";
}

function freshnessClass(value: string) {
  switch (getFreshness(value)) {
    case "Recent":
      return "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950/40 dark:text-green-400";
    case "Becoming stale":
      return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400";
    case "Stale":
      return "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400";
    default:
      return "border-gray-200 bg-gray-50 text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400";
  }
}

function SummaryCard({
  title,
  value,
  description,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string | number;
  description: string;
  icon: React.ElementType;
  tone: string;
}) {
  return (
    <article className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-950 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
            {title}
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
            {value}
          </p>
          <p className="mt-1 text-xs leading-5 text-gray-500 dark:text-gray-400">
            {description}
          </p>
        </div>

        <div className={`rounded-xl p-3 ${tone}`}>
          <Icon size={21} />
        </div>
      </div>
    </article>
  );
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
      setError("Enter the administrator password in Administrator controls.");
      setAdminPanelOpen(true);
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

  const recentCount = locations.filter(
    (location) => getFreshness(location.recorded_at) === "Recent"
  ).length;

  const staleCount = locations.filter((location) => {
    const freshness = getFreshness(location.recorded_at);
    return freshness === "Stale" || freshness === "Becoming stale";
  }).length;

  return (
    <div className="w-full space-y-6">
      {/* PAGE INTRODUCTION */}
      <section className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900 dark:bg-blue-950/20 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-blue-100 p-3 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300">
              <MapPinned size={22} />
            </div>

            <div>
              <h2 className="font-semibold text-gray-900 dark:text-white">
                Pune ambulance monitoring
              </h2>
              <p className="mt-1 text-sm leading-6 text-gray-600 dark:text-gray-400">
                View submitted driver-device GPS positions alongside
                demonstration ambulance and hospital locations.
              </p>
            </div>
          </div>

          <span className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
            trackingEnabled
              ? "bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-400"
              : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
          }`}>
            <span className={`h-2 w-2 rounded-full ${
              trackingEnabled ? "bg-green-500" : "bg-gray-400"
            }`} />
            {trackingEnabled ? "Auto-refresh active" : "Auto-refresh stopped"}
          </span>
        </div>
      </section>

      {/* SUMMARY CARDS */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="GPS records"
          value={locations.length}
          description="Latest saved locations"
          icon={MapPin}
          tone="bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400"
        />

        <SummaryCard
          title="Recent locations"
          value={recentCount}
          description="Updated within 60 seconds"
          icon={Activity}
          tone="bg-green-50 text-green-600 dark:bg-green-950/50 dark:text-green-400"
        />

        <SummaryCard
          title="Older locations"
          value={staleCount}
          description="Older than 60 seconds"
          icon={Clock3}
          tone="bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400"
        />

        <SummaryCard
          title="Refresh interval"
          value="5 sec"
          description={trackingEnabled ? "Automatic refresh enabled" : "Automatic refresh stopped"}
          icon={RefreshCw}
          tone="bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400"
        />
      </section>

      {/* MAP CARD */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-950">
        <div className="flex flex-col gap-2 border-b border-gray-200 p-4 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Live GPS map
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Latest submitted driver-device positions and stored map locations
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
            <Radio size={16} />
            {locations.length} GPS record{locations.length === 1 ? "" : "s"} loaded
          </div>
        </div>

        <div className="p-3 sm:p-5">
          <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
            <PuneMap
              ambulances={ambulances}
              hospitals={hospitals}
              liveLocations={locations}
            />
          </div>
        </div>
      </section>

      {/* GPS RECORD CARDS */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-950">
        <div className="border-b border-gray-200 p-4 dark:border-gray-800 sm:p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
              <Activity size={20} />
            </div>
            <div>
              <h2 className="font-semibold text-gray-900 dark:text-white">
                Latest GPS records
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Most recently saved location for each demo ambulance
              </p>
            </div>
          </div>
        </div>

        {locations.length === 0 ? (
          <div className="p-8 text-center">
            <MapPin className="mx-auto text-gray-400" size={30} />
            <p className="mt-3 font-medium text-gray-700 dark:text-gray-300">
              No GPS records loaded
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Open Administrator controls to load protected GPS records.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3 sm:p-5">
            {locations.map((location) => (
              <article
                key={location.ambulance_id}
                className="min-w-0 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900/60"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-gray-900 dark:text-white">
                      {location.vehicle_code}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {location.vehicle_type} · {location.status}
                    </p>
                  </div>

                  <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${freshnessClass(location.recorded_at)}`}>
                    {getFreshness(location.recorded_at)}
                  </span>
                </div>

                <div className="mt-4 rounded-lg bg-white p-3 dark:bg-gray-950">
                  <p className="text-xs font-medium text-gray-500">
                    GPS coordinates
                  </p>
                  <p className="mt-1 break-all font-mono text-sm text-gray-800 dark:text-gray-200">
                    {Number(location.latitude).toFixed(5)},{" "}
                    {Number(location.longitude).toFixed(5)}
                  </p>
                </div>

                <div className="mt-3">
                  <p className="text-xs text-gray-500">Last recorded</p>
                  <p className="mt-1 text-xs leading-5 text-gray-700 dark:text-gray-300">
                    {formatTimestamp(location.recorded_at)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* ADMIN CONTROLS CARD */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-950">
        <button
          type="button"
          onClick={() => setAdminPanelOpen((open) => !open)}
          aria-expanded={adminPanelOpen}
          className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-gray-50 dark:hover:bg-gray-900 sm:p-5"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-purple-50 p-3 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400">
              <ShieldCheck size={21} />
            </div>
            <div>
              <h2 className="font-semibold text-gray-900 dark:text-white">
                Administrator controls
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Protected GPS access and refresh settings
              </p>
            </div>
          </div>

          {adminPanelOpen ? (
            <ChevronUp className="shrink-0 text-gray-500" size={20} />
          ) : (
            <ChevronDown className="shrink-0 text-gray-500" size={20} />
          )}
        </button>

        {adminPanelOpen && (
          <div className="space-y-4 border-t border-gray-200 p-4 dark:border-gray-800 sm:p-5">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
              <LockKeyhole size={17} />
              Administrator authentication
            </div>

            <div>
              <label
                htmlFor="tracking-admin-password"
                className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300"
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
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void loadLocations()}
                disabled={loading || !adminPassword.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                {loading ? "Loading GPS..." : "Load GPS locations"}
              </button>

              <button
                type="button"
                onClick={stopTracking}
                disabled={!trackingEnabled}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-900"
              >
                Stop auto-refresh
              </button>
            </div>

            {lastFetched && (
              <p className="text-xs text-gray-500">
                Last fetched: {formatTimestamp(lastFetched)}
              </p>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400"
              >
                {error}
              </div>
            )}
          </div>
        )}
      </section>

      {/* RESEARCH DISCLAIMER */}
      <section className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900 dark:bg-amber-950/20">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-400" size={19} />
          <div>
            <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-300">
              Research prototype disclaimer
            </h3>
            <p className="mt-1 text-xs leading-5 text-amber-800 dark:text-amber-400">
              GPS positions represent the driver's device location when the
              browser submits an update. Five-second polling retrieves saved
              records; it does not guarantee continuous background tracking
              or independently verify ambulance movement. Stored hospital
              capacity and route durations are not live availability or
              traffic information. This prototype does not perform real
              emergency dispatch.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
