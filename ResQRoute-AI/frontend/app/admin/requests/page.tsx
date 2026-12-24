
"use client";

import { useState } from "react";
import {
  ShieldCheck,
  RefreshCw,
  Phone,
  MapPin,
  Clock,
  AlertTriangle,
  ArrowLeft,
  Loader2,
  ClipboardList,
} from "lucide-react";
import { useRouter } from "next/navigation";

type EmergencyRequest = {
  id: string;
  caller_name: string;
  contact_number: string;
  pickup_address: string;
  emergency_type: string;
  priority: string;
  status: string;
  created_at: string;
  latitude?: number | null;
  longitude?: number | null;
  is_demo?: boolean;
};

export default function AdminEmergencyRequestsPage() {
  const router = useRouter();

  const [adminPassword, setAdminPassword] = useState("");
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [authorized, setAuthorized] = useState(false);

  const loadRequests = async () => {
    setError("");
    setSuccess("");

    if (!adminPassword) {
      setError("Enter the administrator password first.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/admin/requests?limit=100", {
        method: "GET",
        headers: {
          "x-admin-password": adminPassword,
        },
        cache: "no-store",
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 401) {
          setAuthorized(false);
          setRequests([]);
        }

        throw new Error(
          result.detail || "Could not load emergency requests."
        );
      }

      if (!Array.isArray(result)) {
        throw new Error("The server returned an unexpected response.");
      }

      setRequests(result);
      setAuthorized(true);
      setSuccess(`${result.length} emergency request(s) loaded.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load emergency requests."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  const priorityColor = (priority: string) => {
    const value = priority.toLowerCase();

    if (value === "critical" || value === "high") {
      return styles.highPriority;
    }

    if (value === "medium") {
      return styles.mediumPriority;
    }

    return styles.normalPriority;
  };

  const statusColor = (status: string) => {
    const value = status.toLowerCase();

    if (value === "assigned" || value === "completed") {
      return styles.completedStatus;
    }

    if (value === "cancelled" || value === "rejected") {
      return styles.cancelledStatus;
    }

    return styles.pendingStatus;
  };

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <button
          type="button"
          onClick={handleBack}
          style={styles.backButton}
        >
          <ArrowLeft size={16} />
          Back
        </button>

        <header style={styles.header}>
          <div style={styles.headerIcon}>
            <ClipboardList size={27} />
          </div>

          <div>
            <div style={styles.eyebrow}>
              RESQROUTE AI / ADMINISTRATION
            </div>

            <h1 style={styles.title}>Emergency Requests</h1>

            <p style={styles.subtitle}>
              View demonstration requests and authorized caller contact
              details.
            </p>
          </div>
        </header>

        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>
            <ShieldCheck size={19} />
            Administrator Authorization
          </h2>

          <p style={styles.description}>
            Enter your administrator panel password to access private
            emergency request information. Your password is not saved
            in browser storage.
          </p>

          <label htmlFor="admin-password" style={styles.label}>
            Administrator Password
          </label>

          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={adminPassword}
            onChange={(event) => {
              setAdminPassword(event.target.value);
              setAuthorized(false);
              setRequests([]);
              setError("");
              setSuccess("");
            }}
            placeholder="Enter administrator password"
            style={styles.input}
          />

          <button
            type="button"
            onClick={loadRequests}
            disabled={loading || !adminPassword}
            style={{
              ...styles.primaryButton,
              opacity: loading || !adminPassword ? 0.6 : 1,
            }}
          >
            {loading ? (
              <Loader2 size={18} />
            ) : (
              <RefreshCw size={18} />
            )}

            {loading ? "Loading Requests..." : "Load Emergency Requests"}
          </button>
        </section>

        {error && (
          <div role="alert" style={styles.error}>
            <AlertTriangle size={18} />
            {error}
          </div>
        )}

        {success && (
          <div role="status" style={styles.success}>
            {success}
          </div>
        )}

        {authorized && (
          <>
            <div style={styles.summary}>
              <div>
                <span style={styles.summaryLabel}>Total loaded</span>
                <strong style={styles.summaryValue}>
                  {requests.length}
                </strong>
              </div>

              <div>
                <span style={styles.summaryLabel}>Pending</span>
                <strong style={styles.summaryValue}>
                  {
                    requests.filter(
                      (item) => item.status.toLowerCase() === "pending"
                    ).length
                  }
                </strong>
              </div>

              <div>
                <span style={styles.summaryLabel}>Assigned</span>
                <strong style={styles.summaryValue}>
                  {
                    requests.filter(
                      (item) => item.status.toLowerCase() === "assigned"
                    ).length
                  }
                </strong>
              </div>
            </div>

            <section style={styles.listSection}>
              <div style={styles.listHeader}>
                <h2 style={styles.sectionTitle}>
                  Emergency Request List
                </h2>

                <button
                  type="button"
                  onClick={loadRequests}
                  disabled={loading}
                  style={styles.refreshButton}
                  aria-label="Refresh requests"
                >
                  <RefreshCw size={17} />
                </button>
              </div>

              {requests.length === 0 ? (
                <div style={styles.emptyState}>
                  No emergency requests were found.
                </div>
              ) : (
                <div style={styles.requestList}>
                  {requests.map((item) => (
                    <article key={item.id} style={styles.requestCard}>
                      <div style={styles.requestTop}>
                        <div>
                          <span style={styles.requestId}>
                            REQUEST #{item.id.slice(0, 8)}
                          </span>

                          <h3 style={styles.callerName}>
                            {item.caller_name || "Caller name unavailable"}
                          </h3>
                        </div>

                        <span
                          style={{
                            ...styles.priorityBadge,
                            ...priorityColor(item.priority),
                          }}
                        >
                          {item.priority}
                        </span>
                      </div>

                      <div style={styles.details}>
                        <div style={styles.detailRow}>
                          <Phone size={16} />
                          <span>
                            {item.contact_number || "Phone unavailable"}
                          </span>
                        </div>

                        <div style={styles.detailRow}>
                          <MapPin size={16} />
                          <span>{item.pickup_address || "Location unavailable"}</span>
                        </div>

                        <div style={styles.detailRow}>
                          <Clock size={16} />
                          <span>
                            {item.created_at
                              ? new Date(item.created_at).toLocaleString()
                              : "Time unavailable"}
                          </span>
                        </div>
                      </div>

                      {item.contact_number && (
                        <a
                          href={`tel:${item.contact_number.replace(/[^\d+]/g, "")}`}
                          style={styles.callButton}
                        >
                          <Phone size={16} />
                          Call Caller
                        </a>
                      )}

                      <div style={styles.requestFooter}>
                        <span style={styles.emergencyType}>
                          {item.emergency_type}
                        </span>

                        <span
                          style={{
                            ...styles.statusBadge,
                            ...statusColor(item.status),
                          }}
                        >
                          {item.status}
                        </span>
                      </div>

                      {item.is_demo && (
                        <div style={styles.demoNotice}>
                          Simulation request — no real-world dispatch.
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        <p style={styles.footer}>
          ResQRoute AI · Administrator Module · Simulation only
        </p>
      </div>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f5f7fb",
    padding: "35px 18px",
    fontFamily: "Arial, sans-serif",
    color: "#172033",
  },
  container: {
    maxWidth: "850px",
    margin: "0 auto",
  },
  backButton: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: 0,
    marginBottom: "24px",
    border: "none",
    background: "transparent",
    color: "#2563eb",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
  },
  header: {
    display: "flex",
    alignItems: "center",
    gap: "15px",
    marginBottom: "24px",
  },
  headerIcon: {
    display: "grid",
    placeItems: "center",
    width: "58px",
    height: "58px",
    flexShrink: 0,
    borderRadius: "14px",
    background: "#eff6ff",
    color: "#2563eb",
  },
  eyebrow: {
    color: "#2563eb",
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "1px",
    marginBottom: "7px",
  },
  title: {
    margin: 0,
    fontSize: "27px",
    fontWeight: 800,
  },
  subtitle: {
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.5,
    margin: "6px 0 0",
  },
  card: {
    padding: "24px",
    marginBottom: "20px",
    border: "1px solid #e2e8f0",
    borderRadius: "15px",
    background: "#ffffff",
    boxShadow: "0 8px 30px rgba(15,23,42,0.04)",
  },
  sectionTitle: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    margin: "0 0 10px",
    fontSize: "17px",
    fontWeight: 800,
  },
  description: {
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.6,
    margin: "0 0 16px",
  },
  label: {
    display: "block",
    marginBottom: "8px",
    fontSize: "13px",
    fontWeight: 700,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "13px",
    border: "1px solid #cbd5e1",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#172033",
    fontSize: "14px",
  },
  primaryButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "9px",
    width: "100%",
    padding: "14px",
    marginTop: "18px",
    border: "none",
    borderRadius: "9px",
    background: "#2563eb",
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
  },
  error: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    padding: "13px",
    marginBottom: "15px",
    border: "1px solid #fecaca",
    borderRadius: "9px",
    background: "#fef2f2",
    color: "#b91c1c",
    fontSize: "13px",
  },
  success: {
    padding: "13px",
    marginBottom: "15px",
    border: "1px solid #bbf7d0",
    borderRadius: "9px",
    background: "#f0fdf4",
    color: "#166534",
    fontSize: "13px",
  },
  summary: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "12px",
    marginBottom: "20px",
  },
  summaryLabel: {
    display: "block",
    color: "#64748b",
    fontSize: "11px",
  },
  summaryValue: {
    display: "block",
    marginTop: "6px",
    fontSize: "24px",
    fontWeight: 800,
  },
  listSection: {
    padding: "20px",
    border: "1px solid #e2e8f0",
    borderRadius: "15px",
    background: "#ffffff",
  },
  listHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    marginBottom: "17px",
  },
  refreshButton: {
    display: "grid",
    placeItems: "center",
    width: "39px",
    height: "39px",
    border: "1px solid #cbd5e1",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#2563eb",
    cursor: "pointer",
  },
  requestList: {
    display: "grid",
    gap: "14px",
  },
  requestCard: {
    padding: "18px",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    background: "#ffffff",
  },
  requestTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "12px",
  },
  requestId: {
    color: "#94a3b8",
    fontSize: "10px",
    fontWeight: 800,
    letterSpacing: "0.7px",
  },
  callerName: {
    margin: "6px 0 0",
    fontSize: "17px",
    fontWeight: 800,
    overflowWrap: "anywhere",
  },
  priorityBadge: {
    padding: "6px 10px",
    borderRadius: "20px",
    fontSize: "11px",
    fontWeight: 800,
    textTransform: "uppercase",
  },
  highPriority: {
    background: "#fee2e2",
    color: "#991b1b",
  },
  mediumPriority: {
    background: "#fef3c7",
    color: "#92400e",
  },
  normalPriority: {
    background: "#dcfce7",
    color: "#166534",
  },
  details: {
    display: "grid",
    gap: "11px",
    marginTop: "17px",
  },
  detailRow: {
    display: "flex",
    alignItems: "flex-start",
    gap: "10px",
    color: "#475569",
    fontSize: "13px",
    lineHeight: 1.5,
    overflowWrap: "anywhere",
  },
  callButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "10px 14px",
    marginTop: "16px",
    borderRadius: "8px",
    background: "#16a34a",
    color: "#ffffff",
    fontSize: "13px",
    fontWeight: 700,
    textDecoration: "none",
  },
  requestFooter: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "17px",
    paddingTop: "13px",
    borderTop: "1px solid #e2e8f0",
  },
  emergencyType: {
    color: "#334155",
    fontSize: "12px",
    fontWeight: 700,
  },
  statusBadge: {
    padding: "6px 10px",
    borderRadius: "20px",
    fontSize: "11px",
    fontWeight: 800,
    textTransform: "capitalize",
  },
  pendingStatus: {
    background: "#fef3c7",
    color: "#92400e",
  },
  completedStatus: {
    background: "#dcfce7",
    color: "#166534",
  },
  cancelledStatus: {
    background: "#fee2e2",
    color: "#991b1b",
  },
  demoNotice: {
    marginTop: "13px",
    color: "#64748b",
    fontSize: "10px",
  },
  emptyState: {
    padding: "35px 15px",
    color: "#64748b",
    fontSize: "13px",
    textAlign: "center",
  },
  footer: {
    marginTop: "25px",
    color: "#94a3b8",
    fontSize: "11px",
    textAlign: "center",
  },
};
