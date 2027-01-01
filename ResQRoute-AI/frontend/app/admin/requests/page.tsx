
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
  Pencil,
  Trash2,
  X,
  Save,
  Download,
} from "lucide-react";
import { useRouter } from "next/navigation";
import AdminModuleNavigation from "../../../components/AdminModuleNavigation";

type EmergencyRequest = {
  id: string;
  caller_name: string;
  contact_number: string;
  pickup_address: string;
  emergency_type: string;
  priority: string;
  status: string;
  notes?: string | null;
  created_at: string;
  latitude?: number | null;
  longitude?: number | null;
  is_demo?: boolean;
  accepted_driver_id?: string | null;
  accepted_driver_name?: string | null;
  accepted_driver_phone?: string | null;
  accepted_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  assignment_status?: string | null;
  assigned_ambulance_id?: string | null;
};

type EditForm = {
  caller_name: string;
  contact_number: string;
  pickup_address: string;
  emergency_type: string;
  priority: string;
};

export default function AdminEmergencyRequestsPage() {
  const router = useRouter();

  const [adminPassword, setAdminPassword] = useState("");
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [authorized, setAuthorized] = useState(false);

  const [editingRequest, setEditingRequest] =
    useState<EmergencyRequest | null>(null);

  const [editForm, setEditForm] = useState<EditForm>({
    caller_name: "",
    contact_number: "",
    pickup_address: "",
    emergency_type: "",
    priority: "medium",
  });

  const adminHeaders = {
    "x-admin-password": adminPassword,
  };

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
        headers: adminHeaders,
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

  const openEdit = (item: EmergencyRequest) => {
    setEditingRequest(item);

    setEditForm({
      caller_name: item.caller_name || "",
      contact_number: item.contact_number || "",
      pickup_address: item.pickup_address || "",
      emergency_type: item.emergency_type || "",
      priority: (item.priority || "medium").toLowerCase(),
    });

    setError("");
    setSuccess("");
  };

  const saveChanges = async () => {
    if (!editingRequest) return;

    if (
      editForm.caller_name.trim().length < 2 ||
      editForm.contact_number.trim().length < 7 ||
      editForm.pickup_address.trim().length < 5 ||
      editForm.emergency_type.trim().length < 3
    ) {
      setError("Please complete all fields with valid information.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/requests?id=${encodeURIComponent(editingRequest.id)}`,
        {
          method: "PATCH",
          headers: {
            ...adminHeaders,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            caller_name: editForm.caller_name.trim(),
            contact_number: editForm.contact_number.trim(),
            pickup_address: editForm.pickup_address.trim(),
            emergency_type: editForm.emergency_type.trim(),
            priority: editForm.priority,
          }),
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.detail || "Could not update this request."
        );
      }

      setEditingRequest(null);
      setSuccess("Emergency request updated successfully.");
      await loadRequests();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update this request."
      );
    } finally {
      setSaving(false);
    }
  };

  const deleteRequest = async (item: EmergencyRequest) => {
    const confirmed = window.confirm(
      `Delete demonstration request #${item.id.slice(0, 8)}?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(item.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/requests?id=${encodeURIComponent(item.id)}`,
        {
          method: "DELETE",
          headers: adminHeaders,
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.detail || "Could not delete this request."
        );
      }

      setRequests((previous) =>
        previous.filter((request) => request.id !== item.id)
      );

      setSuccess("Emergency request deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not delete this request."
      );
    } finally {
      setDeletingId("");
    }
  };

  // Export the currently loaded requests as an Excel-compatible CSV.
  const handleDownloadCSV = () => {
    if (!authorized || requests.length === 0) return;

    const columns: (keyof EmergencyRequest)[] = [
      "id",
      "caller_name",
      "contact_number",
      "pickup_address",
      "emergency_type",
      "priority",
      "status",
      "notes",
      "created_at",
      "accepted_driver_id",
      "accepted_driver_name",
      "accepted_driver_phone",
      "accepted_at",
      "started_at",
      "completed_at",
      "assignment_status",
      "assigned_ambulance_id",
      "latitude",
      "longitude",
      "is_demo",
      "accepted_driver_id",
      "accepted_driver_name",
      "accepted_driver_phone",
      "accepted_at",
      "started_at",
      "completed_at",
      "assignment_status",
      "assigned_ambulance_id",
    ];

    const escapeCSV = (value: unknown) => {
      let text = value == null ? "" : String(value);

      // Prevent spreadsheet formula injection.
      if (/^[\s]*[=+\-@]/.test(text)) {
        text = `'${text}`;
      }

      // Escape quotes and wrap every field in quotes.
      return `"${text.replace(/"/g, '""')}"`;
    };

    const csv = [
      columns.map(escapeCSV).join(","),
      ...requests.map((request) =>
        columns
          .map((column) => escapeCSV(request[column]))
          .join(",")
      ),
    ].join("\r\n");

    // UTF-8 BOM helps Excel display text correctly.
    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `ResQRoute-Emergency-Requests-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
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

        <AdminModuleNavigation active="requests" />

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
              View and manage demonstration requests and authorized
              caller contact details.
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
              setEditingRequest(null);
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

                <div style={styles.listActions}>
                  <button
                    type="button"
                    onClick={handleDownloadCSV}
                    disabled={requests.length === 0}
                    style={{
                      ...styles.exportButton,
                      opacity: requests.length === 0 ? 0.5 : 1,
                      cursor:
                        requests.length === 0 ? "not-allowed" : "pointer",
                    }}
                  >
                    <Download size={16} />
                    Export CSV
                  </button>

                  <button
                    type="button"
                    onClick={loadRequests}
                    disabled={loading}
                    style={styles.refreshButton}
                    aria-label="Refresh requests"
                  >
                    {loading ? (
                      <Loader2 size={17} />
                    ) : (
                      <RefreshCw size={17} />
                    )}
                  </button>
                </div>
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
                          <span>
                            {item.pickup_address || "Location unavailable"}
                          </span>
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

                      <div style={{ marginTop: 14, padding: 13, borderRadius: 12, border: "1px solid #dbeafe", background: "#f8fbff" }}>
                        <strong style={{ display: "block", color: "#1e3a8a", fontSize: 12, marginBottom: 9 }}>DRIVER & RESPONSE TIMELINE</strong>
                        <div style={{ display: "grid", gap: 7, fontSize: 12, color: "#334155" }}>
                          <div><b>Accepted by:</b> {item.accepted_driver_name || "Not accepted yet"}</div>
                          <div><b>Driver contact:</b> {item.accepted_driver_phone || "Not available"}</div>
                          <div><b>Ambulance:</b> {item.assigned_ambulance_id || "Not assigned"}</div>
                          <div><b>Accepted:</b> {item.accepted_at ? new Date(item.accepted_at).toLocaleString() : "—"}</div>
                          <div><b>Started:</b> {item.started_at ? new Date(item.started_at).toLocaleString() : "—"}</div>
                          <div><b>Completed:</b> {item.completed_at ? new Date(item.completed_at).toLocaleString() : "—"}</div>
                        </div>
                        {item.accepted_driver_phone && (
                          <a href={`tel:${item.accepted_driver_phone.replace(/[^\d+]/g, "")}`} style={{ ...styles.callButton, marginTop: 10 }}>
                            <Phone size={16} /> Call Assigned Driver
                          </a>
                        )}
                      </div>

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

                      <div style={styles.actionRow}>
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          style={styles.editButton}
                          disabled={Boolean(deletingId)}
                        >
                          <Pencil size={15} />
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteRequest(item)}
                          style={styles.deleteButton}
                          disabled={Boolean(deletingId)}
                        >
                          {deletingId === item.id ? (
                            <Loader2 size={15} />
                          ) : (
                            <Trash2 size={15} />
                          )}
                          {deletingId === item.id
                            ? "Deleting..."
                            : "Delete"}
                        </button>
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

        {editingRequest && (
          <div style={styles.modalOverlay}>
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-request-title"
              style={styles.modal}
            >
              <div style={styles.modalHeader}>
                <div>
                  <span style={styles.eyebrow}>REQUEST MANAGEMENT</span>
                  <h2 id="edit-request-title" style={styles.modalTitle}>
                    Edit Emergency Request
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setEditingRequest(null)}
                  disabled={saving}
                  style={styles.closeButton}
                  aria-label="Close edit form"
                >
                  <X size={20} />
                </button>
              </div>

              <div style={styles.formGrid}>
                <label style={styles.fieldLabel}>
                  Caller Name
                  <input
                    style={styles.input}
                    value={editForm.caller_name}
                    onChange={(event) =>
                      setEditForm({
                        ...editForm,
                        caller_name: event.target.value,
                      })
                    }
                  />
                </label>

                <label style={styles.fieldLabel}>
                  Contact Number
                  <input
                    style={styles.input}
                    type="tel"
                    value={editForm.contact_number}
                    onChange={(event) =>
                      setEditForm({
                        ...editForm,
                        contact_number: event.target.value,
                      })
                    }
                  />
                </label>

                <label style={styles.fieldLabel}>
                  Pickup Address
                  <input
                    style={styles.input}
                    value={editForm.pickup_address}
                    onChange={(event) =>
                      setEditForm({
                        ...editForm,
                        pickup_address: event.target.value,
                      })
                    }
                  />
                </label>

                <label style={styles.fieldLabel}>
                  Emergency Type
                  <input
                    style={styles.input}
                    value={editForm.emergency_type}
                    onChange={(event) =>
                      setEditForm({
                        ...editForm,
                        emergency_type: event.target.value,
                      })
                    }
                  />
                </label>

                <label style={styles.fieldLabel}>
                  Priority
                  <select
                    style={styles.input}
                    value={editForm.priority}
                    onChange={(event) =>
                      setEditForm({
                        ...editForm,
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
              </div>

              <div style={styles.modalActions}>
                <button
                  type="button"
                  onClick={() => setEditingRequest(null)}
                  disabled={saving}
                  style={styles.cancelButton}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={saveChanges}
                  disabled={saving}
                  style={styles.saveButton}
                >
                  {saving ? (
                    <Loader2 size={16} />
                  ) : (
                    <Save size={16} />
                  )}
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </section>
          </div>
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
  listActions: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
  },
  exportButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "7px",
    minHeight: "39px",
    padding: "0 12px",
    border: "1px solid #bbf7d0",
    borderRadius: "9px",
    background: "#f0fdf4",
    color: "#166534",
    fontSize: "12px",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },
  refreshButton: {
    display: "grid",
    placeItems: "center",
    width: "39px",
    height: "39px",
    flexShrink: 0,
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
  actionRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "16px",
  },
  editButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "7px",
    padding: "10px 14px",
    border: "1px solid #bfdbfe",
    borderRadius: "8px",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
  },
  deleteButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "7px",
    padding: "10px 14px",
    border: "1px solid #fecaca",
    borderRadius: "8px",
    background: "#fef2f2",
    color: "#b91c1c",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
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
  modalOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "18px",
    background: "rgba(15,23,42,0.55)",
    overflowY: "auto",
  },
  modal: {
    width: "100%",
    maxWidth: "520px",
    maxHeight: "90vh",
    overflowY: "auto",
    padding: "24px",
    borderRadius: "16px",
    background: "#ffffff",
    boxShadow: "0 20px 70px rgba(15,23,42,0.25)",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "22px",
  },
  modalTitle: {
    margin: "5px 0 0",
    fontSize: "21px",
    fontWeight: 800,
  },
  closeButton: {
    display: "grid",
    placeItems: "center",
    width: "36px",
    height: "36px",
    border: "1px solid #e2e8f0",
    borderRadius: "8px",
    background: "#ffffff",
    color: "#475569",
    cursor: "pointer",
  },
  formGrid: {
    display: "grid",
    gap: "16px",
  },
  fieldLabel: {
    display: "grid",
    gap: "8px",
    fontSize: "13px",
    fontWeight: 700,
    color: "#334155",
  },
  modalActions: {
    display: "flex",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "24px",
  },
  cancelButton: {
    padding: "11px 16px",
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    background: "#ffffff",
    color: "#334155",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
  },
  saveButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "11px 16px",
    border: "none",
    borderRadius: "8px",
    background: "#2563eb",
    color: "#ffffff",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
  },
  footer: {
    marginTop: "25px",
    color: "#94a3b8",
    fontSize: "11px",
    textAlign: "center",
  },
};
