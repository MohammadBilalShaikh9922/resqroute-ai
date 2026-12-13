
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Ambulance,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Truck,
} from "lucide-react";

import {
  acceptDriverRequest,
  getDriverRequests,
  type DriverAvailableAmbulance,
  type DriverEmergencyRequest,
} from "../../lib/api";

type AcceptanceResult = {
  requestId: string;
  message: string;
  vehicleCode: string;
};

const priorityColor: Record<string, string> = {
  critical: "#dc2626",
  high: "#ea580c",
  medium: "#ca8a04",
  low: "#16a34a",
};

export default function DriverDashboardPage() {
  const [requests, setRequests] = useState<DriverEmergencyRequest[]>([]);
  const [ambulances, setAmbulances] = useState<
    DriverAvailableAmbulance[]
  >([]);
  const [selectedAmbulances, setSelectedAmbulances] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<AcceptanceResult | null>(null);

  const loadDashboard = useCallback(async (showLoader = true) => {
    if (showLoader) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    setError("");

    try {
      const result = await getDriverRequests();

      setRequests(result.requests);
      setAmbulances(result.available_ambulances);

      setSelectedAmbulances((previous) => {
        const next: Record<string, string> = {};

        result.requests.forEach((request) => {
          const previousSelection = previous[request.id];

          const stillAvailable = result.available_ambulances.some(
            (ambulance) => ambulance.id === previousSelection
          );

          if (stillAvailable && previousSelection) {
            next[request.id] = previousSelection;
          } else if (result.available_ambulances.length > 0) {
            next[request.id] = result.available_ambulances[0].id;
          }
        });

        return next;
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load the driver dashboard."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleAccept = async (request: DriverEmergencyRequest) => {
    const ambulanceId = selectedAmbulances[request.id];

    if (!ambulanceId) {
      setError("Please select an available ambulance first.");
      return;
    }

    const ambulance = ambulances.find(
      (item) => item.id === ambulanceId
    );

    if (!ambulance) {
      setError("The selected ambulance is no longer available.");
      return;
    }

    setAcceptingId(request.id);
    setError("");
    setSuccess(null);

    try {
      const result = await acceptDriverRequest(
        request.id,
        ambulanceId
      );

      setSuccess({
        requestId: request.id,
        message: result.message,
        vehicleCode: ambulance.vehicle_code,
      });

      await loadDashboard(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not accept this demonstration request."
      );

      await loadDashboard(false);
    } finally {
      setAcceptingId(null);
    }
  };

  const formatDate = (value: string) => {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Time unavailable";
    }

    return date.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <div style={styles.eyebrow}>
            <Truck size={15} />
            RESQROUTE AI / DRIVER MODULE
          </div>

          <h1 style={styles.title}>Driver Dashboard</h1>

          <p style={styles.subtitle}>
            Review pending demonstration requests and accept them
            using an available demo ambulance.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadDashboard(false)}
          disabled={refreshing || loading}
          style={styles.refreshButton}
        >
          <RefreshCw
            size={16}
            className={refreshing ? "driver-spin" : ""}
          />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      <div style={styles.notice}>
        <ShieldAlert size={19} />
        <div>
          <strong>Simulation mode only</strong>
          <p>
            All requests and vehicles shown here are demonstration
            records. Accepting a request creates a simulated database
            assignment only. It does not contact emergency services
            or initiate a real dispatch.
          </p>
        </div>
      </div>

      {error && (
        <div role="alert" style={styles.error}>
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div role="status" style={styles.success}>
          <CheckCircle2 size={19} />
          <div>
            <strong>Demonstration request accepted</strong>
            <p>{success.message}</p>
            <p>
              Selected vehicle: <strong>{success.vehicleCode}</strong>
            </p>
            <small>Request ID: {success.requestId}</small>
          </div>
        </div>
      )}

      <section style={styles.stats}>
        <div style={styles.statCard}>
          <div style={styles.statIcon}>
            <AlertTriangle size={20} />
          </div>
          <div>
            <strong style={styles.statNumber}>{requests.length}</strong>
            <span style={styles.statLabel}>Pending requests</span>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statIcon}>
            <Ambulance size={20} />
          </div>
          <div>
            <strong style={styles.statNumber}>
              {ambulances.length}
            </strong>
            <span style={styles.statLabel}>
              Available demo ambulances
            </span>
          </div>
        </div>
      </section>

      <section style={styles.section}>
        <div style={styles.sectionHeading}>
          <div>
            <h2 style={styles.sectionTitle}>
              Pending Emergency Requests
            </h2>
            <p style={styles.sectionDescription}>
              Select an available vehicle to accept a demonstration
              request.
            </p>
          </div>
        </div>

        {loading ? (
          <div style={styles.empty}>
            <RefreshCw size={23} />
            <p>Loading driver dashboard...</p>
          </div>
        ) : requests.length === 0 ? (
          <div style={styles.empty}>
            <CheckCircle2 size={30} />
            <strong>No pending requests</strong>
            <p>
              New demonstration requests will appear here when created.
            </p>
          </div>
        ) : (
          <div style={styles.requestGrid}>
            {requests.map((request) => {
              const selectedAmbulance =
                selectedAmbulances[request.id] || "";

              const priority =
                request.priority?.toLowerCase() || "low";

              const busy = acceptingId === request.id;

              return (
                <article key={request.id} style={styles.requestCard}>
                  <div style={styles.cardTop}>
                    <span
                      style={{
                        ...styles.priority,
                        backgroundColor:
                          priorityColor[priority] || "#64748b",
                      }}
                    >
                      {priority.toUpperCase()}
                    </span>

                    <span style={styles.pending}>
                      <Clock3 size={13} />
                      Pending
                    </span>
                  </div>

                  <h3 style={styles.emergencyTitle}>
                    {request.emergency_type}
                  </h3>

                  <div style={styles.detail}>
                    <MapPin size={16} />
                    <span>{request.pickup_address}</span>
                  </div>

                  <div style={styles.detail}>
                    <Clock3 size={16} />
                    <span>{formatDate(request.created_at)}</span>
                  </div>

                  <div style={styles.requestMeta}>
                    <span>Demonstration request</span>
                    <span>
                      ID: {request.id.slice(0, 8)}
                    </span>
                  </div>

                  <label
                    htmlFor={`ambulance-${request.id}`}
                    style={styles.label}
                  >
                    Select available ambulance
                  </label>

                  <select
                    id={`ambulance-${request.id}`}
                    value={selectedAmbulance}
                    disabled={busy || ambulances.length === 0}
                    onChange={(event) =>
                      setSelectedAmbulances((previous) => ({
                        ...previous,
                        [request.id]: event.target.value,
                      }))
                    }
                    style={styles.select}
                  >
                    <option value="">
                      Select an ambulance
                    </option>

                    {ambulances.map((ambulance) => (
                      <option
                        key={ambulance.id}
                        value={ambulance.id}
                      >
                        {ambulance.vehicle_code} —{" "}
                        {ambulance.vehicle_type}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={
                      busy ||
                      !selectedAmbulance ||
                      ambulances.length === 0 ||
                      acceptingId !== null
                    }
                    onClick={() => void handleAccept(request)}
                    style={{
                      ...styles.acceptButton,
                      opacity:
                        busy ||
                        !selectedAmbulance ||
                        ambulances.length === 0 ||
                        acceptingId !== null
                          ? 0.55
                          : 1,
                    }}
                  >
                    {busy ? (
                      <>
                        <RefreshCw size={16} />
                        Accepting...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={16} />
                        Accept Request
                      </>
                    )}
                  </button>

                  {ambulances.length === 0 && (
                    <p style={styles.warningText}>
                      No available demo ambulances. Refresh after
                      checking the fleet records.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <footer style={styles.footer}>
        ResQRoute AI · Driver Dashboard · Demonstration environment
      </footer>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    padding: "32px",
    background: "#f5f7fb",
    color: "#172033",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "20px",
    marginBottom: "25px",
  },
  eyebrow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    color: "#2563eb",
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "1px",
    marginBottom: "10px",
  },
  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: 800,
  },
  subtitle: {
    color: "#64748b",
    fontSize: "14px",
    lineHeight: 1.6,
    maxWidth: "650px",
  },
  refreshButton: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    border: "1px solid #dbe2ea",
    borderRadius: "9px",
    background: "#ffffff",
    padding: "11px 16px",
    color: "#334155",
    fontWeight: 700,
    cursor: "pointer",
  },
  notice: {
    display: "flex",
    gap: "13px",
    alignItems: "flex-start",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    color: "#1e40af",
    borderRadius: "12px",
    padding: "16px",
    marginBottom: "22px",
    lineHeight: 1.6,
  },
  error: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    padding: "13px",
    borderRadius: "9px",
    marginBottom: "18px",
  },
  success: {
    display: "flex",
    gap: "12px",
    alignItems: "flex-start",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    padding: "16px",
    borderRadius: "10px",
    marginBottom: "18px",
    lineHeight: 1.6,
  },
  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "16px",
    marginBottom: "30px",
  },
  statCard: {
    display: "flex",
    alignItems: "center",
    gap: "15px",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "20px",
  },
  statIcon: {
    display: "grid",
    placeItems: "center",
    width: "45px",
    height: "45px",
    borderRadius: "10px",
    background: "#eff6ff",
    color: "#2563eb",
  },
  statNumber: {
    display: "block",
    fontSize: "25px",
    fontWeight: 800,
  },
  statLabel: {
    display: "block",
    color: "#64748b",
    fontSize: "12px",
    marginTop: "4px",
  },
  section: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    padding: "22px",
  },
  sectionHeading: {
    marginBottom: "20px",
  },
  sectionTitle: {
    margin: 0,
    fontSize: "20px",
    fontWeight: 800,
  },
  sectionDescription: {
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.5,
  },
  requestGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))",
    gap: "17px",
  },
  requestCard: {
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "18px",
    minWidth: 0,
  },
  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    marginBottom: "15px",
  },
  priority: {
    color: "#ffffff",
    borderRadius: "5px",
    padding: "5px 8px",
    fontSize: "10px",
    fontWeight: 800,
  },
  pending: {
    display: "flex",
    alignItems: "center",
    gap: "5px",
    color: "#a16207",
    fontSize: "12px",
    fontWeight: 700,
  },
  emergencyTitle: {
    fontSize: "18px",
    margin: "0 0 15px",
    overflowWrap: "anywhere",
  },
  detail: {
    display: "flex",
    alignItems: "flex-start",
    gap: "9px",
    color: "#475569",
    fontSize: "13px",
    lineHeight: 1.5,
    marginBottom: "11px",
    overflowWrap: "anywhere",
  },
  requestMeta: {
    display: "flex",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "8px",
    borderTop: "1px solid #e2e8f0",
    paddingTop: "12px",
    marginTop: "14px",
    marginBottom: "16px",
    color: "#94a3b8",
    fontSize: "10px",
  },
  label: {
    display: "block",
    color: "#334155",
    fontWeight: 700,
    fontSize: "12px",
    marginBottom: "8px",
  },
  select: {
    width: "100%",
    minWidth: 0,
    padding: "11px",
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    background: "#ffffff",
    color: "#172033",
    marginBottom: "13px",
    fontSize: "13px",
  },
  acceptButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    width: "100%",
    border: "none",
    borderRadius: "8px",
    padding: "12px",
    background: "#2563eb",
    color: "#ffffff",
    fontWeight: 700,
    cursor: "pointer",
  },
  warningText: {
    color: "#b45309",
    fontSize: "12px",
    lineHeight: 1.5,
  },
  empty: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "10px",
    padding: "45px 15px",
    color: "#64748b",
    textAlign: "center",
  },
  footer: {
    textAlign: "center",
    color: "#94a3b8",
    fontSize: "12px",
    padding: "25px 0 5px",
  },
};
