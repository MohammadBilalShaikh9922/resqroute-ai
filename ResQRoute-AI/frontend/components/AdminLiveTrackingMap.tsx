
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
    <div className="tracking-map-loading">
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
    <article className="tracking-summary-card">
      <div className="tracking-summary-content">
        <p className="tracking-summary-title">{title}</p>
        <p className="tracking-summary-value">{value}</p>
        <p className="tracking-summary-description">{description}</p>
      </div>

      <div className={`tracking-summary-icon ${tone}`}>
        <Icon size={22} />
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
    <div className="tracking-page">
      <style jsx>{`
        .tracking-page {
          display: flex;
          flex-direction: column;
          gap: 26px;
          width: 100%;
          min-width: 0;
        }

        .tracking-intro {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          padding: 22px;
          border: 1px solid #bfdbfe;
          border-radius: 16px;
          background: #eff6ff;
        }

        .tracking-intro-main {
          display: flex;
          align-items: flex-start;
          gap: 15px;
          min-width: 0;
        }

        .tracking-icon-box {
          display: flex;
          flex-shrink: 0;
          align-items: center;
          justify-content: center;
          width: 48px;
          height: 48px;
          border-radius: 13px;
          background: #dbeafe;
          color: #2563eb;
        }

        .tracking-intro h2,
        .tracking-card-heading h2 {
          margin: 0;
          color: #111827;
          font-size: 17px;
          font-weight: 700;
        }

        .tracking-intro p,
        .tracking-card-heading p {
          margin: 6px 0 0;
          color: #64748b;
          font-size: 13px;
          line-height: 1.7;
        }

        .tracking-status {
          display: inline-flex;
          flex-shrink: 0;
          align-items: center;
          gap: 8px;
          padding: 9px 13px;
          border-radius: 30px;
          background: #e5e7eb;
          color: #475569;
          font-size: 12px;
          font-weight: 700;
        }

        .tracking-status.active {
          background: #dcfce7;
          color: #15803d;
        }

        .tracking-status-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #9ca3af;
        }

        .tracking-status.active .tracking-status-dot {
          background: #16a34a;
        }

        .tracking-summary-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 18px;
        }

        .tracking-summary-card {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          min-width: 0;
          min-height: 145px;
          padding: 21px;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          background: #ffffff;
          box-shadow: 0 2px 7px rgba(15, 23, 42, 0.035);
        }

        .tracking-summary-content {
          min-width: 0;
        }

        .tracking-summary-title {
          margin: 0;
          color: #64748b;
          font-size: 13px;
          font-weight: 600;
        }

        .tracking-summary-value {
          margin: 12px 0 0;
          color: #111827;
          font-size: 29px;
          font-weight: 800;
          line-height: 1.2;
        }

        .tracking-summary-description {
          margin: 8px 0 0;
          color: #64748b;
          font-size: 11px;
          line-height: 1.5;
        }

        .tracking-summary-icon {
          display: flex;
          flex-shrink: 0;
          align-items: center;
          justify-content: center;
          width: 43px;
          height: 43px;
          border-radius: 12px;
        }

        .tone-blue {
          background: #eff6ff;
          color: #2563eb;
        }

        .tone-green {
          background: #dcfce7;
          color: #15803d;
        }

        .tone-amber {
          background: #fef3c7;
          color: #b45309;
        }

        .tone-purple {
          background: #f3e8ff;
          color: #9333ea;
        }

        .tracking-card {
          min-width: 0;
          overflow: hidden;
          border: 1px solid #e5e7eb;
          border-radius: 17px;
          background: #ffffff;
          box-shadow: 0 3px 10px rgba(15, 23, 42, 0.045);
        }

        .tracking-card-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          padding: 21px 23px;
          border-bottom: 1px solid #e5e7eb;
        }

        .tracking-card-heading {
          min-width: 0;
        }

        .tracking-card-heading h2 {
          font-size: 16px;
        }

        .tracking-card-meta {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
          color: #64748b;
          font-size: 12px;
        }

        .tracking-map-body {
          padding: 22px;
        }

        .tracking-map-frame {
          overflow: hidden;
          min-width: 0;
          border: 1px solid #e5e7eb;
          border-radius: 13px;
        }

        .tracking-map-loading {
          display: flex;
          min-height: 420px;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          background: #f8fafc;
          color: #64748b;
          font-size: 14px;
        }

        .tracking-record-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          padding: 22px;
        }

        .tracking-record-card {
          min-width: 0;
          padding: 17px;
          border: 1px solid #e5e7eb;
          border-radius: 13px;
          background: #f9fafb;
        }

        .tracking-record-top {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 10px;
        }

        .tracking-record-name {
          margin: 0;
          color: #111827;
          font-size: 14px;
          font-weight: 700;
          overflow-wrap: anywhere;
        }

        .tracking-record-type {
          margin: 5px 0 0;
          color: #64748b;
          font-size: 11px;
        }

        .tracking-freshness {
          flex-shrink: 0;
          padding: 5px 9px;
          border: 1px solid;
          border-radius: 20px;
          font-size: 10px;
          font-weight: 700;
        }

        .fresh-recent {
          border-color: #bbf7d0;
          background: #f0fdf4;
          color: #15803d;
        }

        .fresh-becoming {
          border-color: #fde68a;
          background: #fffbeb;
          color: #b45309;
        }

        .fresh-stale {
          border-color: #fecaca;
          background: #fef2f2;
          color: #b91c1c;
        }

        .fresh-unknown {
          border-color: #e5e7eb;
          background: #f3f4f6;
          color: #64748b;
        }

        .tracking-coordinate-box {
          margin-top: 17px;
          padding: 13px;
          border: 1px solid #e5e7eb;
          border-radius: 9px;
          background: #ffffff;
        }

        .tracking-small-label {
          margin: 0;
          color: #64748b;
          font-size: 11px;
          font-weight: 600;
        }

        .tracking-coordinate-value {
          margin: 7px 0 0;
          color: #1f2937;
          font-family: monospace;
          font-size: 12px;
          overflow-wrap: anywhere;
        }

        .tracking-record-time {
          margin: 13px 0 0;
          color: #64748b;
          font-size: 11px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .tracking-empty {
          padding: 45px 20px;
          text-align: center;
        }

        .tracking-empty-icon {
          margin: 0 auto 12px;
          color: #9ca3af;
        }

        .tracking-empty h3 {
          margin: 0;
          color: #374151;
          font-size: 14px;
          font-weight: 700;
        }

        .tracking-empty p {
          margin: 7px 0 0;
          color: #64748b;
          font-size: 12px;
          line-height: 1.6;
        }

        .tracking-admin-toggle {
          display: flex;
          width: 100%;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          padding: 21px 23px;
          border: 0;
          background: #ffffff;
          color: inherit;
          text-align: left;
          cursor: pointer;
          transition: background 0.2s ease;
        }

        .tracking-admin-toggle:hover {
          background: #f9fafb;
        }

        .tracking-admin-title {
          display: flex;
          align-items: center;
          gap: 14px;
          min-width: 0;
        }

        .tracking-admin-icon {
          display: flex;
          flex-shrink: 0;
          align-items: center;
          justify-content: center;
          width: 45px;
          height: 45px;
          border-radius: 12px;
          background: #f3e8ff;
          color: #9333ea;
        }

        .tracking-admin-title h2 {
          margin: 0;
          color: #111827;
          font-size: 16px;
          font-weight: 700;
        }

        .tracking-admin-title p {
          margin: 5px 0 0;
          color: #64748b;
          font-size: 12px;
          line-height: 1.5;
        }

        .tracking-admin-body {
          display: flex;
          flex-direction: column;
          gap: 19px;
          padding: 23px;
          border-top: 1px solid #e5e7eb;
        }

        .tracking-auth-label {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #374151;
          font-size: 13px;
          font-weight: 700;
        }

        .tracking-input-group label {
          display: block;
          margin-bottom: 9px;
          color: #374151;
          font-size: 12px;
          font-weight: 600;
        }

        .tracking-input {
          width: 100%;
          max-width: 560px;
          padding: 12px 14px;
          border: 1px solid #d1d5db;
          border-radius: 10px;
          background: #ffffff;
          color: #111827;
          font-size: 13px;
          outline: none;
        }

        .tracking-input:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
        }

        .tracking-button-row {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
        }

        .tracking-button {
          display: inline-flex;
          min-height: 43px;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 11px 17px;
          border: 1px solid transparent;
          border-radius: 10px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.2s ease, opacity 0.2s ease;
        }

        .tracking-button:disabled {
          cursor: not-allowed;
          opacity: 0.5;
        }

        .tracking-button-primary {
          background: #2563eb;
          color: #ffffff;
        }

        .tracking-button-primary:hover:not(:disabled) {
          background: #1d4ed8;
        }

        .tracking-button-secondary {
          border-color: #d1d5db;
          background: #ffffff;
          color: #374151;
        }

        .tracking-button-secondary:hover:not(:disabled) {
          background: #f3f4f6;
        }

        .tracking-last-fetched {
          margin: 0;
          color: #64748b;
          font-size: 11px;
        }

        .tracking-error {
          padding: 13px;
          border: 1px solid #fecaca;
          border-radius: 10px;
          background: #fef2f2;
          color: #b91c1c;
          font-size: 12px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .tracking-disclaimer {
          display: flex;
          align-items: flex-start;
          gap: 13px;
          padding: 19px;
          border: 1px solid #fde68a;
          border-radius: 14px;
          background: #fffbeb;
        }

        .tracking-disclaimer-icon {
          flex-shrink: 0;
          margin-top: 2px;
          color: #b45309;
        }

        .tracking-disclaimer h3 {
          margin: 0;
          color: #92400e;
          font-size: 13px;
          font-weight: 700;
        }

        .tracking-disclaimer p {
          margin: 7px 0 0;
          color: #92400e;
          font-size: 11px;
          line-height: 1.8;
        }

        @media (max-width: 1100px) {
          .tracking-summary-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .tracking-record-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 700px) {
          .tracking-page {
            gap: 18px;
          }

          .tracking-intro {
            align-items: flex-start;
            flex-direction: column;
            padding: 17px;
          }

          .tracking-summary-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 11px;
          }

          .tracking-summary-card {
            min-height: 125px;
            padding: 14px;
          }

          .tracking-summary-value {
            font-size: 24px;
          }

          .tracking-summary-icon {
            width: 35px;
            height: 35px;
          }

          .tracking-card-header {
            align-items: flex-start;
            flex-direction: column;
            padding: 17px;
          }

          .tracking-map-body {
            padding: 12px;
          }

          .tracking-record-grid {
            grid-template-columns: 1fr;
            gap: 12px;
            padding: 14px;
          }

          .tracking-admin-toggle {
            padding: 17px;
          }

          .tracking-admin-body {
            padding: 17px;
          }

          .tracking-button-row {
            flex-direction: column;
          }

          .tracking-button {
            width: 100%;
          }
        }

        @media (max-width: 390px) {
          .tracking-summary-grid {
            grid-template-columns: 1fr;
          }

          .tracking-summary-card {
            min-height: 110px;
          }
        }

        :global(.dark) .tracking-summary-card,
        :global(.dark) .tracking-card {
          border-color: #374151;
          background: #111827;
        }

        :global(.dark) .tracking-summary-title,
        :global(.dark) .tracking-summary-description,
        :global(.dark) .tracking-card-heading p,
        :global(.dark) .tracking-card-meta,
        :global(.dark) .tracking-record-type,
        :global(.dark) .tracking-record-time,
        :global(.dark) .tracking-small-label,
        :global(.dark) .tracking-last-fetched {
          color: #9ca3af;
        }

        :global(.dark) .tracking-summary-value,
        :global(.dark) .tracking-summary-title,
        :global(.dark) .tracking-intro h2,
        :global(.dark) .tracking-card-heading h2,
        :global(.dark) .tracking-record-name,
        :global(.dark) .tracking-coordinate-value,
        :global(.dark) .tracking-admin-title h2,
        :global(.dark) .tracking-auth-label,
        :global(.dark) .tracking-input-group label {
          color: #f9fafb;
        }

        :global(.dark) .tracking-intro {
          border-color: #1e40af;
          background: #172554;
        }

        :global(.dark) .tracking-card-header,
        :global(.dark) .tracking-admin-body {
          border-color: #374151;
        }

        :global(.dark) .tracking-record-card {
          border-color: #374151;
          background: #1f2937;
        }

        :global(.dark) .tracking-coordinate-box {
          border-color: #374151;
          background: #111827;
        }

        :global(.dark) .tracking-admin-toggle {
          background: #111827;
        }

        :global(.dark) .tracking-admin-toggle:hover {
          background: #1f2937;
        }

        :global(.dark) .tracking-input {
          border-color: #4b5563;
          background: #1f2937;
          color: #f9fafb;
        }

        :global(.dark) .tracking-button-secondary {
          border-color: #4b5563;
          background: #1f2937;
          color: #f9fafb;
        }

        :global(.dark) .tracking-disclaimer {
          border-color: #92400e;
          background: #451a03;
        }

        :global(.dark) .tracking-disclaimer h3,
        :global(.dark) .tracking-disclaimer p {
          color: #fcd34d;
        }

        :global(.dark) .tracking-empty h3 {
          color: #e5e7eb;
        }
      `}</style>

      <section className="tracking-intro">
        <div className="tracking-intro-main">
          <div className="tracking-icon-box">
            <MapPinned size={23} />
          </div>

          <div>
            <h2>Pune ambulance monitoring</h2>
            <p>
              View submitted driver-device GPS positions alongside
              demonstration ambulance and hospital locations.
            </p>
          </div>
        </div>

        <span className={`tracking-status ${trackingEnabled ? "active" : ""}`}>
          <span className="tracking-status-dot" />
          {trackingEnabled ? "Auto-refresh active" : "Auto-refresh stopped"}
        </span>
      </section>

      <section className="tracking-summary-grid">
        <SummaryCard
          title="GPS records"
          value={locations.length}
          description="Latest saved locations"
          icon={MapPin}
          tone="tone-blue"
        />

        <SummaryCard
          title="Recent locations"
          value={recentCount}
          description="Updated within 60 seconds"
          icon={Activity}
          tone="tone-green"
        />

        <SummaryCard
          title="Older locations"
          value={staleCount}
          description="Older than 60 seconds"
          icon={Clock3}
          tone="tone-amber"
        />

        <SummaryCard
          title="Refresh interval"
          value="5 sec"
          description={
            trackingEnabled
              ? "Automatic refresh enabled"
              : "Automatic refresh stopped"
          }
          icon={RefreshCw}
          tone="tone-purple"
        />
      </section>

      <section className="tracking-card">
        <div className="tracking-card-header">
          <div className="tracking-card-heading">
            <h2>Live GPS map</h2>
            <p>
              Latest submitted driver-device positions and stored map locations
            </p>
          </div>

          <div className="tracking-card-meta">
            <Radio size={16} />
            {locations.length} GPS record{locations.length === 1 ? "" : "s"} loaded
          </div>
        </div>

        <div className="tracking-map-body">
          <div className="tracking-map-frame">
            <PuneMap
              ambulances={ambulances}
              hospitals={hospitals}
              liveLocations={locations}
            />
          </div>
        </div>
      </section>

      <section className="tracking-card">
        <div className="tracking-card-header">
          <div className="tracking-card-heading">
            <h2>Latest GPS records</h2>
            <p>
              Most recently saved location for each demo ambulance
            </p>
          </div>
        </div>

        {locations.length === 0 ? (
          <div className="tracking-empty">
            <MapPin className="tracking-empty-icon" size={32} />
            <h3>No GPS records loaded</h3>
            <p>
              Open Administrator controls to load protected GPS records.
            </p>
          </div>
        ) : (
          <div className="tracking-record-grid">
            {locations.map((location) => {
              const freshness = getFreshness(location.recorded_at);

              const freshnessStyle =
                freshness === "Recent"
                  ? "fresh-recent"
                  : freshness === "Becoming stale"
                    ? "fresh-becoming"
                    : freshness === "Stale"
                      ? "fresh-stale"
                      : "fresh-unknown";

              return (
                <article
                  key={location.ambulance_id}
                  className="tracking-record-card"
                >
                  <div className="tracking-record-top">
                    <div>
                      <p className="tracking-record-name">
                        {location.vehicle_code}
                      </p>
                      <p className="tracking-record-type">
                        {location.vehicle_type} · {location.status}
                      </p>
                    </div>

                    <span className={`tracking-freshness ${freshnessStyle}`}>
                      {freshness}
                    </span>
                  </div>

                  <div className="tracking-coordinate-box">
                    <p className="tracking-small-label">GPS coordinates</p>
                    <p className="tracking-coordinate-value">
                      {Number(location.latitude).toFixed(5)},{" "}
                      {Number(location.longitude).toFixed(5)}
                    </p>
                  </div>

                  <p className="tracking-record-time">
                    Last recorded: {formatTimestamp(location.recorded_at)}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="tracking-card">
        <button
          type="button"
          onClick={() => setAdminPanelOpen((open) => !open)}
          aria-expanded={adminPanelOpen}
          className="tracking-admin-toggle"
        >
          <div className="tracking-admin-title">
            <div className="tracking-admin-icon">
              <ShieldCheck size={22} />
            </div>

            <div>
              <h2>Administrator controls</h2>
              <p>Protected GPS access and refresh settings</p>
            </div>
          </div>

          {adminPanelOpen ? (
            <ChevronUp size={21} />
          ) : (
            <ChevronDown size={21} />
          )}
        </button>

        {adminPanelOpen && (
          <div className="tracking-admin-body">
            <div className="tracking-auth-label">
              <LockKeyhole size={17} />
              Administrator authentication
            </div>

            <div className="tracking-input-group">
              <label htmlFor="tracking-admin-password">
                Administrator password
              </label>

              <input
                id="tracking-admin-password"
                type="password"
                value={adminPassword}
                onChange={(event) => setAdminPassword(event.target.value)}
                placeholder="Enter administrator password"
                autoComplete="current-password"
                className="tracking-input"
              />
            </div>

            <div className="tracking-button-row">
              <button
                type="button"
                onClick={() => void loadLocations()}
                disabled={loading || !adminPassword.trim()}
                className="tracking-button tracking-button-primary"
              >
                <RefreshCw
                  size={16}
                  className={loading ? "animate-spin" : ""}
                />
                {loading ? "Loading GPS..." : "Load GPS locations"}
              </button>

              <button
                type="button"
                onClick={stopTracking}
                disabled={!trackingEnabled}
                className="tracking-button tracking-button-secondary"
              >
                Stop auto-refresh
              </button>
            </div>

            {lastFetched && (
              <p className="tracking-last-fetched">
                Last fetched: {formatTimestamp(lastFetched)}
              </p>
            )}

            {error && (
              <div role="alert" className="tracking-error">
                {error}
              </div>
            )}
          </div>
        )}
      </section>

      <section className="tracking-disclaimer">
        <ShieldCheck
          className="tracking-disclaimer-icon"
          size={21}
        />

        <div>
          <h3>Research prototype disclaimer</h3>
          <p>
            GPS positions represent the driver's device location when the
            browser submits an update. Five-second polling retrieves saved
            records; it does not guarantee continuous background tracking
            or independently verify ambulance movement. Stored hospital
            capacity and route durations are not live availability or
            traffic information. This prototype does not perform real
            emergency dispatch.
          </p>
        </div>
      </section>
    </div>
  );
}
