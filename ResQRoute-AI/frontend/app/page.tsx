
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
  Pencil,
  Power,
  Target,
  Hospital as HospitalIcon,
  Award,
  Star,
  Info,
} from "lucide-react";

import {
  createAmbulance,
  createHospital,
  createRequest,
  deleteAmbulance,
  deleteHospital,
  EmergencyRequest,
  EmergencyMatchingResult,
  EmergencyRequestCreatePayload,
  getAmbulances,
  getEmergencyMatching,
  getHealth,
  getHospitals,
  getOverview,
  getRequests,
  Hospital,
  HospitalCreatePayload,
  HospitalUpdatePayload,
  Metrics,
  Ambulance as AmbulanceType,
  AmbulanceCreatePayload,
  AmbulanceStatus,
  updateAmbulanceStatus,
  updateHospital,
} from "../lib/api";

const emptyMetrics: Metrics = {
  total_ambulances: 0,
  available_ambulances: 0,
  active_hospitals: 0,
  active_requests: 0,
};

type Section = "overview" | "ambulances" | "hospitals" | "map";
type HospitalFilter = "all" | "active" | "inactive";

type HospitalSpecialty =
  | "general"
  | "trauma"
  | "cardiology"
  | "emergency_medicine"
  | "neurology"
  | "pediatrics"
  | "maternity";

const specialtyOptions: { value: HospitalSpecialty; label: string }[] = [
  { value: "general", label: "General medicine" },
  { value: "trauma", label: "Trauma care" },
  { value: "cardiology", label: "Cardiology" },
  { value: "emergency_medicine", label: "Emergency medicine" },
  { value: "neurology", label: "Neurology" },
  { value: "pediatrics", label: "Pediatrics" },
  { value: "maternity", label: "Maternity" },
];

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
  latitude: "",
  longitude: "",
};

const initialAmbulanceForm: AmbulanceCreatePayload = {
  vehicle_code: "",
  operator_name: "",
  vehicle_type: "BLS",
  status: "available",
  last_known_address: "",
};

const initialHospitalForm: HospitalCreatePayload = {
  name: "",
  address: "",
  phone: "",
  emergency_capacity: 0,
  latitude: null,
  longitude: null,
  specialties: ["general"],
};

function formatSpecialty(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatScore(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "N/A";
  }
  return `${value.toFixed(1)}%`;
}

function recommendationClass(value: string | undefined) {
  const normalized = (value || "").toLowerCase();

  if (normalized.includes("strong") || normalized.includes("best")) {
    return "recommendation-strong";
  }

  if (normalized.includes("good")) {
    return "recommendation-good";
  }

  if (normalized.includes("moderate")) {
    return "recommendation-moderate";
  }

  return "recommendation-limited";
}

function ScoreBreakdown({
  title,
  values,
}: {
  title: string;
  values: { label: string; value: number | undefined }[];
}) {
  return (
    <div className="score-breakdown">
      <strong className="score-breakdown-title">{title}</strong>
      {values.map((item) => (
        <div className="score-line" key={item.label}>
          <div className="score-line-heading">
            <span>{item.label}</span>
            <strong>{formatScore(item.value)}</strong>
          </div>
          <div className="score-track">
            <div
              className="score-fill"
              style={{
                width: `${Math.max(0, Math.min(100, item.value ?? 0))}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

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
  const [showHospitalForm, setShowHospitalForm] = useState(false);

  const [savingRequest, setSavingRequest] = useState(false);
  const [savingAmbulance, setSavingAmbulance] = useState(false);
  const [savingHospital, setSavingHospital] = useState(false);

  const [updatingAmbulanceId, setUpdatingAmbulanceId] = useState("");
  const [deletingAmbulanceId, setDeletingAmbulanceId] = useState("");

  const [editingHospitalId, setEditingHospitalId] = useState("");
  const [updatingHospitalId, setUpdatingHospitalId] = useState("");
  const [deletingHospitalId, setDeletingHospitalId] = useState("");

  const [requestForm, setRequestForm] = useState(initialEmergencyForm);
  const [ambulanceForm, setAmbulanceForm] =
    useState<AmbulanceCreatePayload>(initialAmbulanceForm);
  const [hospitalForm, setHospitalForm] =
    useState<HospitalCreatePayload>(initialHospitalForm);

  const [ambulanceSearch, setAmbulanceSearch] = useState("");
  const [ambulanceFilter, setAmbulanceFilter] = useState("all");

  const [hospitalSearch, setHospitalSearch] = useState("");
  const [hospitalFilter, setHospitalFilter] =
    useState<HospitalFilter>("all");

  const [matchingResult, setMatchingResult] =
    useState<EmergencyMatchingResult | null>(null);
  const [matchingRequestId, setMatchingRequestId] = useState("");
  const [matchingLoadingId, setMatchingLoadingId] = useState("");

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
      const hasLatitude = requestForm.latitude.trim() !== "";
      const hasLongitude = requestForm.longitude.trim() !== "";

      if (hasLatitude !== hasLongitude) {
        throw new Error(
          "Enter both pickup coordinates, or leave both empty."
        );
      }

      const latitude = hasLatitude ? Number(requestForm.latitude) : undefined;
      const longitude = hasLongitude
        ? Number(requestForm.longitude)
        : undefined;

      if (
        hasLatitude &&
        (!Number.isFinite(latitude) ||
          latitude! < -90 ||
          latitude! > 90)
      ) {
        throw new Error("Latitude must be between -90 and 90.");
      }

      if (
        hasLongitude &&
        (!Number.isFinite(longitude) ||
          longitude! < -180 ||
          longitude! > 180)
      ) {
        throw new Error("Longitude must be between -180 and 180.");
      }

      const payload: EmergencyRequestCreatePayload = {
        caller_name: requestForm.caller_name.trim(),
        contact_number: requestForm.contact_number.trim(),
        pickup_address: requestForm.pickup_address.trim(),
        emergency_type: requestForm.emergency_type,
        priority: requestForm.priority,
        notes: requestForm.notes.trim(),
        ...(hasLatitude && hasLongitude
          ? { latitude, longitude }
          : {}),
      };

      const createdRequest = await createRequest(payload);

      setSuccess(
        "Test request saved successfully. You can now find matching candidates."
      );
      setRequestForm(initialEmergencyForm);
      setShowRequestForm(false);
      await loadData();

      if (createdRequest?.id) {
        await findMatches(createdRequest.id);
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save the test request."
      );
    } finally {
      setSavingRequest(false);
    }
  }

  async function findMatches(requestId: string) {
    setMatchingLoadingId(requestId);
    setMatchingRequestId(requestId);
    setMatchingResult(null);
    clearMessages();

    try {
      const result = await getEmergencyMatching(requestId);
      setMatchingResult(result);
      setSuccess("Weighted matching recommendations loaded successfully.");
    } catch (e) {
      setMatchingResult(null);
      setError(
        e instanceof Error
          ? e.message
          : "Could not retrieve matching candidates."
      );
    } finally {
      setMatchingLoadingId("");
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

  function openNewHospitalForm() {
    clearMessages();
    setEditingHospitalId("");
    setHospitalForm(initialHospitalForm);
    setShowHospitalForm(true);
  }

  function openEditHospitalForm(hospital: Hospital) {
    if (!hospital.is_demo) {
      setError("Only demonstration hospitals can be edited.");
      return;
    }

    clearMessages();
    setEditingHospitalId(hospital.id);
    setHospitalForm({
      name: hospital.name,
      address: hospital.address,
      phone: hospital.phone || "",
      emergency_capacity: hospital.emergency_capacity,
      latitude: hospital.latitude,
      longitude: hospital.longitude,
      specialties:
        hospital.specialties && hospital.specialties.length > 0
          ? hospital.specialties
          : ["general"],
    });
    setShowHospitalForm(true);
  }

  function closeHospitalForm() {
    setShowHospitalForm(false);
    setEditingHospitalId("");
    setHospitalForm(initialHospitalForm);
  }

  function toggleHospitalSpecialty(specialty: HospitalSpecialty) {
    const current = hospitalForm.specialties || [];

    const updated = current.includes(specialty)
      ? current.filter((item) => item !== specialty)
      : [...current, specialty];

    setHospitalForm({
      ...hospitalForm,
      specialties: updated.length > 0 ? updated : ["general"],
    });
  }

  async function submitHospital(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingHospital(true);
    clearMessages();

    try {
      const hasLatitude =
        hospitalForm.latitude !== null &&
        hospitalForm.latitude !== undefined &&
        String(hospitalForm.latitude).trim() !== "";

      const hasLongitude =
        hospitalForm.longitude !== null &&
        hospitalForm.longitude !== undefined &&
        String(hospitalForm.longitude).trim() !== "";

      if (hasLatitude !== hasLongitude) {
        throw new Error(
          "Please provide both latitude and longitude, or leave both empty."
        );
      }

      const payload: HospitalCreatePayload = {
        name: hospitalForm.name.trim(),
        address: hospitalForm.address.trim(),
        phone: hospitalForm.phone?.trim() || undefined,
        emergency_capacity: Number(hospitalForm.emergency_capacity),
        latitude: hasLatitude ? Number(hospitalForm.latitude) : null,
        longitude: hasLongitude ? Number(hospitalForm.longitude) : null,
        specialties:
          hospitalForm.specialties && hospitalForm.specialties.length > 0
            ? hospitalForm.specialties
            : ["general"],
      };

      if (!payload.name || payload.name.length < 2) {
        throw new Error("Please enter a valid hospital name.");
      }

      if (!payload.address || payload.address.length < 5) {
        throw new Error("Please enter a valid hospital address.");
      }

      if (
        !Number.isInteger(payload.emergency_capacity) ||
        payload.emergency_capacity < 0
      ) {
        throw new Error(
          "Emergency bed capacity must be a valid non-negative number."
        );
      }

      if (
        hasLatitude &&
        (payload.latitude! < -90 || payload.latitude! > 90)
      ) {
        throw new Error("Latitude must be between -90 and 90.");
      }

      if (
        hasLongitude &&
        (payload.longitude! < -180 || payload.longitude! > 180)
      ) {
        throw new Error("Longitude must be between -180 and 180.");
      }

      if (editingHospitalId) {
        const updatePayload: HospitalUpdatePayload = {
          ...payload,
        };

        await updateHospital(editingHospitalId, updatePayload);
        setSuccess("Hospital details updated successfully.");
      } else {
        await createHospital(payload);
        setSuccess("Demo hospital registered successfully.");
      }

      closeHospitalForm();
      await loadData();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save the hospital."
      );
    } finally {
      setSavingHospital(false);
    }
  }

  async function toggleHospitalStatus(hospital: Hospital) {
    if (!hospital.is_demo) {
      setError("Only demonstration hospitals can have their status changed.");
      return;
    }

    const nextStatus = !hospital.is_active;
    const confirmed = window.confirm(
      `Are you sure you want to mark ${hospital.name} as ${
        nextStatus ? "active" : "inactive"
      }?`
    );

    if (!confirmed) return;

    setUpdatingHospitalId(hospital.id);
    clearMessages();

    try {
      await updateHospital(hospital.id, {
        is_active: nextStatus,
      });

      setSuccess(
        `${hospital.name} is now ${nextStatus ? "active" : "inactive"}.`
      );
      await loadData();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not update hospital status."
      );
    } finally {
      setUpdatingHospitalId("");
    }
  }

  async function removeHospital(hospital: Hospital) {
    if (!hospital.is_demo) {
      setError("Only demonstration hospitals can be deleted.");
      return;
    }

    const confirmed = window.confirm(
      `Delete demo hospital "${hospital.name}"?\n\nThis action cannot be undone. If this hospital is linked to other records, the server may prevent deletion.`
    );

    if (!confirmed) return;

    setDeletingHospitalId(hospital.id);
    clearMessages();

    try {
      await deleteHospital(hospital.id);
      setSuccess(`${hospital.name} was deleted from the demo network.`);
      await loadData();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not delete this hospital. It may be linked to other records."
      );
    } finally {
      setDeletingHospitalId("");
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

  async function removeAmbulance(
    ambulanceId: string,
    vehicleCode: string
  ) {
    const confirmed = window.confirm(
      `Are you sure you want to remove demo ambulance ${vehicleCode}? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingAmbulanceId(ambulanceId);
    clearMessages();

    try {
      await deleteAmbulance(ambulanceId);
      setSuccess(`${vehicleCode} was removed from the demo fleet.`);
      await loadData();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not remove this ambulance."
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
    { id: "overview" as Section, label: "Overview", icon: Activity },
    { id: "ambulances" as Section, label: "Ambulance fleet", icon: Ambulance },
    { id: "hospitals" as Section, label: "Hospitals", icon: Building2 },
    { id: "map" as Section, label: "Live map", icon: MapPin },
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

  const hospitalCounts = useMemo(() => {
    const active = hospitals.filter((item) => item.is_active).length;
    const inactive = hospitals.length - active;
    const capacity = hospitals.reduce(
      (total, item) => total + Number(item.emergency_capacity || 0),
      0
    );

    return {
      total: hospitals.length,
      active,
      inactive,
      capacity,
    };
  }, [hospitals]);

  const filteredHospitals = useMemo(() => {
    const search = hospitalSearch.trim().toLowerCase();

    return hospitals.filter((item) => {
      const specialtyText = (item.specialties || []).join(" ").toLowerCase();

      const matchesSearch =
        !search ||
        item.name.toLowerCase().includes(search) ||
        item.address.toLowerCase().includes(search) ||
        (item.phone || "").toLowerCase().includes(search) ||
        specialtyText.includes(search);

      const matchesStatus =
        hospitalFilter === "all" ||
        (hospitalFilter === "active" && item.is_active) ||
        (hospitalFilter === "inactive" && !item.is_active);

      return matchesSearch && matchesStatus;
    });
  }, [hospitals, hospitalSearch, hospitalFilter]);

  function getSectionTitle() {
    switch (activeSection) {
      case "ambulances":
        return "Ambulance fleet";
      case "hospitals":
        return "Hospital network";
      case "map":
        return "Service area map";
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

  function formatDistance(distance: number | null | undefined) {
    if (distance === null || distance === undefined) {
      return "Distance unavailable";
    }
    return `${distance.toFixed(2)} km`;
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
              className={`nav-item ${activeSection === item.id ? "active" : ""}`}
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
                    <p>Test the coordination API</p>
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

                <button
                  className="secondary-button fleet-quick-button"
                  onClick={() => {
                    setActiveSection("hospitals");
                    openNewHospitalForm();
                  }}
                  type="button"
                >
                  <Building2 size={17} />
                  Add demo hospital
                </button>

                <div className="action-info">
                  <Clock3 size={17} />
                  <div>
                    <strong>Request workflow</strong>
                    <span>
                      Requests are saved with pending status. Matching is
                      simulated and does not dispatch an ambulance.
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
                        <th>MATCHING</th>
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
                            <button
                              type="button"
                              className="secondary-button"
                              disabled={matchingLoadingId === item.id}
                              onClick={() => void findMatches(item.id)}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                whiteSpace: "nowrap",
                              }}
                            >
                              <Target size={14} />
                              {matchingLoadingId === item.id
                                ? "Finding…"
                                : "Find matches"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* WEIGHTED MATCHING RESULTS */}
            {matchingResult && (
              <section className="panel requests-panel" id="matching-results">
                <div className="panel-heading">
                  <div>
                    <h2>Weighted matching results</h2>
                    <p>
                      Request ID: {matchingRequestId}
                    </p>
                    <p>
                      Algorithm:{" "}
                      {matchingResult.algorithm || "Weighted matching"}
                    </p>
                  </div>
                  <span className="tag">Simulation only</span>
                </div>

                <div className="notice" style={{ marginBottom: "18px" }}>
                  <ShieldAlert size={18} />
                  <div>
                    <strong>Simulation-only recommendations</strong>
                    <span>
                      Distances are Haversine straight-line estimates, not road
                      distances or ETAs. No dispatch or database changes occur.
                    </span>
                  </div>
                </div>

                <div className="fleet-summary">
                  <article className="fleet-summary-card">
                    <span>Priority</span>
                    <strong style={{ textTransform: "capitalize" }}>
                      {matchingResult.matching_summary.priority}
                    </strong>
                    <small>Request priority</small>
                  </article>
                  <article className="fleet-summary-card available">
                    <span>Available ambulances</span>
                    <strong>
                      {matchingResult.matching_summary.available_demo_ambulances}
                    </strong>
                    <small>
                      {matchingResult.matching_summary.ambulance_candidates_found
                        ? "Candidates found"
                        : "No candidates found"}
                    </small>
                  </article>
                  <article className="fleet-summary-card">
                    <span>Active hospitals</span>
                    <strong>
                      {matchingResult.matching_summary.active_demo_hospitals}
                    </strong>
                    <small>
                      {matchingResult.matching_summary.hospital_candidates_found
                        ? "Candidates found"
                        : "No candidates found"}
                    </small>
                  </article>
                  <article className="fleet-summary-card">
                    <span>Algorithm</span>
                    <strong style={{ fontSize: "14px" }}>
                      {matchingResult.algorithm || "Weighted v2"}
                    </strong>
                    <small>Deterministic scoring</small>
                  </article>
                </div>

                {matchingResult.scoring_policy && (
                  <div className="scoring-policy">
                    <div className="policy-heading">
                      <Info size={17} />
                      <strong>Scoring policy</strong>
                    </div>
                    <div className="policy-grid">
                      <div>
                        <strong>Ambulance weights</strong>
                        <span>
                          Distance{" "}
                          {Math.round(
                            (matchingResult.scoring_policy.ambulance_weights?.distance || 0) *
                              100
                          )}
                          % · Suitability{" "}
                          {Math.round(
                            (matchingResult.scoring_policy.ambulance_weights?.suitability || 0) *
                              100
                          )}
                          % · Availability{" "}
                          {Math.round(
                            (matchingResult.scoring_policy.ambulance_weights?.availability || 0) *
                              100
                          )}
                          %
                        </span>
                      </div>
                      <div>
                        <strong>Hospital weights</strong>
                        <span>
                          Distance{" "}
                          {Math.round(
                            (matchingResult.scoring_policy.hospital_weights?.distance || 0) *
                              100
                          )}
                          % · Specialty{" "}
                          {Math.round(
                            (matchingResult.scoring_policy.hospital_weights?.specialty || 0) *
                              100
                          )}
                          % · Capacity{" "}
                          {Math.round(
                            (matchingResult.scoring_policy.hospital_weights?.capacity || 0) *
                              100
                          )}
                          %
                        </span>
                      </div>
                    </div>
                    <small>
                      Scores are normalized from 0–100. Missing components are
                      omitted and remaining weights are re-normalized.
                    </small>
                  </div>
                )}

                <div className="panel-heading" style={{ marginTop: "28px" }}>
                  <div>
                    <h2>
                      <Ambulance
                        size={19}
                        style={{ display: "inline", marginRight: "8px" }}
                      />
                      Recommended ambulances
                    </h2>
                    <p>
                      Ranked by weighted score, considering distance,
                      suitability and availability.
                    </p>
                  </div>
                </div>

                {matchingResult.ambulance_candidates.length === 0 ? (
                  <div className="empty-state">
                    No available demonstration ambulances were found.
                  </div>
                ) : (
                  <div className="matching-candidate-list">
                    {matchingResult.ambulance_candidates.map((item, index) => (
                      <article className="matching-candidate" key={item.id}>
                        <div className="candidate-topline">
                          <div className="candidate-rank">
                            <span>RANK</span>
                            <strong>#{item.rank ?? index + 1}</strong>
                          </div>

                          <div className="candidate-main">
                            <div className="candidate-name-line">
                              <h3>{item.vehicle_code}</h3>
                              <span
                                className={`recommendation-badge ${recommendationClass(
                                  item.recommendation
                                )}`}
                              >
                                {item.recommendation || "Candidate"}
                              </span>
                            </div>
                            <p>
                              {item.operator_name} · {item.vehicle_type}
                            </p>
                            <p className="candidate-location">
                              <MapPin size={13} />
                              {item.last_known_address || "Location not provided"}
                            </p>
                          </div>

                          <div className="candidate-score">
                            <span>TOTAL SCORE</span>
                            <strong>{formatScore(item.total_score)}</strong>
                          </div>
                        </div>

                        <div className="candidate-meta">
                          <span>
                            <Target size={14} />
                            {formatDistance(item.distance_km)}
                          </span>
                          <span>
                            <CheckCircle2 size={14} />
                            {formatStatus(item.status)}
                          </span>
                          <span>
                            <Award size={14} />
                            Suitability {formatScore(item.suitability_score)}
                          </span>
                        </div>

                        <ScoreBreakdown
                          title="Ambulance score breakdown"
                          values={[
                            {
                              label: "Distance",
                              value: item.score_breakdown?.distance ?? item.distance_score,
                            },
                            {
                              label: "Suitability",
                              value:
                                item.score_breakdown?.suitability ??
                                item.suitability_score,
                            },
                            {
                              label: "Availability",
                              value:
                                item.score_breakdown?.availability ??
                                item.availability_score,
                            },
                          ]}
                        />

                        {item.reasons && item.reasons.length > 0 && (
                          <div className="candidate-reasons">
                            <strong>Why this ambulance was recommended</strong>
                            <ul>
                              {item.reasons.map((reason, reasonIndex) => (
                                <li key={`${item.id}-reason-${reasonIndex}`}>
                                  {reason}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}

                <div className="panel-heading" style={{ marginTop: "30px" }}>
                  <div>
                    <h2>
                      <HospitalIcon
                        size={19}
                        style={{ display: "inline", marginRight: "8px" }}
                      />
                      Recommended hospitals
                    </h2>
                    <p>
                      Ranked by weighted score, considering distance,
                      declared specialties and recorded capacity.
                    </p>
                  </div>
                </div>

                {matchingResult.hospital_candidates.length === 0 ? (
                  <div className="empty-state">
                    No active demonstration hospitals were found.
                  </div>
                ) : (
                  <div className="matching-candidate-list">
                    {matchingResult.hospital_candidates.map((item, index) => (
                      <article className="matching-candidate" key={item.id}>
                        <div className="candidate-topline">
                          <div className="candidate-rank">
                            <span>RANK</span>
                            <strong>#{item.rank ?? index + 1}</strong>
                          </div>

                          <div className="candidate-main">
                            <div className="candidate-name-line">
                              <h3>{item.name}</h3>
                              <span
                                className={`recommendation-badge ${recommendationClass(
                                  item.recommendation
                                )}`}
                              >
                                {item.recommendation || "Candidate"}
                              </span>
                            </div>
                            <p>{item.address}</p>
                            <p className="candidate-location">
                              <MapPin size={13} />
                              {formatDistance(item.distance_km)}
                            </p>
                          </div>

                          <div className="candidate-score">
                            <span>TOTAL SCORE</span>
                            <strong>{formatScore(item.total_score)}</strong>
                          </div>
                        </div>

                        <div className="candidate-meta">
                          <span>
                            <Target size={14} />
                            Distance {formatDistance(item.distance_km)}
                          </span>
                          <span>
                            <Building2 size={14} />
                            Recorded capacity: {item.emergency_capacity}
                          </span>
                          <span>
                            <Star size={14} />
                            Specialty {formatScore(item.specialty_score)}
                          </span>
                        </div>

                        <div className="specialty-tags">
                          <div>
                            <strong>Declared specialties</strong>
                            <div className="tag-list">
                              {(item.specialties || []).length > 0 ? (
                                item.specialties!.map((specialty) => (
                                  <span key={specialty}>
                                    {formatSpecialty(specialty)}
                                  </span>
                                ))
                              ) : (
                                <span>Not specified</span>
                              )}
                            </div>
                          </div>

                          <div>
                            <strong>Matched specialties</strong>
                            <div className="tag-list matched">
                              {(item.matched_specialties || []).length > 0 ? (
                                item.matched_specialties!.map((specialty) => (
                                  <span key={specialty}>
                                    <CheckCircle2 size={12} />
                                    {formatSpecialty(specialty)}
                                  </span>
                                ))
                              ) : (
                                <span>No specialty match returned</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <ScoreBreakdown
                          title="Hospital score breakdown"
                          values={[
                            {
                              label: "Distance",
                              value: item.score_breakdown?.distance ?? item.distance_score,
                            },
                            {
                              label: "Specialty suitability",
                              value:
                                item.score_breakdown?.specialty ??
                                item.specialty_score,
                            },
                            {
                              label: "Recorded capacity",
                              value:
                                item.score_breakdown?.capacity ??
                                item.capacity_score,
                            },
                          ]}
                        />

                        {item.reasons && item.reasons.length > 0 && (
                          <div className="candidate-reasons">
                            <strong>Why this hospital was recommended</strong>
                            <ul>
                              {item.reasons.map((reason, reasonIndex) => (
                                <li key={`${item.id}-reason-${reasonIndex}`}>
                                  {reason}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}

                <div className="scoring-policy" style={{ marginTop: "20px" }}>
                  <div className="policy-heading">
                    <ShieldAlert size={17} />
                    <strong>Important limitations</strong>
                  </div>
                  <ul className="limitations-list">
                    <li>
                      Distances are straight-line estimates, not road distances
                      or travel-time estimates.
                    </li>
                    <li>
                      No live traffic, GPS tracking or ETA integration is
                      available.
                    </li>
                    <li>
                      Hospital specialties are declared demonstration records.
                    </li>
                    <li>
                      Capacity is recorded sample data, not live bed
                      availability.
                    </li>
                    <li>
                      Recommendations do not dispatch ambulances or modify
                      database records.
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  className="secondary-button"
                  style={{ marginTop: "16px" }}
                  onClick={() => {
                    setMatchingResult(null);
                    setMatchingRequestId("");
                  }}
                >
                  <X size={15} />
                  Close matching results
                </button>
              </section>
            )}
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
                        <th>REMOVE</th>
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
                            <td>{item.last_known_address || "Not provided"}</td>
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
                                disabled={isDeleting || isUpdating}
                                onClick={() =>
                                  void removeAmbulance(
                                    item.id,
                                    item.vehicle_code
                                  )
                                }
                                aria-label={`Remove ${item.vehicle_code}`}
                                title={`Remove ${item.vehicle_code}`}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "6px",
                                  padding: "8px 10px",
                                  border: "1px solid #fecaca",
                                  borderRadius: "8px",
                                  background: "#fff1f2",
                                  color: "#be123c",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                  cursor: isDeleting ? "wait" : "pointer",
                                  opacity: isDeleting || isUpdating ? 0.6 : 1,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                <Trash2 size={14} />
                                {isDeleting ? "Removing…" : "Remove"}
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
              </span>
            </div>
          </>
        )}

        {/* HOSPITAL MANAGEMENT SECTION */}
        {activeSection === "hospitals" && (
          <>
            <div className="section-heading">
              <div>
                <h2>Hospital management</h2>
                <p>
                  Register, search, edit, and manage demonstration hospital
                  records.
                </p>
              </div>
              <button
                className="primary-button fleet-add-button"
                type="button"
                onClick={openNewHospitalForm}
              >
                <Plus size={17} />
                Add hospital
              </button>
            </div>

            <div className="fleet-summary">
              <article className="fleet-summary-card">
                <span>Total hospitals</span>
                <strong>{loading ? "—" : hospitalCounts.total}</strong>
                <small>All returned records</small>
              </article>

              <article className="fleet-summary-card available">
                <span>Active hospitals</span>
                <strong>{loading ? "—" : hospitalCounts.active}</strong>
                <small>Active records</small>
              </article>

              <article className="fleet-summary-card offline">
                <span>Inactive hospitals</span>
                <strong>{loading ? "—" : hospitalCounts.inactive}</strong>
                <small>Inactive records</small>
              </article>

              <article className="fleet-summary-card">
                <span>Recorded capacity</span>
                <strong>{loading ? "—" : hospitalCounts.capacity}</strong>
                <small>Combined demo capacity</small>
              </article>
            </div>

            <section className="panel requests-panel">
              <div className="panel-heading fleet-panel-heading">
                <div>
                  <h2>Registered hospitals</h2>
                  <p>
                    Search and manage hospital records stored in Neon
                    PostgreSQL.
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
                    placeholder="Search hospital, address, phone, or specialty..."
                    value={hospitalSearch}
                    onChange={(event) =>
                      setHospitalSearch(event.target.value)
                    }
                    aria-label="Search hospitals"
                  />
                </div>

                <select
                  className="fleet-filter"
                  value={hospitalFilter}
                  onChange={(event) =>
                    setHospitalFilter(event.target.value as HospitalFilter)
                  }
                  aria-label="Filter hospitals by status"
                >
                  <option value="all">All hospitals</option>
                  <option value="active">Active only</option>
                  <option value="inactive">Inactive only</option>
                </select>
              </div>

              {loading ? (
                <div className="empty-state">Loading hospital records…</div>
              ) : filteredHospitals.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">
                    <Building2 size={22} />
                  </div>
                  <strong>
                    {hospitals.length === 0
                      ? "No hospital records found"
                      : "No matching hospitals"}
                  </strong>
                  <span>
                    {hospitals.length === 0
                      ? "Add a fictional hospital to test the registration API."
                      : "Try another search term or status filter."}
                  </span>
                  {hospitals.length === 0 && (
                    <button
                      className="primary-button fleet-empty-button"
                      type="button"
                      onClick={openNewHospitalForm}
                    >
                      <Plus size={16} />
                      Add hospital
                    </button>
                  )}
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>HOSPITAL</th>
                        <th>ADDRESS</th>
                        <th>SPECIALTIES</th>
                        <th>PHONE</th>
                        <th>CAPACITY</th>
                        <th>STATUS</th>
                        <th>MANAGE STATUS</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredHospitals.map((item) => {
                        const isUpdating = updatingHospitalId === item.id;
                        const isDeleting = deletingHospitalId === item.id;
                        const isDemo = item.is_demo === true;

                        return (
                          <tr key={item.id}>
                            <td>
                              <strong>{item.name}</strong>
                              <small>
                                {isDemo ? "Demo hospital" : "Hospital record"}
                              </small>
                            </td>
                            <td>{item.address}</td>
                            <td>
                              <div className="table-specialties">
                                {(item.specialties || []).length > 0
                                  ? item.specialties!.map((specialty) => (
                                      <span key={specialty}>
                                        {formatSpecialty(specialty)}
                                      </span>
                                    ))
                                  : "Not specified"}
                              </div>
                            </td>
                            <td>{item.phone || "Not provided"}</td>
                            <td>{item.emergency_capacity}</td>
                            <td>
                              <span
                                className={
                                  item.is_active
                                    ? "status status-available"
                                    : "status status-offline"
                                }
                              >
                                {item.is_active ? "Active" : "Inactive"}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                disabled={!isDemo || isUpdating || isDeleting}
                                onClick={() =>
                                  void toggleHospitalStatus(item)
                                }
                                title={
                                  isDemo
                                    ? `Mark ${item.name} ${
                                        item.is_active ? "inactive" : "active"
                                      }`
                                    : "Only demo hospitals can be changed"
                                }
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "6px",
                                  padding: "8px 10px",
                                  border: "1px solid #cbd5e1",
                                  borderRadius: "8px",
                                  background: "#f8fafc",
                                  color: "#334155",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                  cursor: isDemo ? "pointer" : "not-allowed",
                                  opacity: isDemo ? 1 : 0.45,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                <Power size={14} />
                                {isUpdating
                                  ? "Updating…"
                                  : item.is_active
                                  ? "Deactivate"
                                  : "Activate"}
                              </button>
                            </td>
                            <td>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "7px",
                                  flexWrap: "wrap",
                                }}
                              >
                                <button
                                  type="button"
                                  disabled={!isDemo || isUpdating || isDeleting}
                                  onClick={() =>
                                    openEditHospitalForm(item)
                                  }
                                  title="Edit hospital"
                                  aria-label={`Edit ${item.name}`}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    padding: "8px 10px",
                                    border: "1px solid #bfdbfe",
                                    borderRadius: "8px",
                                    background: "#eff6ff",
                                    color: "#1d4ed8",
                                    fontSize: "12px",
                                    fontWeight: 600,
                                    cursor: isDemo ? "pointer" : "not-allowed",
                                    opacity: isDemo ? 1 : 0.45,
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  <Pencil size={13} />
                                  Edit
                                </button>

                                <button
                                  type="button"
                                  disabled={!isDemo || isUpdating || isDeleting}
                                  onClick={() => void removeHospital(item)}
                                  title="Delete demo hospital"
                                  aria-label={`Delete ${item.name}`}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    padding: "8px 10px",
                                    border: "1px solid #fecaca",
                                    borderRadius: "8px",
                                    background: "#fff1f2",
                                    color: "#be123c",
                                    fontSize: "12px",
                                    fontWeight: 600,
                                    cursor: isDemo ? "pointer" : "not-allowed",
                                    opacity: isDemo ? 1 : 0.45,
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  <Trash2 size={13} />
                                  {isDeleting ? "Deleting…" : "Delete"}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="fleet-table-footer">
                Showing {filteredHospitals.length} of {hospitals.length}{" "}
                hospitals
              </div>
            </section>

            <div className="fleet-safety-note">
              <ShieldAlert size={18} />
              <span>
                Hospital records are demonstration data. Only demo hospitals
                can be edited, deactivated, or deleted. Capacity values are
                sample data and do not represent verified live bed availability.
              </span>
            </div>
          </>
        )}

        {/* MAP SECTION */}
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

              <div className="form-section-label">
                Optional pickup coordinates
              </div>

              <label>
                Pickup latitude
                <input
                  type="number"
                  step="any"
                  min={-90}
                  max={90}
                  value={requestForm.latitude}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      latitude: event.target.value,
                    })
                  }
                  placeholder="18.5204"
                />
              </label>

              <label>
                Pickup longitude
                <input
                  type="number"
                  step="any"
                  min={-180}
                  max={180}
                  value={requestForm.longitude}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      longitude: event.target.value,
                    })
                  }
                  placeholder="73.8567"
                />
              </label>

              <small>
                Enter both coordinates to enable distance-based matching.
                Leave both empty if you only want to save a test request.
              </small>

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
                <button className="primary-button" disabled={savingRequest}>
                  {savingRequest ? "Saving…" : "Save and find matches"}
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

      {/* ADD / EDIT HOSPITAL MODAL */}
      {showHospitalForm && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeHospitalForm();
            }
          }}
        >
          <section className="modal">
            <div className="modal-heading">
              <div>
                <h2>
                  {editingHospitalId ? "Edit demo hospital" : "Add demo hospital"}
                </h2>
                <p>
                  {editingHospitalId
                    ? "Update the selected demonstration hospital."
                    : "Register a fictional hospital in the network."}
                </p>
              </div>
              <button
                className="icon-button"
                onClick={closeHospitalForm}
                aria-label="Close"
                type="button"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submitHospital} className="request-form">
              <label>
                Hospital name
                <input
                  required
                  minLength={2}
                  maxLength={160}
                  value={hospitalForm.name}
                  onChange={(event) =>
                    setHospitalForm({
                      ...hospitalForm,
                      name: event.target.value,
                    })
                  }
                  placeholder="Demo Emergency Hospital"
                />
              </label>

              <label>
                Hospital address
                <input
                  required
                  minLength={5}
                  maxLength={300}
                  value={hospitalForm.address}
                  onChange={(event) =>
                    setHospitalForm({
                      ...hospitalForm,
                      address: event.target.value,
                    })
                  }
                  placeholder="Shivajinagar, Pune"
                />
              </label>

              <label>
                Phone number (optional)
                <input
                  type="tel"
                  maxLength={30}
                  value={hospitalForm.phone || ""}
                  onChange={(event) =>
                    setHospitalForm({
                      ...hospitalForm,
                      phone: event.target.value,
                    })
                  }
                  placeholder="02000000000"
                />
              </label>

              <label>
                Recorded emergency capacity
                <input
                  type="number"
                  required
                  min={0}
                  step={1}
                  value={hospitalForm.emergency_capacity}
                  onChange={(event) =>
                    setHospitalForm({
                      ...hospitalForm,
                      emergency_capacity:
                        event.target.value === ""
                          ? 0
                          : Number(event.target.value),
                    })
                  }
                />
                <small>
                  Demonstration capacity only; this is not live bed availability.
                </small>
              </label>

              <div className="form-section-label">
                Hospital specialties
              </div>

              <p className="specialty-help">
                Select the specialties declared for this demo hospital. The
                matching algorithm uses these values when scoring hospital
                suitability.
              </p>

              <div className="specialty-checkbox-grid">
                {specialtyOptions.map((specialty) => (
                  <label
                    className="specialty-checkbox"
                    key={specialty.value}
                  >
                    <input
                      type="checkbox"
                      checked={(hospitalForm.specialties || []).includes(
                        specialty.value
                      )}
                      onChange={() =>
                        toggleHospitalSpecialty(specialty.value)
                      }
                    />
                    <span>{specialty.label}</span>
                  </label>
                ))}
              </div>

              <small>
                At least one specialty is required. General medicine is selected
                automatically if all selections are cleared.
              </small>

              <div className="form-section-label">
                Optional location coordinates
              </div>

              <label>
                Latitude
                <input
                  type="number"
                  step="any"
                  min={-90}
                  max={90}
                  value={hospitalForm.latitude ?? ""}
                  onChange={(event) =>
                    setHospitalForm({
                      ...hospitalForm,
                      latitude:
                        event.target.value === ""
                          ? null
                          : Number(event.target.value),
                    })
                  }
                  placeholder="18.5308"
                />
              </label>

              <label>
                Longitude
                <input
                  type="number"
                  step="any"
                  min={-180}
                  max={180}
                  value={hospitalForm.longitude ?? ""}
                  onChange={(event) =>
                    setHospitalForm({
                      ...hospitalForm,
                      longitude:
                        event.target.value === ""
                          ? null
                          : Number(event.target.value),
                    })
                  }
                  placeholder="73.8475"
                />
              </label>

              <div className="form-warning">
                <ShieldAlert size={16} />
                Use fictional demonstration details only. Bed capacity is
                sample data, not live hospital availability.
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeHospitalForm}
                >
                  Cancel
                </button>
                <button
                  className="primary-button"
                  disabled={savingHospital}
                >
                  {savingHospital
                    ? "Saving…"
                    : editingHospitalId
                    ? "Save changes"
                    : "Add hospital"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* LOCAL STYLES FOR NEW MATCHING COMPONENTS */}
      <style jsx>{`
        .matching-candidate-list {
          display: grid;
          gap: 16px;
        }

        .matching-candidate {
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          padding: 18px;
          background: #ffffff;
          min-width: 0;
        }

        .candidate-topline {
          display: flex;
          align-items: flex-start;
          gap: 15px;
          flex-wrap: wrap;
        }

        .candidate-rank {
          min-width: 48px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          color: #64748b;
        }

        .candidate-rank span,
        .candidate-score span {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
        }

        .candidate-rank strong {
          font-size: 23px;
          color: #334155;
        }

        .candidate-main {
          flex: 1;
          min-width: 180px;
        }

        .candidate-main h3 {
          margin: 0;
          font-size: 16px;
          color: #0f172a;
          overflow-wrap: anywhere;
        }

        .candidate-main p {
          margin: 5px 0 0;
          color: #64748b;
          font-size: 12px;
          overflow-wrap: anywhere;
        }

        .candidate-name-line {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 9px;
        }

        .candidate-location {
          display: flex;
          align-items: center;
          gap: 5px;
        }

        .candidate-score {
          min-width: 105px;
          text-align: right;
          display: flex;
          flex-direction: column;
          gap: 4px;
          color: #64748b;
        }

        .candidate-score strong {
          font-size: 22px;
          color: #0f766e;
        }

        .recommendation-badge {
          display: inline-flex;
          align-items: center;
          border-radius: 999px;
          padding: 5px 9px;
          font-size: 11px;
          font-weight: 700;
          white-space: nowrap;
        }

        .recommendation-strong {
          color: #047857;
          background: #d1fae5;
        }

        .recommendation-good {
          color: #1d4ed8;
          background: #dbeafe;
        }

        .recommendation-moderate {
          color: #92400e;
          background: #fef3c7;
        }

        .recommendation-limited {
          color: #475569;
          background: #e2e8f0;
        }

        .candidate-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 9px;
          margin-top: 14px;
        }

        .candidate-meta span {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 9px;
          border-radius: 7px;
          background: #f1f5f9;
          color: #475569;
          font-size: 11px;
          font-weight: 600;
        }

        .score-breakdown {
          margin-top: 16px;
          padding: 13px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
        }

        .score-breakdown-title {
          display: block;
          margin-bottom: 12px;
          font-size: 12px;
          color: #334155;
        }

        .score-line {
          margin-top: 9px;
        }

        .score-line-heading {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 5px;
          color: #64748b;
          font-size: 11px;
        }

        .score-line-heading strong {
          color: #334155;
        }

        .score-track {
          width: 100%;
          height: 6px;
          border-radius: 99px;
          background: #e2e8f0;
          overflow: hidden;
        }

        .score-fill {
          height: 100%;
          border-radius: inherit;
          background: #0d9488;
          transition: width 0.25s ease;
        }

        .candidate-reasons {
          margin-top: 14px;
        }

        .candidate-reasons > strong {
          display: block;
          margin-bottom: 7px;
          font-size: 12px;
          color: #334155;
        }

        .candidate-reasons ul,
        .limitations-list {
          margin: 0;
          padding-left: 18px;
          color: #64748b;
          font-size: 12px;
          line-height: 1.7;
        }

        .specialty-tags {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
          margin-top: 15px;
        }

        .specialty-tags > div > strong {
          display: block;
          margin-bottom: 8px;
          color: #334155;
          font-size: 11px;
        }

        .tag-list,
        .table-specialties {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
        }

        .tag-list span,
        .table-specialties span {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          border-radius: 6px;
          padding: 5px 7px;
          background: #f1f5f9;
          color: #475569;
          font-size: 10px;
          font-weight: 600;
        }

        .tag-list.matched span {
          color: #047857;
          background: #d1fae5;
        }

        .scoring-policy {
          padding: 15px;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          background: #f8fafc;
        }

        .policy-heading {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #334155;
          font-size: 13px;
        }

        .policy-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
          margin-top: 13px;
        }

        .policy-grid > div {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .policy-grid strong {
          color: #334155;
          font-size: 11px;
        }

        .policy-grid span,
        .scoring-policy > small {
          color: #64748b;
          font-size: 11px;
          line-height: 1.6;
        }

        .scoring-policy > small {
          display: block;
          margin-top: 12px;
        }

        .specialty-help {
          margin: -4px 0 10px;
          color: #64748b;
          font-size: 12px;
          line-height: 1.6;
        }

        .specialty-checkbox-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 9px;
          padding: 12px;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          background: #f8fafc;
        }

        .specialty-checkbox {
          display: flex;
          flex-direction: row !important;
          align-items: center;
          gap: 8px;
          color: #334155;
          font-size: 12px;
          cursor: pointer;
        }

        .specialty-checkbox input {
          width: 15px;
          height: 15px;
          accent-color: #0d9488;
        }

        @media (max-width: 640px) {
          .candidate-score {
            width: 100%;
            text-align: left;
          }

          .specialty-tags,
          .policy-grid,
          .specialty-checkbox-grid {
            grid-template-columns: 1fr;
          }

          .candidate-topline {
            gap: 10px;
          }
        }
      `}</style>
    </main>
  );
}
