
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  Search,
  ShieldAlert,
  Siren,
  X,
  Trash2,
} from "lucide-react";

import {
  createAmbulance,
  createRequest,
  deleteAmbulance,
  EmergencyRequest,
  getAmbulances,
  getHealth,
  getHospitals,
  getOverview,
  getRequests,
  Hospital,
  Metrics,
  Ambulance as AmbulanceType,
  AmbulanceCreatePayload,
  AmbulanceStatus,
  updateAmbulanceStatus,
} from "../lib/api";

const emptyMetrics: Metrics = {
  total_ambulances: 0,
  available_ambulances: 0,
  active_hospitals: 0,
  active_requests: 0,
};

type Section = "overview" | "ambulances" | "hospitals" | "map";

const statusOptions: AmbulanceStatus[] = [
  "available",
  "busy",
  "offline",
  "maintenance",
];

const initialEmergencyForm = {
  caller_name: "",
  contact_number: "",
  pickup_address: "",
  emergency_type: "Medical emergency",
  priority: "high",
  notes: "",
};

const initialAmbulanceForm: AmbulanceCreatePayload = {
  vehicle_code: "",
  operator_name: "",
  vehicle_type: "BLS",
  status: "available",
  last_known_address: "",
};

export default function Home() {
  const [metrics, setMetrics] = useState<Metrics>(emptyMetrics);
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [ambulances, setAmbulances] = useState<AmbulanceType[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);

  const [activeSection, setActiveSection] = useState<Section>("overview");

  const [apiStatus, setApiStatus] = useState("Checking");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showRequestForm, setShowRequestForm] = useState(false);
  const [showAmbulanceForm, setShowAmbulanceForm] = useState(false);

  const [savingRequest, setSavingRequest] = useState(false);
  const [savingAmbulance, setSavingAmbulance] = useState(false);
  const [updatingAmbulanceId, setUpdatingAmbulanceId] = useState("");
  const [deletingAmbulanceId, setDeletingAmbulanceId] = useState("");

  const [requestForm, setRequestForm] = useState(initialEmergencyForm);
  const [ambulanceForm, setAmbulanceForm] =
    useState<AmbulanceCreatePayload>(initialAmbulanceForm);

  const [ambulanceSearch, setAmbulanceSearch] = useState("");
  const [ambulanceFilter, setAmbulanceFilter] = useState("all");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        health,
        overview,
        latestRequests,
        ambulanceRecords,
        hospitalRecords,
      ] = await Promise.all([
        getHealth(),
        getOverview(),
        getRequests(),
        getAmbulances(),
        getHospitals(),
      ]);

      setApiStatus(
        health.status === "ok" && health.database === "connected"
          ? "Connected"
          : "Attention"
      );

      setMetrics(overview.metrics);
      setRequests(latestRequests);
      setAmbulances(ambulanceRecords);
      setHospitals(hospitalRecords);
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

  function clearMessages() {
    setError("");
    setSuccess("");
  }

  async function submitRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSavingRequest(true);
    clearMessages();

    try {
      await createRequest(requestForm);

      setSuccess("Test request saved to the database.");
      setRequestForm(initialEmergencyForm);
      setShowRequestForm(false);

      await loadData();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save the test request."
      );
    } finally {
      setSavingRequest(false);
    }
  }

  async function submitAmbulance(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSavingAmbulance(true);
    clearMessages();

    try {
      const payload: AmbulanceCreatePayload = {
        vehicle_code: ambulanceForm.vehicle_code.trim().toUpperCase(),
        operator_name: ambulanceForm.operator_name.trim(),
        vehicle_type: ambulanceForm.vehicle_type.trim().toUpperCase(),
        status: ambulanceForm.status,
        last_known_address: ambulanceForm.last_known_address?.trim() || "",
      };

      await createAmbulance(payload);

      setSuccess("Demo ambulance registered successfully.");
      setAmbulanceForm(initialAmbulanceForm);
      setShowAmbulanceForm(false);

      await loadData();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not register the ambulance. Check the vehicle code."
      );
    } finally {
      setSavingAmbulance(false);
    }
  }

  async function changeAmbulanceStatus(
    ambulanceId: string,
    newStatus: AmbulanceStatus
  ) {
    setUpdatingAmbulanceId(ambulanceId);
    clearMessages();

    try {
      await updateAmbulanceStatus(ambulanceId, newStatus);
      setSuccess("Ambulance status updated successfully.");
      await loadData();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not update the ambulance status."
      );
    } finally {
      setUpdatingAmbulanceId("");
    }
  }

  // --------------------------------------------------
  // REMOVE AMBULANCE
  // --------------------------------------------------

  async function removeAmbulance(item: AmbulanceType) {
    const confirmed = window.confirm(
      `Are you sure you want to remove ${item.vehicle_code}?\n\n` +
        `Operator: ${item.operator_name}\n\n` +
        "This action permanently deletes this demo vehicle record."
    );

    if (!confirmed) return;

    setDeletingAmbulanceId(item.id);
    clearMessages();

    try {
      const result = await deleteAmbulance(item.id);

      setSuccess(
        result.message || `${item.vehicle_code} removed successfully.`
      );

      await loadData();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : `Could not remove ${item.vehicle_code}.`
      );
    } finally {
      setDeletingAmbulanceId("");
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

  const filteredAmbulances = useMemo(() => {
    const search = ambulanceSearch.trim().toLowerCase();

    return ambulances.filter((item) => {
      const matchesSearch =
        !search ||
        item.vehicle_code.toLowerCase().includes(search) ||
        item.operator_name.toLowerCase().includes(search) ||
        (item.last_known_address || "").toLowerCase().includes(search);

      const matchesStatus =
        ambulanceFilter === "all" || item.status === ambulanceFilter;

      return matchesSearch && matchesStatus;
    });
  }, [ambulances, ambulanceSearch, ambulanceFilter]);

  const fleetCounts = useMemo(
    () => ({
      total: ambulances.length,
      available: ambulances.filter((item) => item.status === "available").length,
      busy: ambulances.filter((item) => item.status === "busy").length,
      offline: ambulances.filter(
        (item) => item.status === "offline" || item.status === "maintenance"
      ).length,
    }),
    [ambulances]
  );

  function getSectionTitle() {
    switch (activeSection) {
      case "ambulances":
        return "Ambulance fleet";
      case "hospitals":
        return "Hospital network";
      case "map":
        return "Live service map";
      default:
        return "Emergency command centre";
    }
  }

  function formatStatus(status: string) {
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  function getStatusClass(status: string) {
    return `status status-${status.toLowerCase()}`;
  }

  function getValue(
    record: Record<string, unknown>,
    keys: string[]
  ): string {
    for (const key of keys) {
      const value = record[key];

      if (value !== undefined && value !== null && value !== "") {
        return String(value);
      }
    }

    return "Not available";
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
                clearMessages();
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

          <p>Demo records only. Not connected to emergency services.</p>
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
              aria-label="Refresh data"
              type="button"
            >
              <RefreshCw size={17} />
            </button>

            <button
              className="icon-button"
              aria-label="Notifications"
              type="button"
            >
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
                    clearMessages();
                    setShowRequestForm(true);
                  }}
                  type="button"
                >
                  <Plus size={18} />
                  Create test emergency request
                </button>

                <button
                  className="secondary-button fleet-quick-button"
                  onClick={() => {
                    clearMessages();
                    setActiveSection("ambulances");
                    setShowAmbulanceForm(true);
                  }}
                  type="button"
                >
                  <Ambulance size={17} />
                  Register demo ambulance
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
                  type="button"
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
          <>
            <div className="section-heading">
              <div>
                <h2>Fleet management</h2>
                <p>Register demo vehicles and manage their availability.</p>
              </div>

              <button
                className="primary-button fleet-add-button"
                type="button"
                onClick={() => {
                  clearMessages();
                  setShowAmbulanceForm(true);
                }}
              >
                <Plus size={17} />
                Register ambulance
              </button>
            </div>

            <div className="fleet-summary">
              <article className="fleet-summary-card">
                <span>Total fleet</span>
                <strong>{loading ? "—" : fleetCounts.total}</strong>
                <small>Registered vehicles</small>
              </article>

              <article className="fleet-summary-card available">
                <span>Available</span>
                <strong>{loading ? "—" : fleetCounts.available}</strong>
                <small>Ready in demo records</small>
              </article>

              <article className="fleet-summary-card busy">
                <span>Busy</span>
                <strong>{loading ? "—" : fleetCounts.busy}</strong>
                <small>Marked as occupied</small>
              </article>

              <article className="fleet-summary-card offline">
                <span>Offline / Maintenance</span>
                <strong>{loading ? "—" : fleetCounts.offline}</strong>
                <small>Not available</small>
              </article>
            </div>

            <section className="panel requests-panel">
              <div className="panel-heading fleet-panel-heading">
                <div>
                  <h2>Registered ambulances</h2>
                  <p>
                    Search vehicles, filter by status, and update availability.
                  </p>
                </div>

                <button
                  className="text-button"
                  onClick={() => void loadData()}
                  type="button"
                >
                  Refresh <RefreshCw size={14} />
                </button>
              </div>

              <div className="fleet-toolbar">
                <div className="fleet-search">
                  <Search size={17} />
                  <input
                    type="search"
                    placeholder="Search code, operator, or location..."
                    value={ambulanceSearch}
                    onChange={(event) =>
                      setAmbulanceSearch(event.target.value)
                    }
                    aria-label="Search ambulances"
                  />
                </div>

                <select
                  className="fleet-filter"
                  value={ambulanceFilter}
                  onChange={(event) => setAmbulanceFilter(event.target.value)}
                  aria-label="Filter ambulances by status"
                >
                  <option value="all">All statuses</option>
                  <option value="available">Available</option>
                  <option value="busy">Busy</option>
                  <option value="offline">Offline</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              </div>

              {loading ? (
                <div className="empty-state">Loading ambulance records…</div>
              ) : filteredAmbulances.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">
                    <Ambulance size={22} />
                  </div>

                  <strong>
                    {ambulances.length === 0
                      ? "No ambulance records found"
                      : "No matching ambulances"}
                  </strong>

                  <span>
                    {ambulances.length === 0
                      ? "Register a demo ambulance to get started."
                      : "Try another search term or status filter."}
                  </span>

                  {ambulances.length === 0 && (
                    <button
                      className="primary-button fleet-empty-button"
                      type="button"
                      onClick={() => setShowAmbulanceForm(true)}
                    >
                      <Plus size={16} />
                      Register ambulance
                    </button>
                  )}
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>AMBULANCE</th>
                        <th>OPERATOR</th>
                        <th>TYPE</th>
                        <th>LAST KNOWN LOCATION</th>
                        <th>STATUS</th>
                        <th>UPDATE STATUS</th>
                        <th>ACTION</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredAmbulances.map((item) => {
                        const isDeleting = deletingAmbulanceId === item.id;
                        const isUpdating = updatingAmbulanceId === item.id;

                        return (
                          <tr key={item.id}>
                            <td>
                              <strong>{item.vehicle_code}</strong>
                              <small>Demo vehicle</small>
                            </td>

                            <td>{item.operator_name}</td>

                            <td>{item.vehicle_type}</td>

                            <td>
                              {item.last_known_address || "Not provided"}
                            </td>

                            <td>
                              <span className={getStatusClass(item.status)}>
                                {formatStatus(item.status)}
                              </span>
                            </td>

                            <td>
                              <select
                                className="fleet-status-select"
                                value={item.status}
                                disabled={isUpdating || isDeleting}
                                onChange={(event) =>
                                  void changeAmbulanceStatus(
                                    item.id,
                                    event.target.value as AmbulanceStatus
                                  )
                                }
                                aria-label={`Update status for ${item.vehicle_code}`}
                              >
                                {statusOptions.map((status) => (
                                  <option key={status} value={status}>
                                    {formatStatus(status)}
                                  </option>
                                ))}
                              </select>

                              {isUpdating && (
                                <small className="fleet-updating">
                                  Updating…
                                </small>
                              )}
                            </td>

                            <td>
                              <button
                                type="button"
                                disabled={
                                  isDeleting ||
                                  isUpdating ||
                                  item.is_demo === false
                                }
                                onClick={() => void removeAmbulance(item)}
                                aria-label={`Remove ${item.vehicle_code}`}
                                title={
                                  item.is_demo === false
                                    ? "Only demo vehicles can be removed"
                                    : `Remove ${item.vehicle_code}`
                                }
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "6px",
                                  padding: "8px 11px",
                                  border: "1px solid #fecaca",
                                  borderRadius: "8px",
                                  background: "#fff1f2",
                                  color: "#be123c",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                  cursor:
                                    isDeleting || isUpdating ||
                                    item.is_demo === false
                                      ? "not-allowed"
                                      : "pointer",
                                  opacity:
                                    isDeleting || isUpdating ||
                                    item.is_demo === false
                                      ? 0.6
                                      : 1,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {isDeleting ? (
                                  <>
                                    <RefreshCw size={14} />
                                    Removing…
                                  </>
                                ) : (
                                  <>
                                    <Trash2 size={14} />
                                    Remove
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="fleet-table-footer">
                Showing {filteredAmbulances.length} of {ambulances.length}{" "}
                ambulances
              </div>
            </section>

            <div className="fleet-safety-note">
              <ShieldAlert size={18} />
              <span>
                Fleet records are demonstration data. Status updates do not
                dispatch vehicles or communicate with ambulance operators.
                Removal permanently deletes a demo vehicle record.
              </span>
            </div>
          </>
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
                type="button"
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
                    {hospitals.map((item, index) => {
                      const record = item as unknown as Record<
                        string,
                        unknown
                      >;

                      return (
                        <tr
                          key={getValue(record, ["id", "name"]) + index}
                        >
                          <td>
                            <strong>
                              {getValue(record, ["name", "hospital_name"])}
                            </strong>
                          </td>

                          <td>
                            {getValue(record, ["address", "location"])}
                          </td>

                          <td>
                            {getValue(record, [
                              "capacity",
                              "bed_capacity",
                              "total_beds",
                            ])}
                          </td>

                          <td>
                            <span className="status">
                              {getValue(record, ["status", "is_active"])}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            )}
          </section>
        )}

        {/* LIVE MAP SECTION */}
        {activeSection === "map" && (
          <section className="panel map-panel">
            <div className="panel-heading">
              <div>
                <h2>Pune service area</h2>
                <p>Illustrative prototype map</p>
              </div>

              <span className="tag">Prototype</span>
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
                Schematic only · No GPS or live routing
              </div>
            </div>

            <div className="alert">
              Live GPS tracking and real-time route visualization have not
              been implemented yet.
            </div>
          </section>
        )}

        <footer>
          ResQRoute AI · Phase 1 prototype · Pune, India
          <span>Built for demonstration and development only</span>
        </footer>
      </section>

      {/* EMERGENCY REQUEST MODAL */}
      {showRequestForm && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowRequestForm(false);
            }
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
                onClick={() => setShowRequestForm(false)}
                aria-label="Close"
                type="button"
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
                  value={requestForm.caller_name}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      caller_name: event.target.value,
                    })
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
                  value={requestForm.contact_number}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      contact_number: event.target.value,
                    })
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
                  value={requestForm.pickup_address}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      pickup_address: event.target.value,
                    })
                  }
                  placeholder="Demo address, Pune"
                />
              </label>

              <label>
                Emergency type
                <select
                  value={requestForm.emergency_type}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      emergency_type: event.target.value,
                    })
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
                  value={requestForm.priority}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      priority: event.target.value,
                    })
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
                  value={requestForm.notes}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      notes: event.target.value,
                    })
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
                  onClick={() => setShowRequestForm(false)}
                >
                  Cancel
                </button>

                <button
                  className="primary-button"
                  disabled={savingRequest}
                >
                  {savingRequest ? "Saving…" : "Save test request"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* REGISTER AMBULANCE MODAL */}
      {showAmbulanceForm && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowAmbulanceForm(false);
            }
          }}
        >
          <section className="modal">
            <div className="modal-heading">
              <div>
                <h2>Register demo ambulance</h2>
                <p>Add a fictional vehicle to the prototype fleet.</p>
              </div>

              <button
                className="icon-button"
                onClick={() => setShowAmbulanceForm(false)}
                aria-label="Close"
                type="button"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submitAmbulance} className="request-form">
              <label>
                Vehicle code
                <input
                  required
                  minLength={2}
                  maxLength={30}
                  value={ambulanceForm.vehicle_code}
                  onChange={(event) =>
                    setAmbulanceForm({
                      ...ambulanceForm,
                      vehicle_code: event.target.value.toUpperCase(),
                    })
                  }
                  placeholder="PUN-DEMO-04"
                />
                <small>Must be unique. Example: PUN-DEMO-04</small>
              </label>

              <label>
                Operator name
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={ambulanceForm.operator_name}
                  onChange={(event) =>
                    setAmbulanceForm({
                      ...ambulanceForm,
                      operator_name: event.target.value,
                    })
                  }
                  placeholder="Demo Operator"
                />
              </label>

              <label>
                Vehicle type
                <select
                  value={ambulanceForm.vehicle_type}
                  onChange={(event) =>
                    setAmbulanceForm({
                      ...ambulanceForm,
                      vehicle_type: event.target.value,
                    })
                  }
                >
                  <option value="BLS">BLS</option>
                  <option value="ALS">ALS</option>
                  <option value="Patient Transport">Patient Transport</option>
                  <option value="Other">Other</option>
                </select>
              </label>

              <label>
                Initial status
                <select
                  value={ambulanceForm.status}
                  onChange={(event) =>
                    setAmbulanceForm({
                      ...ambulanceForm,
                      status: event.target.value as AmbulanceStatus,
                    })
                  }
                >
                  <option value="available">Available</option>
                  <option value="busy">Busy</option>
                  <option value="offline">Offline</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              </label>

              <label>
                Last known address
                <input
                  maxLength={300}
                  value={ambulanceForm.last_known_address || ""}
                  onChange={(event) =>
                    setAmbulanceForm({
                      ...ambulanceForm,
                      last_known_address: event.target.value,
                    })
                  }
                  placeholder="Example: Shivajinagar, Pune"
                />
              </label>

              <div className="form-warning">
                <ShieldAlert size={16} />
                This creates a demo record only. Do not enter real operator or
                vehicle information.
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowAmbulanceForm(false)}
                >
                  Cancel
                </button>

                <button
                  className="primary-button"
                  disabled={savingAmbulance}
                >
                  {savingAmbulance ? "Registering…" : "Register ambulance"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
