
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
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
  X,
  Pencil,
  Trash2,
} from "lucide-react";

import {
  createRequest,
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
  id: string;
  vehicle_code: string;
  operator_name: string;
  vehicle_type: string;
  status: string;
  last_known_address: string;
  latitude: number;
  longitude: number;
  is_demo?: boolean;
};

type HospitalRecord = {
  id: string;
  name: string;
  address: string;
  phone?: string | null;
  emergency_capacity: number;
  latitude: number;
  longitude: number;
  is_active: boolean;
  is_demo?: boolean;
  specialties: string[];
};

type Section = "overview" | "ambulances" | "hospitals" | "map";

type ModalKind = "request" | "ambulance" | "hospital" | null;

type FormValues = Record<string, string>;

const initialRequestForm: FormValues = {
  caller_name: "",
  contact_number: "",
  pickup_address: "",
  emergency_type: "Medical emergency",
  priority: "high",
  notes: "",
  latitude: "",
  longitude: "",
};

const initialAmbulanceForm: FormValues = {
  vehicle_code: "",
  operator_name: "",
  vehicle_type: "BLS",
  status: "available",
  last_known_address: "",
  latitude: "18.5204",
  longitude: "73.8567",
};

const initialHospitalForm: FormValues = {
  name: "",
  address: "",
  phone: "",
  emergency_capacity: "0",
  latitude: "18.5204",
  longitude: "73.8567",
  is_active: "true",
  specialties: "general",
};

async function apiRequest<T>(
  path: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: unknown
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    cache: "no-store",
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    const detail =
      result?.detail ||
      result?.message ||
      `Request failed with status ${response.status}.`;

    throw new Error(
      typeof detail === "string" ? detail : JSON.stringify(detail)
    );
  }

  return result as T;
}

function numberValue(value: string): number {
  const parsed = Number(value);

  if (!Number.isFinite(parsed)) {
    throw new Error("Please enter valid numeric coordinates or capacity.");
  }

  return parsed;
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function displayValue(value: unknown) {
  if (value === null || value === undefined || value === "") {
    return "Not available";
  }

  if (typeof value === "boolean") {
    return value ? "Active" : "Inactive";
  }

  return String(value);
}

export default function Home() {
  const [metrics, setMetrics] = useState<Metrics>(emptyMetrics);
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [ambulances, setAmbulances] = useState<AmbulanceRecord[]>([]);
  const [hospitals, setHospitals] = useState<HospitalRecord[]>([]);

  const [activeSection, setActiveSection] = useState<Section>("overview");

  const [apiStatus, setApiStatus] = useState("Checking");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modalKind, setModalKind] = useState<ModalKind>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formValues, setFormValues] = useState<FormValues>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [health, overview, latest, ambulanceResponse, hospitalResponse] =
        await Promise.all([
          getHealth(),
          getOverview(),
          getRequests(),
          fetch(`${API_BASE}/api/v1/ambulances`, {
            cache: "no-store",
          }),
          fetch(`${API_BASE}/api/v1/hospitals`, {
            cache: "no-store",
          }),
        ]);

      setApiStatus(
        health.status === "ok" && health.database === "connected"
          ? "Connected"
          : "Attention"
      );

      setMetrics(overview.metrics);
      setRequests(latest);

      if (!ambulanceResponse.ok) {
        throw new Error("Could not load ambulance records.");
      }

      if (!hospitalResponse.ok) {
        throw new Error("Could not load hospital records.");
      }

      const ambulanceData = await ambulanceResponse.json();
      const hospitalData = await hospitalResponse.json();

      setAmbulances(Array.isArray(ambulanceData) ? ambulanceData : []);
      setHospitals(Array.isArray(hospitalData) ? hospitalData : []);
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

  function openModal(
    kind: Exclude<ModalKind, null>,
    record?: AmbulanceRecord | HospitalRecord | EmergencyRequest
  ) {
    setError("");
    setSuccess("");
    setEditingId(record?.id ?? null);
    setModalKind(kind);

    if (!record) {
      if (kind === "request") {
        setFormValues({ ...initialRequestForm });
      } else if (kind === "ambulance") {
        setFormValues({ ...initialAmbulanceForm });
      } else {
        setFormValues({ ...initialHospitalForm });
      }

      return;
    }

    if (kind === "ambulance") {
      const item = record as AmbulanceRecord;

      setFormValues({
        vehicle_code: item.vehicle_code || "",
        operator_name: item.operator_name || "",
        vehicle_type: item.vehicle_type || "BLS",
        status: item.status || "available",
        last_known_address: item.last_known_address || "",
        latitude: String(item.latitude ?? ""),
        longitude: String(item.longitude ?? ""),
      });
    }

    if (kind === "hospital") {
      const item = record as HospitalRecord;

      setFormValues({
        name: item.name || "",
        address: item.address || "",
        phone: item.phone || "",
        emergency_capacity: String(item.emergency_capacity ?? 0),
        latitude: String(item.latitude ?? ""),
        longitude: String(item.longitude ?? ""),
        is_active: String(item.is_active),
        specialties: Array.isArray(item.specialties)
          ? item.specialties.join(", ")
          : "",
      });
    }

    if (kind === "request") {
      const item = record as EmergencyRequest;

      setFormValues({
        caller_name: item.caller_name || "",
        contact_number: item.contact_number || "",
        pickup_address: item.pickup_address || "",
        emergency_type: item.emergency_type || "Medical emergency",
        priority: item.priority || "high",
        notes: item.notes || "",
        latitude: String(item.latitude ?? ""),
        longitude: String(item.longitude ?? ""),
      });
    }
  }

  function closeModal() {
    if (saving) return;

    setModalKind(null);
    setEditingId(null);
    setFormValues({});
  }

  function updateField(field: string, value: string) {
    setFormValues((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!modalKind) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      if (modalKind === "ambulance") {
        const payload = {
          vehicle_code: formValues.vehicle_code.trim(),
          operator_name: formValues.operator_name.trim(),
          vehicle_type: formValues.vehicle_type,
          status: formValues.status,
          last_known_address: formValues.last_known_address.trim(),
          latitude: numberValue(formValues.latitude),
          longitude: numberValue(formValues.longitude),
        };

        if (editingId) {
          await apiRequest(
            `/api/v1/ambulances/${editingId}`,
            "PATCH",
            payload
          );
          setSuccess("Demo ambulance updated successfully.");
        } else {
          await apiRequest("/api/v1/ambulances", "POST", payload);
          setSuccess("Demo ambulance created successfully.");
        }
      }

      if (modalKind === "hospital") {
        const specialties = formValues.specialties
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);

        const payload = {
          name: formValues.name.trim(),
          address: formValues.address.trim(),
          phone: formValues.phone.trim() || null,
          emergency_capacity: numberValue(formValues.emergency_capacity),
          latitude: numberValue(formValues.latitude),
          longitude: numberValue(formValues.longitude),
          is_active: formValues.is_active === "true",
          specialties,
        };

        if (editingId) {
          await apiRequest(
            `/api/v1/hospitals/${editingId}`,
            "PATCH",
            payload
          );
          setSuccess("Demo hospital updated successfully.");
        } else {
          await apiRequest("/api/v1/hospitals", "POST", payload);
          setSuccess("Demo hospital created successfully.");
        }
      }

      if (modalKind === "request") {
        const payload = {
          caller_name: formValues.caller_name.trim(),
          contact_number: formValues.contact_number.trim(),
          pickup_address: formValues.pickup_address.trim(),
          emergency_type: formValues.emergency_type,
          priority: formValues.priority,
          notes: formValues.notes.trim(),
          ...(formValues.latitude.trim()
            ? { latitude: numberValue(formValues.latitude) }
            : {}),
          ...(formValues.longitude.trim()
            ? { longitude: numberValue(formValues.longitude) }
            : {}),
        };

        if (editingId) {
          await apiRequest(
            `/api/v1/emergency-requests/${editingId}`,
            "PATCH",
            payload
          );
          setSuccess("Demo emergency request updated successfully.");
        } else {
          await createRequest(payload);
          setSuccess("Demo emergency request created successfully.");
        }
      }

      setModalKind(null);
      setEditingId(null);
      await loadData();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "The operation could not be completed."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteRecord(
    kind: "ambulance" | "hospital" | "request",
    id: string,
    name: string
  ) {
    const confirmed = window.confirm(
      `Delete "${name}" from the demonstration database?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const path =
        kind === "ambulance"
          ? `/api/v1/ambulances/${id}`
          : kind === "hospital"
            ? `/api/v1/hospitals/${id}`
            : `/api/v1/emergency-requests/${id}`;

      await apiRequest(path, "DELETE");

      setSuccess(
        `Demo ${
          kind === "request"
            ? "emergency request"
            : kind
        } deleted successfully.`
      );

      await loadData();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not delete this record."
      );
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
    { id: "overview" as Section, label: "Overview", icon: Activity },
    { id: "ambulances" as Section, label: "Ambulance fleet", icon: Ambulance },
    { id: "hospitals" as Section, label: "Hospitals", icon: Building2 },
    { id: "map" as Section, label: "Live map", icon: MapPin },
  ];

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

  function renderField(
    label: string,
    name: string,
    options?: {
      required?: boolean;
      type?: string;
      placeholder?: string;
      maxLength?: number;
      full?: boolean;
      choices?: { value: string; label: string }[];
      help?: string;
    }
  ) {
    const fieldOptions = options || {};

    return (
      <label
        key={name}
        style={fieldOptions.full ? { gridColumn: "1 / -1" } : undefined}
      >
        {label}

        {fieldOptions.choices ? (
          <select
            required={fieldOptions.required}
            value={formValues[name] ?? ""}
            onChange={(event) => updateField(name, event.target.value)}
          >
            {fieldOptions.choices.map((choice) => (
              <option key={choice.value} value={choice.value}>
                {choice.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            required={fieldOptions.required}
            type={fieldOptions.type || "text"}
            value={formValues[name] ?? ""}
            maxLength={fieldOptions.maxLength}
            placeholder={fieldOptions.placeholder}
            onChange={(event) => updateField(name, event.target.value)}
          />
        )}

        {fieldOptions.help && <small>{fieldOptions.help}</small>}
      </label>
    );
  }

  function renderModalFields() {
    if (modalKind === "ambulance") {
      return (
        <>
          {renderField("Vehicle code", "vehicle_code", {
            required: true,
            placeholder: "PUN-DEMO-04",
          })}

          {renderField("Operator name", "operator_name", {
            required: true,
            placeholder: "Fictional operator",
          })}

          {renderField("Vehicle type", "vehicle_type", {
            required: true,
            choices: [
              { value: "BLS", label: "BLS" },
              { value: "ALS", label: "ALS" },
            ],
          })}

          {renderField("Status", "status", {
            required: true,
            choices: [
              { value: "available", label: "Available" },
              { value: "busy", label: "Busy" },
              { value: "offline", label: "Offline" },
              { value: "maintenance", label: "Maintenance" },
            ],
          })}

          {renderField("Last known address", "last_known_address", {
            required: true,
            full: true,
            placeholder: "Demo location, Pune",
          })}

          {renderField("Latitude", "latitude", {
            required: true,
            type: "number",
            placeholder: "18.5204",
          })}

          {renderField("Longitude", "longitude", {
            required: true,
            type: "number",
            placeholder: "73.8567",
          })}
        </>
      );
    }

    if (modalKind === "hospital") {
      return (
        <>
          {renderField("Hospital name", "name", {
            required: true,
            placeholder: "Demo Hospital",
            full: true,
          })}

          {renderField("Address", "address", {
            required: true,
            placeholder: "Demo address, Pune",
            full: true,
          })}

          {renderField("Phone (optional)", "phone", {
            placeholder: "0000000000",
          })}

          {renderField("Emergency capacity (sample)", "emergency_capacity", {
            required: true,
            type: "number",
            placeholder: "0",
            help: "This is a stored sample value, not live bed availability.",
          })}

          {renderField("Latitude", "latitude", {
            required: true,
            type: "number",
          })}

          {renderField("Longitude", "longitude", {
            required: true,
            type: "number",
          })}

          {renderField("Record status", "is_active", {
            required: true,
            choices: [
              { value: "true", label: "Active" },
              { value: "false", label: "Inactive" },
            ],
          })}

          {renderField("Specialties", "specialties", {
            required: true,
            full: true,
            placeholder: "general, primary_care",
            help:
              "Enter supported values separated by commas. Examples: general, trauma, cardiology, emergency_medicine, neurology, pediatrics, maternity, primary_care.",
          })}
        </>
      );
    }

    if (modalKind === "request") {
      return (
        <>
          {renderField("Caller name (fictional)", "caller_name", {
            required: true,
            placeholder: "Demo User",
          })}

          {renderField("Contact number (fictional)", "contact_number", {
            required: true,
            placeholder: "0000000000",
          })}

          {renderField("Pickup address", "pickup_address", {
            required: true,
            full: true,
            placeholder: "Demo address, Pune",
          })}

          {renderField("Emergency type", "emergency_type", {
            required: true,
            choices: [
              { value: "Medical emergency", label: "Medical emergency" },
              { value: "Road accident", label: "Road accident" },
              { value: "Cardiac emergency", label: "Cardiac emergency" },
              { value: "Other", label: "Other" },
            ],
          })}

          {renderField("Priority", "priority", {
            required: true,
            choices: [
              { value: "critical", label: "Critical" },
              { value: "high", label: "High" },
              { value: "medium", label: "Medium" },
              { value: "low", label: "Low" },
            ],
          })}

          {renderField("Latitude (optional)", "latitude", {
            type: "number",
            placeholder: "18.5204",
          })}

          {renderField("Longitude (optional)", "longitude", {
            type: "number",
            placeholder: "73.8567",
          })}

          <label style={{ gridColumn: "1 / -1" }}>
            Notes (optional)
            <textarea
              maxLength={500}
              value={formValues.notes ?? ""}
              onChange={(event) =>
                updateField("notes", event.target.value)
              }
              placeholder="Fictional test notes"
            />
          </label>
        </>
      );
    }

    return null;
  }

  const modalTitle = modalKind
    ? `${editingId ? "Edit" : "Create"} ${
        modalKind === "request"
          ? "test emergency request"
          : modalKind === "ambulance"
            ? "demo ambulance"
            : "demo hospital"
      }`
    : "";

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
              aria-label="Refresh"
              disabled={loading}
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

        {/* OVERVIEW */}
        {activeSection === "overview" && (
          <>
            <div className="section-heading">
              <div>
                <h2>Network overview</h2>
                <p>Database totals · Pune region</p>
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
                  <span className="tag">Interactive map</span>
                </div>

                <PuneMap
                  ambulances={ambulances}
                  hospitals={hospitals}
                  compact
                />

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
                    <p>Manage demonstration records</p>
                  </div>
                  <div className="action-icon">
                    <ArrowUpRight size={18} />
                  </div>
                </div>

                <button
                  className="primary-button"
                  onClick={() => openModal("request")}
                >
                  <Plus size={18} />
                  Create test emergency request
                </button>

                <button
                  className="secondary-button fleet-quick-button"
                  onClick={() => {
                    setActiveSection("ambulances");
                    openModal("ambulance");
                  }}
                >
                  <Plus size={16} /> Add demo ambulance
                </button>

                <button
                  className="secondary-button fleet-quick-button"
                  onClick={() => {
                    setActiveSection("hospitals");
                    openModal("hospital");
                  }}
                >
                  <Plus size={16} /> Add demo hospital
                </button>

                <div className="action-info">
                  <Clock3 size={17} />
                  <div>
                    <strong>Request workflow</strong>
                    <span>
                      Requests are stored as records. No ambulance is
                      automatically dispatched or assigned.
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
                    Create a fictional test request to verify database
                    integration.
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
                        <th>ACTIONS</th>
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
                          <td>{formatDate(item.created_at)}</td>
                          <td>
                            <div className="record-actions">
                              {item.is_demo !== false && (
                                <>
                                  <button
                                    className="icon-button"
                                    title="Edit request"
                                    aria-label="Edit request"
                                    onClick={() =>
                                      openModal("request", item)
                                    }
                                  >
                                    <Pencil size={14} />
                                  </button>
                                  <button
                                    className="icon-button danger-button"
                                    title="Delete request"
                                    aria-label="Delete request"
                                    onClick={() =>
                                      void deleteRecord(
                                        "request",
                                        item.id,
                                        item.caller_name
                                      )
                                    }
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </>
                              )}
                            </div>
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

        {/* AMBULANCES */}
        {activeSection === "ambulances" && (
          <>
            <div className="section-heading">
              <div>
                <h2>Ambulance fleet management</h2>
                <p>
                  Create, edit and delete demonstration ambulance records.
                </p>
              </div>

              <button
                className="primary-button fleet-add-button"
                onClick={() => openModal("ambulance")}
              >
                <Plus size={17} /> Add ambulance
              </button>
            </div>

            <div className="fleet-safety-note">
              <ShieldAlert size={17} />
              <span>
                These are database records for a prototype. Status and
                location values are not verified live vehicle information.
              </span>
            </div>

            <section className="panel requests-panel">
              <div className="panel-heading">
                <div>
                  <h2>Registered ambulances</h2>
                  <p>{ambulances.length} records in the database</p>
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
                  <span>Add a fictional demo ambulance to get started.</span>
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
                        <th>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ambulances.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{displayValue(item.vehicle_code)}</strong>
                            <small>
                              {item.is_demo ? "Demo record" : "Non-demo record"}
                            </small>
                          </td>
                          <td>{displayValue(item.operator_name)}</td>
                          <td>{displayValue(item.vehicle_type)}</td>
                          <td>{displayValue(item.last_known_address)}</td>
                          <td>
                            <span
                              className={`status status-${item.status}`}
                            >
                              {displayValue(item.status)}
                            </span>
                          </td>
                          <td>
                            <div className="record-actions">
                              {item.is_demo === true ? (
                                <>
                                  <button
                                    className="icon-button"
                                    title="Edit ambulance"
                                    aria-label="Edit ambulance"
                                    onClick={() =>
                                      openModal("ambulance", item)
                                    }
                                  >
                                    <Pencil size={14} />
                                  </button>
                                  <button
                                    className="icon-button danger-button"
                                    title="Delete ambulance"
                                    aria-label="Delete ambulance"
                                    onClick={() =>
                                      void deleteRecord(
                                        "ambulance",
                                        item.id,
                                        item.vehicle_code
                                      )
                                    }
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </>
                              ) : (
                                <small>Read only</small>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="fleet-table-footer">
                Only records explicitly marked as demo can be edited or
                deleted from this dashboard.
              </div>
            </section>
          </>
        )}

        {/* HOSPITALS */}
        {activeSection === "hospitals" && (
          <>
            <div className="section-heading">
              <div>
                <h2>Hospital network management</h2>
                <p>
                  Create, edit and delete demonstration hospital records.
                </p>
              </div>

              <button
                className="primary-button fleet-add-button"
                onClick={() => openModal("hospital")}
              >
                <Plus size={17} /> Add hospital
              </button>
            </div>

            <div className="fleet-safety-note">
              <ShieldAlert size={17} />
              <span>
                Hospital capacity and specialties are stored sample data.
                They do not indicate verified emergency or live bed
                availability.
              </span>
            </div>

            <section className="panel requests-panel">
              <div className="panel-heading">
                <div>
                  <h2>Registered hospitals</h2>
                  <p>{hospitals.length} records in the database</p>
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
                  <span>Add a demo hospital to get started.</span>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>HOSPITAL</th>
                        <th>ADDRESS</th>
                        <th>CAPACITY</th>
                        <th>SPECIALTIES</th>
                        <th>STATUS</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hospitals.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{displayValue(item.name)}</strong>
                            <small>
                              {item.is_demo ? "Demo record" : "Non-demo record"}
                            </small>
                          </td>
                          <td>{displayValue(item.address)}</td>
                          <td>{displayValue(item.emergency_capacity)}</td>
                          <td>
                            {Array.isArray(item.specialties)
                              ? item.specialties.join(", ")
                              : "Not available"}
                          </td>
                          <td>
                            <span
                              className={`status ${
                                item.is_active
                                  ? "status-available"
                                  : "status-offline"
                              }`}
                            >
                              {item.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td>
                            <div className="record-actions">
                              {item.is_demo === true ? (
                                <>
                                  <button
                                    className="icon-button"
                                    title="Edit hospital"
                                    aria-label="Edit hospital"
                                    onClick={() =>
                                      openModal("hospital", item)
                                    }
                                  >
                                    <Pencil size={14} />
                                  </button>
                                  <button
                                    className="icon-button danger-button"
                                    title="Delete hospital"
                                    aria-label="Delete hospital"
                                    onClick={() =>
                                      void deleteRecord(
                                        "hospital",
                                        item.id,
                                        item.name
                                      )
                                    }
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </>
                              ) : (
                                <small>Read only</small>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="fleet-table-footer">
                Only records explicitly marked as demo can be edited or
                deleted from this dashboard.
              </div>
            </section>
          </>
        )}

        {/* MAP */}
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

            <PuneMap ambulances={ambulances} hospitals={hospitals} />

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

      {/* CREATE / EDIT MODAL */}
      {modalKind && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <section className="modal">
            <div className="modal-heading">
              <div>
                <h2>{modalTitle}</h2>
                <p>
                  {editingId
                    ? "Update this demonstration database record."
                    : "Use fictional demonstration information only."}
                </p>
              </div>

              <button
                className="icon-button"
                onClick={closeModal}
                aria-label="Close"
                disabled={saving}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submitForm} className="request-form">
              {renderModalFields()}

              <div className="form-warning">
                <ShieldAlert size={16} />
                Do not enter real patient information, personal contact
                details, or actual emergency information.
              </div>

              {modalKind === "request" && editingId && (
                <div className="form-warning">
                  Request status, dispatch and ambulance assignment cannot
                  be changed through this form.
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button className="primary-button" disabled={saving}>
                  {saving
                    ? "Saving…"
                    : editingId
                      ? "Save changes"
                      : "Create demo record"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
