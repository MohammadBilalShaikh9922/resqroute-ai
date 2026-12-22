
"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";

import {
  Activity,
  Ambulance as AmbulanceIcon,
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
  Pencil,
  Trash2,
  X,
  Menu,
  Settings,
} from "lucide-react";

import DriverDashboard from "../components/DriverDashboard";
import InstallAppButton from "../components/InstallAppButton";
import MobileAppShell from "../components/MobileAppShell";

import {
  createAmbulance,
  updateAmbulance,
  deleteAmbulance,
  getAmbulances,
  createHospital,
  updateHospital,
  deleteHospital,
  getHospitals,
  createRequest,
  updateRequest,
  deleteRequest,
  getHealth,
  getOverview,
  getRequests,
  type EmergencyRequest,
  type Metrics,
} from "../lib/api";

const PuneMap = dynamic(() => import("../components/PuneMap"), {
  ssr: false,
  loading: () => (
    <div className="resqroute-map-empty">
      Loading interactive Pune map…
    </div>
  ),
});

const AdminLiveTrackingMap = dynamic(
  () => import("../components/AdminLiveTrackingMap"),
  {
    ssr: false,
    loading: () => (
      <div className="resqroute-map-empty">
        Loading live tracking dashboard…
      </div>
    ),
  }
);

const NearestFinder = dynamic(
  () => import("../components/NearestFinder"),
  {
    ssr: false,
    loading: () => (
      <div className="empty-state">
        Loading nearest ambulance and hospital finder…
      </div>
    ),
  }
);

const emptyMetrics: Metrics = {
  total_ambulances: 0,
  available_ambulances: 0,
  active_hospitals: 0,
  active_requests: 0,
};

type AmbulanceRecord = Awaited<ReturnType<typeof getAmbulances>>[number];
type HospitalRecord = Awaited<ReturnType<typeof getHospitals>>[number];

type Section =
  | "overview"
  | "ambulances"
  | "hospitals"
  | "requests"
  | "nearest"
  | "map"
  | "driver";

type EditorKind = "ambulance" | "hospital" | "request";

type EditorState = {
  kind: EditorKind;
  id?: string;
};

type FormValues = Record<string, string | boolean>;

const emptyRequestForm: FormValues = {
  caller_name: "",
  contact_number: "",
  pickup_address: "",
  emergency_type: "Medical emergency",
  priority: "high",
  notes: "",
  latitude: "",
  longitude: "",
};

const emptyAmbulanceForm: FormValues = {
  vehicle_code: "",
  operator_name: "",
  vehicle_type: "BLS",
  status: "available",
  last_known_address: "",
  latitude: "",
  longitude: "",
};

const emptyHospitalForm: FormValues = {
  name: "",
  address: "",
  phone: "",
  emergency_capacity: "0",
  latitude: "",
  longitude: "",
  is_active: true,
  specialties: "general",
};

function asNumber(value: string | boolean | undefined): number | null {
  if (value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "Not available";
  }
  return String(value);
}

function isDemoRecord(record: { is_demo?: boolean }): boolean {
  return record.is_demo !== false;
}

export default function Home() {
  const [appModeChecked, setAppModeChecked] = useState(false);
  const [isInstalledApp, setIsInstalledApp] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & {
        standalone?: boolean;
      }).standalone === true;

    setIsInstalledApp(standalone);
    setAppModeChecked(true);
  }, []);
  const [metrics, setMetrics] = useState<Metrics>(emptyMetrics);
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [ambulances, setAmbulances] = useState<AmbulanceRecord[]>([]);
  const [hospitals, setHospitals] = useState<HospitalRecord[]>([]);

  const [activeSection, setActiveSection] = useState<Section>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [apiStatus, setApiStatus] = useState("Checking");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editor, setEditor] = useState<EditorState | null>(null);
  const [form, setForm] = useState<FormValues>({});
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: EditorKind;
    id: string;
    label: string;
  } | null>(null);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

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
        e instanceof Error ? e.message : "Could not load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openCreate(kind: EditorKind) {
    const defaults =
      kind === "ambulance"
        ? emptyAmbulanceForm
        : kind === "hospital"
          ? emptyHospitalForm
          : emptyRequestForm;

    setForm({ ...defaults });
    setEditor({ kind });
    setError("");
    setSuccess("");
  }

  function openEdit(kind: EditorKind, record: Record<string, any>) {
    if (!isDemoRecord(record)) {
      setError("Only demonstration records can be edited.");
      return;
    }

    let values: FormValues;

    if (kind === "ambulance") {
      values = {
        vehicle_code: record.vehicle_code ?? "",
        operator_name: record.operator_name ?? "",
        vehicle_type: record.vehicle_type ?? "BLS",
        status: record.status ?? "available",
        last_known_address: record.last_known_address ?? "",
        latitude: record.latitude ?? "",
        longitude: record.longitude ?? "",
      };
    } else if (kind === "hospital") {
      values = {
        name: record.name ?? "",
        address: record.address ?? "",
        phone: record.phone ?? "",
        emergency_capacity: String(record.emergency_capacity ?? 0),
        latitude: record.latitude ?? "",
        longitude: record.longitude ?? "",
        is_active: record.is_active !== false,
        specialties: Array.isArray(record.specialties)
          ? record.specialties.join(",")
          : "general",
      };
    } else {
      values = {
        caller_name: record.caller_name ?? "",
        contact_number: record.contact_number ?? "",
        pickup_address: record.pickup_address ?? "",
        emergency_type: record.emergency_type ?? "Medical emergency",
        priority: record.priority ?? "high",
        notes: record.notes ?? "",
        latitude: record.latitude ?? "",
        longitude: record.longitude ?? "",
      };
    }

    setForm(values);
    setEditor({ kind, id: String(record.id) });
    setError("");
    setSuccess("");
  }

  function closeEditor() {
    if (saving) return;
    setEditor(null);
    setForm({});
  }

  function updateField(field: string, value: string | boolean) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function saveEditor(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      if (editor.kind === "ambulance") {
        const payload = {
          vehicle_code: String(form.vehicle_code ?? "").trim(),
          operator_name: String(form.operator_name ?? "").trim(),
          vehicle_type: String(form.vehicle_type ?? "BLS"),
          status: String(form.status ?? "available"),
          last_known_address: String(form.last_known_address ?? "").trim(),
          latitude: asNumber(form.latitude as string),
          longitude: asNumber(form.longitude as string),
        };

        if (editor.id) {
          await updateAmbulance(
            editor.id,
            payload as Parameters<typeof updateAmbulance>[1]
          );
          setSuccess("Demonstration ambulance updated successfully.");
        } else {
          await createAmbulance(
            payload as Parameters<typeof createAmbulance>[0]
          );
          setSuccess("Demonstration ambulance created successfully.");
        }
      }

      if (editor.kind === "hospital") {
        const specialties = String(form.specialties ?? "general")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);

        const payload = {
          name: String(form.name ?? "").trim(),
          address: String(form.address ?? "").trim(),
          phone: String(form.phone ?? "").trim() || null,
          emergency_capacity: Number(form.emergency_capacity ?? 0),
          latitude: asNumber(form.latitude as string),
          longitude: asNumber(form.longitude as string),
          is_active: Boolean(form.is_active),
          specialties,
        };

        if (editor.id) {
          await updateHospital(
            editor.id,
            payload as Parameters<typeof updateHospital>[1]
          );
          setSuccess("Demonstration hospital updated successfully.");
        } else {
          await createHospital(
            payload as Parameters<typeof createHospital>[0]
          );
          setSuccess("Demonstration hospital created successfully.");
        }
      }

      if (editor.kind === "request") {
        const payload = {
          caller_name: String(form.caller_name ?? "").trim(),
          contact_number: String(form.contact_number ?? "").trim(),
          pickup_address: String(form.pickup_address ?? "").trim(),
          emergency_type: String(form.emergency_type ?? "Medical emergency"),
          priority: String(form.priority ?? "high"),
          notes: String(form.notes ?? "").trim(),
          latitude: asNumber(form.latitude as string),
          longitude: asNumber(form.longitude as string),
        };

        if (editor.id) {
          await updateRequest(
            editor.id,
            payload as Parameters<typeof updateRequest>[1]
          );
          setSuccess("Demonstration request updated successfully.");
        } else {
          await createRequest(
            payload as Parameters<typeof createRequest>[0]
          );
          setSuccess("Demonstration request created successfully.");
        }
      }

      setEditor(null);
      setForm({});
      await loadData();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save this record."
      );
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      if (deleteTarget.kind === "ambulance") {
        await deleteAmbulance(deleteTarget.id);
        setSuccess("Demonstration ambulance deleted successfully.");
      } else if (deleteTarget.kind === "hospital") {
        await deleteHospital(deleteTarget.id);
        setSuccess("Demonstration hospital deleted successfully.");
      } else {
        await deleteRequest(deleteTarget.id);
        setSuccess("Demonstration request deleted successfully.");
      }

      setDeleteTarget(null);
      await loadData();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not delete this record."
      );
    } finally {
      setSaving(false);
    }
  }

  function requestDelete(
    kind: EditorKind,
    record: Record<string, any>,
    label: string
  ) {
    if (!isDemoRecord(record)) {
      setError("Only demonstration records can be deleted.");
      return;
    }

    setError("");
    setSuccess("");
    setDeleteTarget({
      kind,
      id: String(record.id),
      label,
    });
  }

  const cards = [
    {
      label: "Total ambulances",
      value: metrics.total_ambulances,
      detail: "Registered in database",
      icon: AmbulanceIcon,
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
    {
      id: "ambulances" as Section,
      label: "Ambulance fleet",
      icon: AmbulanceIcon,
    },
    { id: "hospitals" as Section, label: "Hospitals", icon: Building2 },
    { id: "requests" as Section, label: "Test requests", icon: Siren },
    { id: "nearest" as Section, label: "Find nearest", icon: MapPin },
    { id: "map" as Section, label: "Map prototype", icon: MapPin },
    {
      id: "driver" as Section,
      label: "Driver Dashboard",
      icon: AmbulanceIcon,
    },
  ];

  function sectionTitle() {
    switch (activeSection) {
      case "ambulances":
        return "Ambulance fleet";
      case "hospitals":
        return "Hospital network";
      case "requests":
        return "Emergency requests";
      case "nearest":
        return "Find nearest ambulance & hospital";
      case "map":
        return "Pune service map";
      case "driver":
        return "Driver Dashboard";
      default:
        return "Emergency command centre";
    }
  }

  function changeSection(section: Section) {
    setActiveSection(section);
    setError("");
    setSuccess("");
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function recordActions(
    kind: EditorKind,
    record: Record<string, any>,
    label: string
  ) {
    if (!isDemoRecord(record)) {
      return <span className="status">Read only</span>;
    }

    return (
      <div className="record-actions">
        <button
          type="button"
          className="icon-button"
          title={`Edit ${label}`}
          aria-label={`Edit ${label}`}
          onClick={() => openEdit(kind, record)}
        >
          <Pencil size={15} />
        </button>

        <button
          type="button"
          className="icon-button danger-icon"
          title={`Delete ${label}`}
          aria-label={`Delete ${label}`}
          onClick={() => requestDelete(kind, record, label)}
        >
          <Trash2 size={15} />
        </button>
      </div>
    );
  }

  if (!appModeChecked) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#080b09",
          color: "#55df78",
          fontFamily: "Arial, sans-serif",
        }}
      >
        Loading ResQRoute AI...
      </div>
    );
  }

  if (isInstalledApp) {
    return <MobileAppShell />;
  }

  return (
    <main className="shell">
      {/* MOBILE MENU OVERLAY */}
      {mobileMenuOpen && (
        <button
          type="button"
          className="mobile-menu-overlay"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""}`}
        aria-label="Main navigation"
      >
        <div className="mobile-sidebar-heading">
          <span>Navigation</span>
          <button
            type="button"
            className="mobile-close-button"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
          >
            <X size={22} />
          </button>
        </div>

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

        {navigation.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${activeSection === item.id ? "active" : ""}`}
              onClick={() => changeSection(item.id)}
            >
              <Icon size={18} />
              {item.label}
              {item.id === "map" && <em>Prototype</em>}
            </button>
          );
        })}

        <Link
          href="/admin/drivers"
          className="nav-item management-nav-item"
          onClick={() => setMobileMenuOpen(false)}
        >
          <Settings size={18} />
          Driver Management
          <ArrowUpRight size={14} className="management-arrow" />
        </Link>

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
          <div className="topbar-title">
            <button
              type="button"
              className="mobile-menu-button"
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu size={23} />
            </button>

            <div>
              <div className="eyebrow">
                OPERATIONS / {activeSection.toUpperCase()}
              </div>
              <h1>{sectionTitle()}</h1>
              <p>
                Monitor the prototype coordination network for Pune,
                Maharashtra.
              </p>
            </div>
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
          
            <InstallAppButton />
          
            <button
              type="button"
              className="icon-button"
              onClick={() => void loadData()}
              aria-label="Refresh dashboard"
              disabled={loading}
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
                  <span className="tag">Map prototype</span>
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
                    <p>Manage fictional demonstration records</p>
                  </div>
                  <div className="action-icon">
                    <ArrowUpRight size={18} />
                  </div>
                </div>

                <button
                  type="button"
                  className="primary-button"
                  onClick={() => openCreate("request")}
                >
                  <Plus size={18} />
                  Create test emergency request
                </button>

                <div className="action-info">
                  <Clock3 size={17} />
                  <div>
                    <strong>Request workflow</strong>
                    <span>
                      Requests are stored for demonstration. No ambulance is
                      automatically dispatched.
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
                        : "Check the backend service and database connection."}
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
                  type="button"
                  className="text-button"
                  onClick={() => changeSection("requests")}
                >
                  Manage requests <ArrowUpRight size={14} />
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
                      </tr>
                    </thead>
                    <tbody>
                      {requests.slice(0, 8).map((item) => (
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
                            {new Date(item.created_at).toLocaleString("en-IN", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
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
          <section className="panel requests-panel">
            <div className="panel-heading fleet-panel-heading">
              <div>
                <h2>Registered ambulances</h2>
                <p>
                  {ambulances.length} records · Only demonstration records can
                  be changed
                </p>
              </div>
              <button
                type="button"
                className="primary-button fleet-add-button"
                onClick={() => openCreate("ambulance")}
              >
                <Plus size={16} /> Add ambulance
              </button>
            </div>

            {loading ? (
              <div className="empty-state">Loading ambulance records…</div>
            ) : ambulances.length === 0 ? (
              <div className="empty-state">
                <AmbulanceIcon size={24} />
                <strong>No ambulance records found</strong>
                <span>Add a fictional ambulance record to begin.</span>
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
                          <strong>{item.vehicle_code}</strong>
                          <small>
                            {item.is_demo === false
                              ? "Non-demo record"
                              : "Demo record"}
                          </small>
                        </td>
                        <td>{displayValue(item.operator_name)}</td>
                        <td>{displayValue(item.vehicle_type)}</td>
                        <td>{displayValue(item.last_known_address)}</td>
                        <td>
                          <span className={`status status-${item.status}`}>
                            {item.status}
                          </span>
                        </td>
                        <td>
                          {recordActions("ambulance", item, item.vehicle_code)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* HOSPITALS */}
        {activeSection === "hospitals" && (
          <section className="panel requests-panel">
            <div className="panel-heading fleet-panel-heading">
              <div>
                <h2>Registered hospitals</h2>
                <p>
                  {hospitals.length} records · Stored capacity is demonstration
                  data, not live availability
                </p>
              </div>
              <button
                type="button"
                className="primary-button fleet-add-button"
                onClick={() => openCreate("hospital")}
              >
                <Plus size={16} /> Add hospital
              </button>
            </div>

            {loading ? (
              <div className="empty-state">Loading hospital records…</div>
            ) : hospitals.length === 0 ? (
              <div className="empty-state">
                <Building2 size={24} />
                <strong>No hospital records found</strong>
                <span>Add a fictional hospital record to begin.</span>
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
                      <th>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hospitals.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.name}</strong>
                          <small>
                            {item.is_demo === false
                              ? "Non-demo record"
                              : "Demo record"}
                          </small>
                        </td>
                        <td>{displayValue(item.address)}</td>
                        <td>{displayValue(item.emergency_capacity)}</td>
                        <td>
                          <span className="status">
                            {item.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td>{recordActions("hospital", item, item.name)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* EMERGENCY REQUESTS */}
        {activeSection === "requests" && (
          <section className="panel requests-panel">
            <div className="panel-heading fleet-panel-heading">
              <div>
                <h2>Demonstration emergency requests</h2>
                <p>
                  Editing request details does not change status or create an
                  ambulance assignment
                </p>
              </div>
              <button
                type="button"
                className="primary-button fleet-add-button"
                onClick={() => openCreate("request")}
              >
                <Plus size={16} /> Add test request
              </button>
            </div>

            {loading ? (
              <div className="empty-state">Loading request records…</div>
            ) : requests.length === 0 ? (
              <div className="empty-state">
                <Siren size={24} />
                <strong>No requests found</strong>
                <span>Create a fictional test request to begin.</span>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>REQUEST</th>
                      <th>CONTACT</th>
                      <th>TYPE</th>
                      <th>PRIORITY</th>
                      <th>STATUS</th>
                      <th>CREATED</th>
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
                        <td>{item.contact_number}</td>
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
                          {new Date(item.created_at).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </td>
                        <td>
                          {recordActions(
                            "request",
                            item as unknown as Record<string, any>,
                            item.caller_name
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* FIND NEAREST */}
        {activeSection === "nearest" && <NearestFinder />}

        {/* MAP */}
        {activeSection === "map" && (
          <section className="panel map-panel">
            <div className="panel-heading">
              <div>
                <h2>Pune service area</h2>
                <p>
                  Demonstration ambulance locations and driver GPS updates
                </p>
              </div>
              <span className="tag">Map prototype</span>
            </div>

            <AdminLiveTrackingMap
              ambulances={ambulances}
              hospitals={hospitals}
            />

            <div className="alert">
              GPS positions represent driver-device updates received by the
              backend. They are not independently verified ambulance positions.
              Road routes and estimated durations do not include live traffic.
              This prototype does not perform real emergency dispatch.
            </div>
          </section>
        )}

        {/* DRIVER DASHBOARD */}
        {activeSection === "driver" && <DriverDashboard />}

        {/* DEVELOPER FOOTER */}
        <footer className="site-footer">
          <div className="footer-brand">
            <AmbulanceIcon size={19} />
            <strong>ResQRoute AI</strong>
          </div>

          <p className="footer-credit">
            Designed &amp; Developed by{" "}
            <strong>Mohammad Bilal Shaikh</strong>
          </p>

          <p className="footer-description">
            Smart Ambulance Coordination &amp; Routing Simulation
          </p>

          <div className="footer-bottom">
            <span>© 2026 ResQRoute AI. All rights reserved.</span>
            <span>
              Academic Research &amp; Demonstration Prototype · Pune, India
            </span>
          </div>
        </footer>

        {/* CREATE / EDIT MODAL */}
        {editor && (
          <div
            className="modal-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeEditor();
            }}
          >
            <section className="modal">
              <div className="modal-heading">
                <div>
                  <h2>
                    {editor.id ? "Edit" : "Add"}{" "}
                    {editor.kind === "ambulance"
                      ? "ambulance"
                      : editor.kind === "hospital"
                        ? "hospital"
                        : "test request"}
                  </h2>
                  <p>Use fictional demonstration information only.</p>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  onClick={closeEditor}
                  aria-label="Close dialog"
                  disabled={saving}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={saveEditor} className="request-form">
                {editor.kind === "ambulance" && (
                  <>
                    <label>
                      Vehicle code
                      <input
                        required
                        maxLength={40}
                        value={String(form.vehicle_code ?? "")}
                        onChange={(e) =>
                          updateField("vehicle_code", e.target.value)
                        }
                        placeholder="PUN-DEMO-04"
                      />
                    </label>

                    <label>
                      Operator name
                      <input
                        required
                        maxLength={100}
                        value={String(form.operator_name ?? "")}
                        onChange={(e) =>
                          updateField("operator_name", e.target.value)
                        }
                        placeholder="Demo Operator"
                      />
                    </label>

                    <label>
                      Vehicle type
                      <select
                        value={String(form.vehicle_type ?? "BLS")}
                        onChange={(e) =>
                          updateField("vehicle_type", e.target.value)
                        }
                      >
                        <option value="BLS">BLS</option>
                        <option value="ALS">ALS</option>
                        <option value="Patient Transport">
                          Patient Transport
                        </option>
                      </select>
                    </label>

                    <label>
                      Status
                      <select
                        value={String(form.status ?? "available")}
                        onChange={(e) =>
                          updateField("status", e.target.value)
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
                        required
                        maxLength={300}
                        value={String(form.last_known_address ?? "")}
                        onChange={(e) =>
                          updateField("last_known_address", e.target.value)
                        }
                        placeholder="Demo location, Pune"
                      />
                    </label>

                    <label>
                      Latitude (optional)
                      <input
                        type="number"
                        step="any"
                        value={String(form.latitude ?? "")}
                        onChange={(e) =>
                          updateField("latitude", e.target.value)
                        }
                        placeholder="18.5308"
                      />
                    </label>

                    <label>
                      Longitude (optional)
                      <input
                        type="number"
                        step="any"
                        value={String(form.longitude ?? "")}
                        onChange={(e) =>
                          updateField("longitude", e.target.value)
                        }
                        placeholder="73.8475"
                      />
                    </label>
                  </>
                )}

                {editor.kind === "hospital" && (
                  <>
                    <label>
                      Hospital name
                      <input
                        required
                        maxLength={200}
                        value={String(form.name ?? "")}
                        onChange={(e) => updateField("name", e.target.value)}
                        placeholder="Demo Hospital"
                      />
                    </label>

                    <label>
                      Address
                      <input
                        required
                        maxLength={300}
                        value={String(form.address ?? "")}
                        onChange={(e) => updateField("address", e.target.value)}
                        placeholder="Demo address, Pune"
                      />
                    </label>

                    <label>
                      Phone (optional)
                      <input
                        maxLength={30}
                        value={String(form.phone ?? "")}
                        onChange={(e) => updateField("phone", e.target.value)}
                        placeholder="0000000000"
                      />
                    </label>

                    <label>
                      Recorded emergency capacity
                      <input
                        required
                        type="number"
                        min="0"
                        value={String(form.emergency_capacity ?? "0")}
                        onChange={(e) =>
                          updateField("emergency_capacity", e.target.value)
                        }
                      />
                      <small>
                        This is a stored demonstration value, not live bed
                        availability.
                      </small>
                    </label>

                    <label>
                      Latitude (optional)
                      <input
                        type="number"
                        step="any"
                        value={String(form.latitude ?? "")}
                        onChange={(e) =>
                          updateField("latitude", e.target.value)
                        }
                      />
                    </label>

                    <label>
                      Longitude (optional)
                      <input
                        type="number"
                        step="any"
                        value={String(form.longitude ?? "")}
                        onChange={(e) =>
                          updateField("longitude", e.target.value)
                        }
                      />
                    </label>

                    <label>
                      Specialties
                      <input
                        value={String(form.specialties ?? "general")}
                        onChange={(e) =>
                          updateField("specialties", e.target.value)
                        }
                        placeholder="general, maternity"
                      />
                      <small>
                        Use comma-separated values such as general, trauma,
                        cardiology, maternity or primary_care.
                      </small>
                    </label>

                    <label>
                      Record status
                      <select
                        value={form.is_active ? "active" : "inactive"}
                        onChange={(e) =>
                          updateField(
                            "is_active",
                            e.target.value === "active"
                          )
                        }
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </label>
                  </>
                )}

                {editor.kind === "request" && (
                  <>
                    <label>
                      Caller name
                      <input
                        required
                        minLength={2}
                        maxLength={100}
                        value={String(form.caller_name ?? "")}
                        onChange={(e) =>
                          updateField("caller_name", e.target.value)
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
                        value={String(form.contact_number ?? "")}
                        onChange={(e) =>
                          updateField("contact_number", e.target.value)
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
                        value={String(form.pickup_address ?? "")}
                        onChange={(e) =>
                          updateField("pickup_address", e.target.value)
                        }
                        placeholder="Demo address, Pune"
                      />
                    </label>

                    <label>
                      Emergency type
                      <select
                        value={String(
                          form.emergency_type ?? "Medical emergency"
                        )}
                        onChange={(e) =>
                          updateField("emergency_type", e.target.value)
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
                        value={String(form.priority ?? "high")}
                        onChange={(e) =>
                          updateField("priority", e.target.value)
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
                        value={String(form.notes ?? "")}
                        onChange={(e) =>
                          updateField("notes", e.target.value)
                        }
                        placeholder="Fictional test notes"
                      />
                    </label>

                    <label>
                      Latitude (optional)
                      <input
                        type="number"
                        step="any"
                        value={String(form.latitude ?? "")}
                        onChange={(e) =>
                          updateField("latitude", e.target.value)
                        }
                      />
                    </label>

                    <label>
                      Longitude (optional)
                      <input
                        type="number"
                        step="any"
                        value={String(form.longitude ?? "")}
                        onChange={(e) =>
                          updateField("longitude", e.target.value)
                        }
                      />
                    </label>
                  </>
                )}

                <div className="form-warning">
                  <ShieldAlert size={16} />
                  Fictional data only. Saving a request does not dispatch an
                  ambulance or create an assignment.
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={closeEditor}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                  <button className="primary-button" disabled={saving}>
                    {saving
                      ? "Saving…"
                      : editor.id
                        ? "Save changes"
                        : "Create record"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {/* DELETE CONFIRMATION */}
        {deleteTarget && (
          <div
            className="modal-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !saving) {
                setDeleteTarget(null);
              }
            }}
          >
            <section className="modal">
              <div className="modal-heading">
                <div>
                  <h2>Confirm deletion</h2>
                  <p>This action cannot be undone.</p>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setDeleteTarget(null)}
                  aria-label="Close confirmation"
                  disabled={saving}
                >
                  <X size={18} />
                </button>
              </div>

              <p
                style={{
                  fontSize: 12,
                  lineHeight: 1.7,
                  color: "#687489",
                }}
              >
                Are you sure you want to delete the demonstration record{" "}
                <strong>{deleteTarget.label}</strong>? Only this selected
                record will be deleted.
              </p>

              <div className="form-warning">
                <ShieldAlert size={16} />
                This does not dispatch an ambulance or modify any assignment.
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setDeleteTarget(null)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="primary-button delete-button"
                  onClick={() => void confirmDelete()}
                  disabled={saving}
                >
                  {saving ? "Deleting…" : "Yes, delete record"}
                </button>
              </div>
            </section>
          </div>
        )}
      </section>
    </main>
  );
}
