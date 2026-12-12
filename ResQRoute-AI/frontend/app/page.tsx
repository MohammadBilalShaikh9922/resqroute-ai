
"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";

import {
  Activity,
  Ambulance,
  ArrowUpRight,
  Bell,
  Building2,
  CheckCircle2,
  Clock3,
  MapPin,
  Plus,
  Radio,
  RefreshCw,
  ShieldAlert,
  Siren,
  Trash2,
  X,
} from "lucide-react";

import {
  createRequest,
  deleteRequest,
  EmergencyRequest,
  getHealth,
  getOverview,
  getRequests,
  Metrics,
} from "../lib/api";

const PuneMap = dynamic(() => import("../components/PuneMap"), {
  ssr: false,
  loading: () => (
    <div className="resqroute-map-empty">
      Loading interactive Pune map…
    </div>
  ),
});

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

const emptyMetrics: Metrics = {
  total_ambulances: 0,
  available_ambulances: 0,
  active_hospitals: 0,
  active_requests: 0,
};

type AmbulanceRecord = {
  [key: string]: any;
};

type HospitalRecord = {
  [key: string]: any;
};

type Section = "overview" | "ambulances" | "hospitals" | "map";

export default function Home() {
  const [metrics, setMetrics] = useState<Metrics>(emptyMetrics);
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [ambulances, setAmbulances] = useState<AmbulanceRecord[]>([]);
  const [hospitals, setHospitals] = useState<HospitalRecord[]>([]);

  const [activeSection, setActiveSection] = useState<Section>("overview");

  const [apiStatus, setApiStatus] = useState("Checking");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");

  const [deletingRequestId, setDeletingRequestId] = useState<string | null>(
    null
  );

  const [form, setForm] = useState({
    caller_name: "",
    contact_number: "",
    pickup_address: "",
    emergency_type: "Medical emergency",
    priority: "high",
    notes: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [health, overview, latest] = await Promise.all([
        getHealth(),
        getOverview(),
        getRequests(),
      ]);

      setApiStatus(
        health.status === "ok" && health.database === "connected"
          ? "Connected"
          : "Attention"
      );

      setMetrics(overview.metrics);
      setRequests(latest);

      // Load ambulance and hospital records independently.
      const [ambulanceResult, hospitalResult] = await Promise.allSettled([
        fetch(`${API_BASE}/api/v1/ambulances`, {
          cache: "no-store",
        }),
        fetch(`${API_BASE}/api/v1/hospitals`, {
          cache: "no-store",
        }),
      ]);

      if (ambulanceResult.status === "fulfilled" && ambulanceResult.value.ok) {
        const data = await ambulanceResult.value.json();
        setAmbulances(Array.isArray(data) ? data : []);
      }

      if (hospitalResult.status === "fulfilled" && hospitalResult.value.ok) {
        const data = await hospitalResult.value.json();
        setHospitals(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      setApiStatus("Offline");
      setError(
        e instanceof Error ? e.message : "Could not connect to the API."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function submitRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await createRequest(form);

      setSuccess("Test request saved to the database.");

      setForm({
        caller_name: "",
        contact_number: "",
        pickup_address: "",
        emergency_type: "Medical emergency",
        priority: "high",
        notes: "",
      });

      setShowForm(false);
      await loadData();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save request."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRequest(item: EmergencyRequest) {
    if (item.is_demo !== true) {
      setError(
        "This request is not identified as demonstration data and cannot be deleted from the dashboard."
      );
      setSuccess("");
      return;
    }

    const confirmed = window.confirm(
      `Delete this demonstration request?\n\n` +
        `Caller: ${item.caller_name}\n` +
        `Type: ${item.emergency_type}\n` +
        `Pickup: ${item.pickup_address}\n\n` +
        `This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingRequestId(item.id);
    setError("");
    setSuccess("");

    try {
      const result = await deleteRequest(item.id);

      setSuccess(
        result.message || "Demonstration request deleted successfully."
      );

      await loadData();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not delete the demonstration request."
      );
    } finally {
      setDeletingRequestId(null);
    }
  }

  const cards = [
    {
      label: "Total ambulances",
      value: metrics.total_ambulances,
      detail: "Registered in database",
      icon: Ambulance,
      tone: "blue",
    },
    {
      label: "Available units",
      value: metrics.available_ambulances,
      detail: "Marked available",
      icon: Radio,
      tone: "green",
    },
    {
      label: "Partner hospitals",
      value: metrics.active_hospitals,
      detail: "Active records",
      icon: Building2,
      tone: "purple",
    },
    {
      label: "Active requests",
      value: metrics.active_requests,
      detail: "Awaiting completion",
      icon: Siren,
      tone: "orange",
    },
  ];

  const navigation = [
    {
      id: "overview" as Section,
      label: "Overview",
      icon: Activity,
    },
    {
      id: "ambulances" as Section,
      label: "Ambulance fleet",
      icon: Ambulance,
    },
    {
      id: "hospitals" as Section,
      label: "Hospitals",
      icon: Building2,
    },
    {
      id: "map" as Section,
      label: "Live map",
      icon: MapPin,
    },
  ];

  function getValue(record: Record<string, any>, keys: string[]) {
    for (const key of keys) {
      if (record[key] !== undefined && record[key] !== null) {
        return String(record[key]);
      }
    }

    return "Not available";
  }

  function getSectionTitle() {
    switch (activeSection) {
      case "ambulances":
        return "Ambulance fleet";
      case "hospitals":
        return "Hospital network";
      case "map":
        return "Pune service map";
      default:
        return "Emergency command centre";
    }
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Ambulance size={23} />
          </div>

          <div>
            <strong>
              ResQRoute <span>AI</span>
            </strong>
            <small>EMERGENCY NETWORK</small>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${
                activeSection === item.id ? "active" : ""
              }`}
              onClick={() => {
                setActiveSection(item.id);
                setError("");
                setSuccess("");
              }}
            >
              <Icon size={18} />
              {item.label}
              {item.id === "map" && <em>Prototype</em>}
            </button>
          );
        })}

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
              OPERATIONS / {activeSection.toUpperCase()}
            </div>

            <h1>{getSectionTitle()}</h1>

            <p>
              Monitor the prototype coordination network for Pune,
              Maharashtra.
            </p>
          </div>

          <div className="top-actions">
            <div
              className={`connection ${
                apiStatus === "Connected" ? "online" : ""
              }`}
            >
              <span />
              API {apiStatus}
            </div>

            <button
              className="icon-button"
              onClick={() => void loadData()}
              aria-label="Refresh"
            >
              <RefreshCw size={17} />
            </button>

            <button className="icon-button" aria-label="Notifications">
              <Bell size={17} />
            </button>
          </div>
        </header>

        <div className="notice">
          <ShieldAlert size={18} />

          <div>
            <strong>Demonstration environment</strong>
            <span>
              Do not use this website to request a real ambulance or share
              real patient information.
            </span>
          </div>
        </div>

        {error && <div className="alert error">{error}</div>}

        {success && (
          <div className="alert success">
            <CheckCircle2 size={17} />
            {success}
          </div>
        )}

        {/* OVERVIEW SECTION */}
        {activeSection === "overview" && (
          <>
            <div className="section-heading">
              <div>
                <h2>Network overview</h2>
                <p>Live database totals · Pune region</p>
              </div>

              <span className="updated">
                <span className="pulse" />
                {loading ? "Updating…" : "Data loaded"}
              </span>
            </div>

            <div className="metric-grid">
              {cards.map((card) => {
                const Icon = card.icon;

                return (
                  <article className="metric-card" key={card.label}>
                    <div className={`metric-icon ${card.tone}`}>
                      <Icon size={20} />
                    </div>

                    <div className="metric-label">{card.label}</div>

                    <div className="metric-value">
                      {loading ? "—" : card.value}
                    </div>

                    <div className="metric-detail">{card.detail}</div>
                  </article>
                );
              })}
            </div>

            <div className="content-grid">
              <section className="panel map-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Service area preview</h2>
                    <p>Pune, Maharashtra, India</p>
                  </div>

                  <span className="tag">Illustrative</span>
                </div>

                <div className="map-placeholder">
                  <div className="map-grid" />
                  <div className="road road-one" />
                  <div className="road road-two" />
                  <div className="road road-three" />

                  <div className="map-label label-a">Shivajinagar</div>
                  <div className="map-label label-b">Kothrud</div>
                  <div className="map-label label-c">Hadapsar</div>

                  <div className="map-pin pin-a">
                    <Ambulance size={16} />
                  </div>

                  <div className="map-pin pin-b">
                    <Building2 size={16} />
                  </div>

                  <div className="map-pin pin-c">
                    <Ambulance size={16} />
                  </div>

                  <div className="map-caption">
                    <MapPin size={14} />
                    Schematic only · Not GPS tracking
                  </div>
                </div>

                <div className="map-legend">
                  <span>
                    <i className="legend-ambulance" /> Demo ambulance
                  </span>

                  <span>
                    <i className="legend-hospital" /> Demo hospital
                  </span>
                </div>
              </section>

              <section className="panel action-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Quick actions</h2>
                    <p>Test the Phase 1 API</p>
                  </div>

                  <div className="action-icon">
                    <ArrowUpRight size={18} />
                  </div>
                </div>

                <button
                  className="primary-button"
                  onClick={() => {
                    setShowForm(true);
                    setSuccess("");
                  }}
                >
                  <Plus size={18} />
                  Create test emergency request
                </button>

                <div className="action-info">
                  <Clock3 size={17} />

                  <div>
                    <strong>Request workflow</strong>
                    <span>
                      New requests are saved with a pending status. No
                      ambulance is automatically dispatched.
                    </span>
                  </div>
                </div>

                <div className="action-info">
                  <Activity size={17} />

                  <div>
                    <strong>Backend connection</strong>
                    <span>
                      {apiStatus === "Connected"
                        ? "FastAPI and Neon database are responding."
                        : "Check the Render service and DATABASE_URL setting."}
                    </span>
                  </div>
                </div>
              </section>
            </div>

            <section className="panel requests-panel">
              <div className="panel-heading">
                <div>
                  <h2>Recent test requests</h2>
                  <p>Latest records stored in Neon PostgreSQL</p>
                </div>

                <button
                  className="text-button"
                  onClick={() => void loadData()}
                >
                  Refresh list <RefreshCw size={14} />
                </button>
              </div>

              {requests.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">
                    <Bell size={20} />
                  </div>

                  <strong>No requests recorded</strong>

                  <span>
                    Create a test request to verify database integration.
                  </span>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>REQUEST</th>
                        <th>TYPE</th>
                        <th>PRIORITY</th>
                        <th>STATUS</th>
                        <th>TIME</th>
                        <th>ACTION</th>
                      </tr>
                    </thead>

                    <tbody>
                      {requests.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.caller_name}</strong>
                            <small>{item.pickup_address}</small>
                          </td>

                          <td>{item.emergency_type}</td>

                          <td>
                            <span className={`priority ${item.priority}`}>
                              {item.priority}
                            </span>
                          </td>

                          <td>
                            <span className="status">{item.status}</span>
                          </td>

                          <td>
                            {new Date(item.created_at).toLocaleString(
                              "en-IN",
                              {
                                dateStyle: "medium",
                                timeStyle: "short",
                              }
                            )}
                          </td>

                          <td>
                            {item.is_demo === true ? (
                              <button
                                type="button"
                                className="text-button"
                                disabled={deletingRequestId !== null}
                                onClick={() => void handleDeleteRequest(item)}
                                aria-label={`Delete demonstration request from ${item.caller_name}`}
                                title="Delete demonstration request"
                              >
                                {deletingRequestId === item.id ? (
                                  <>
                                    <RefreshCw size={14} />
                                    Deleting…
                                  </>
                                ) : (
                                  <>
                                    <Trash2 size={14} />
                                    Delete
                                  </>
                                )}
                              </button>
                            ) : (
                              <span title="Only demonstration requests can be deleted">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {/* AMBULANCE FLEET SECTION */}
        {activeSection === "ambulances" && (
          <section className="panel requests-panel">
            <div className="panel-heading">
              <div>
                <h2>Registered ambulances</h2>
                <p>Ambulance records retrieved from the backend</p>
              </div>

              <button
                className="text-button"
                onClick={() => void loadData()}
              >
                Refresh <RefreshCw size={14} />
              </button>
            </div>

            {loading ? (
              <div className="empty-state">Loading ambulance records…</div>
            ) : ambulances.length === 0 ? (
              <div className="empty-state">
                <Ambulance size={24} />
                <strong>No ambulance records found</strong>
                <span>Check the ambulance API endpoint.</span>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>AMBULANCE</th>
                      <th>OPERATOR</th>
                      <th>TYPE</th>
                      <th>LOCATION</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>

                  <tbody>
                    {ambulances.map((item, index) => (
                      <tr
                        key={
                          getValue(item, [
                            "id",
                            "vehicle_number",
                            "registration_number",
                          ]) + index
                        }
                      >
                        <td>
                          <strong>
                            {getValue(item, [
                              "vehicle_number",
                              "registration_number",
                              "ambulance_code",
                              "id",
                            ])}
                          </strong>
                        </td>

                        <td>
                          {getValue(item, [
                            "operator_name",
                            "operator",
                            "driver_name",
                          ])}
                        </td>

                        <td>
                          {getValue(item, [
                            "ambulance_type",
                            "type",
                            "category",
                          ])}
                        </td>

                        <td>
                          {getValue(item, [
                            "current_location",
                            "location",
                            "base_location",
                          ])}
                        </td>

                        <td>
                          <span className="status">
                            {getValue(item, ["status", "availability_status"])}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* HOSPITALS SECTION */}
        {activeSection === "hospitals" && (
          <section className="panel requests-panel">
            <div className="panel-heading">
              <div>
                <h2>Registered hospitals</h2>
                <p>Hospital network records retrieved from the backend</p>
              </div>

              <button
                className="text-button"
                onClick={() => void loadData()}
              >
                Refresh <RefreshCw size={14} />
              </button>
            </div>

            {loading ? (
              <div className="empty-state">Loading hospital records…</div>
            ) : hospitals.length === 0 ? (
              <div className="empty-state">
                <Building2 size={24} />
                <strong>No hospital records found</strong>
                <span>Check the hospital API endpoint.</span>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>HOSPITAL</th>
                      <th>ADDRESS</th>
                      <th>CAPACITY</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>

                  <tbody>
                    {hospitals.map((item, index) => (
                      <tr key={getValue(item, ["id", "name"]) + index}>
                        <td>
                          <strong>
                            {getValue(item, ["name", "hospital_name"])}
                          </strong>
                        </td>

                        <td>
                          {getValue(item, ["address", "location"])}
                        </td>

                        <td>
                          {getValue(item, [
                            "capacity",
                            "bed_capacity",
                            "total_beds",
                          ])}
                        </td>

                        <td>
                          <span className="status">
                            {getValue(item, ["status", "is_active"])}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* INTERACTIVE PUNE MAP SECTION */}
        {activeSection === "map" && (
          <section className="panel map-panel">
            <div className="panel-heading">
              <div>
                <h2>Pune service area</h2>
                <p>
                  Ambulance and hospital locations from stored database
                  coordinates
                </p>
              </div>

              <span className="tag">Map prototype</span>
            </div>

            <PuneMap
              ambulances={ambulances}
              hospitals={hospitals}
            />

            <div className="alert">
              This map displays stored demo coordinates only. It is not
              connected to live driver GPS, live traffic, road routing,
              emergency dispatch, or real-time hospital capacity.
            </div>
          </section>
        )}

        <footer>
          ResQRoute AI · Phase 1 prototype · Pune, India
          <span>Built for demonstration and development only</span>
        </footer>
      </section>

      {/* EMERGENCY REQUEST MODAL */}
      {showForm && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowForm(false);
          }}
        >
          <section className="modal">
            <div className="modal-heading">
              <div>
                <h2>Create test request</h2>
                <p>Use fictional details only.</p>
              </div>

              <button
                className="icon-button"
                onClick={() => setShowForm(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submitRequest} className="request-form">
              <label>
                Caller name
                <input
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.caller_name}
                  onChange={(e) =>
                    setForm({ ...form, caller_name: e.target.value })
                  }
                  placeholder="Demo User"
                />
              </label>

              <label>
                Contact number
                <input
                  required
                  minLength={7}
                  maxLength={20}
                  value={form.contact_number}
                  onChange={(e) =>
                    setForm({ ...form, contact_number: e.target.value })
                  }
                  placeholder="0000000000"
                />
              </label>

              <label>
                Pickup address
                <input
                  required
                  minLength={5}
                  maxLength={300}
                  value={form.pickup_address}
                  onChange={(e) =>
                    setForm({ ...form, pickup_address: e.target.value })
                  }
                  placeholder="Demo address, Pune"
                />
              </label>

              <label>
                Emergency type
                <select
                  value={form.emergency_type}
                  onChange={(e) =>
                    setForm({ ...form, emergency_type: e.target.value })
                  }
                >
                  <option>Medical emergency</option>
                  <option>Road accident</option>
                  <option>Cardiac emergency</option>
                  <option>Other</option>
                </select>
              </label>

              <label>
                Priority
                <select
                  value={form.priority}
                  onChange={(e) =>
                    setForm({ ...form, priority: e.target.value })
                  }
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </label>

              <label>
                Notes (optional)
                <textarea
                  maxLength={500}
                  value={form.notes}
                  onChange={(e) =>
                    setForm({ ...form, notes: e.target.value })
                  }
                  placeholder="Fictional test notes"
                />
              </label>

              <div className="form-warning">
                <ShieldAlert size={16} />
                Do not enter real patient or emergency information.
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  className="primary-button"
                  disabled={saving}
                >
                  {saving ? "Saving…" : "Save test request"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
