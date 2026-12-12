
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Ambulance as AmbulanceIcon,
  Building2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Radio,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import { Ambulance, getAmbulances } from "../../lib/api";

export default function AmbulanceFleetPage() {
  const [ambulances, setAmbulances] = useState<Ambulance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAmbulances = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getAmbulances();
      setAmbulances(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load ambulance records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAmbulances();
  }, [loadAmbulances]);

  const available = ambulances.filter(
    (item) => item.status.toLowerCase() === "available"
  ).length;

  const busy = ambulances.filter(
    (item) => item.status.toLowerCase() === "busy"
  ).length;

  function statusClass(status: string) {
    const value = status.toLowerCase();

    if (value === "available") return "available";
    if (value === "busy") return "busy";
    return "other";
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <AmbulanceIcon size={23} />
          </div>
          <div>
            <strong>
              ResQRoute <span>AI</span>
            </strong>
            <small>EMERGENCY NETWORK</small>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <Link className="nav-item" href="/">
          <Activity size={18} />
          Overview
        </Link>

        <Link className="nav-item active" href="/ambulances">
          <AmbulanceIcon size={18} />
          Ambulance fleet
        </Link>

        <div className="nav-item">
          <Building2 size={18} />
          Hospitals
          <em>Phase 2</em>
        </div>

        <div className="nav-item">
          <MapPin size={18} />
          Live map
          <em>Phase 2</em>
        </div>

        <div className="sidebar-bottom">
          <div className="safety-icon">
            <ShieldAlert size={18} />
          </div>
          <strong>Prototype mode</strong>
          <p>
            Demo records only. Not connected to emergency services.
          </p>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div>
            <div className="eyebrow">
              OPERATIONS / AMBULANCE FLEET
            </div>
            <h1>Ambulance fleet</h1>
            <p>
              Monitor registered demonstration ambulance units in Pune.
            </p>
          </div>

          <div className="top-actions">
            <div className="connection online">
              <span />
              Database connected
            </div>

            <button
              className="icon-button"
              onClick={() => void loadAmbulances()}
              aria-label="Refresh ambulances"
              title="Refresh"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </header>

        <div className="notice">
          <ShieldAlert size={18} />
          <div>
            <strong>Demonstration environment</strong>
            <span>
              These are fictional ambulance records. This is not a
              live dispatch or GPS tracking system.
            </span>
          </div>
        </div>

        {error && (
          <div className="alert error">
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        <div className="section-heading">
          <div>
            <h2>Fleet overview</h2>
            <p>Records retrieved from Neon PostgreSQL</p>
          </div>

          <span className="updated">
            {loading ? "Updating…" : "Data loaded"}
          </span>
        </div>

        <div className="metric-grid">
          <article className="metric-card">
            <div className="metric-icon blue">
              <AmbulanceIcon size={20} />
            </div>
            <div className="metric-label">Total ambulances</div>
            <div className="metric-value">
              {loading ? "—" : ambulances.length}
            </div>
            <div className="metric-detail">
              Registered records
            </div>
          </article>

          <article className="metric-card">
            <div className="metric-icon green">
              <Radio size={20} />
            </div>
            <div className="metric-label">Available units</div>
            <div className="metric-value">
              {loading ? "—" : available}
            </div>
            <div className="metric-detail">
              Marked available in database
            </div>
          </article>

          <article className="metric-card">
            <div className="metric-icon orange">
              <Activity size={20} />
            </div>
            <div className="metric-label">Busy units</div>
            <div className="metric-value">
              {loading ? "—" : busy}
            </div>
            <div className="metric-detail">
              Marked busy in database
            </div>
          </article>

          <article className="metric-card">
            <div className="metric-icon purple">
              <CheckCircle2 size={20} />
            </div>
            <div className="metric-label">Data source</div>
            <div className="metric-value" style={{ fontSize: 19 }}>
              {loading ? "…" : error ? "Error" : "Live API"}
            </div>
            <div className="metric-detail">
              Backend connection
            </div>
          </article>
        </div>

        <section className="panel requests-panel">
          <div className="panel-heading">
            <div>
              <h2>Registered ambulance units</h2>
              <p>
                Vehicle details and last-known demonstration addresses
              </p>
            </div>

            <button
              className="text-button"
              onClick={() => void loadAmbulances()}
            >
              Refresh list <RefreshCw size={14} />
            </button>
          </div>

          {loading ? (
            <div className="empty-state">
              <RefreshCw size={22} />
              <strong>Loading ambulance records…</strong>
            </div>
          ) : error ? (
            <div className="empty-state">
              <AlertCircle size={22} />
              <strong>Could not load ambulance records</strong>
              <span>Check the backend connection and try again.</span>
            </div>
          ) : ambulances.length === 0 ? (
            <div className="empty-state">
              <AmbulanceIcon size={22} />
              <strong>No ambulance records found</strong>
              <span>
                No ambulance records are currently available in the database.
              </span>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>VEHICLE CODE</th>
                    <th>VEHICLE TYPE</th>
                    <th>OPERATOR</th>
                    <th>STATUS</th>
                    <th>LAST-KNOWN ADDRESS</th>
                  </tr>
                </thead>

                <tbody>
                  {ambulances.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.vehicle_code}</strong>
                        <small>{item.id.slice(0, 8)}</small>
                      </td>

                      <td>{item.vehicle_type}</td>

                      <td>{item.operator_name}</td>

                      <td>
                        <span
                          className={`fleet-status ${statusClass(
                            item.status
                          )}`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td>
                        <span className="fleet-location">
                          <MapPin size={13} />
                          {item.last_known_address}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer>
          ResQRoute AI · Phase 2 development · Pune, India
          <span>Demonstration data only</span>
        </footer>
      </section>
    </main>
  );
}
