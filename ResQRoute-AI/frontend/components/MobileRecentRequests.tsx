
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock3,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  Trash2,
  UserRound,
  X,
} from "lucide-react";

import {
  updateRequest,
  deleteRequest,
  getOrCreateMobileProfileId,
  getRequesterAssignedDriverContact,
  type RequesterAssignedDriverContact,
} from "../lib/api";

const STORAGE_KEY = "resqroute_mobile_browser_requests";
const REQUEST_EVENT = "resqroute:mobile-request-created";

export type MobileBrowserRequest = {
  id: string;
  caller_name?: string;
  contact_number?: string;
  pickup_address?: string;
  emergency_type?: string;
  priority?: string;
  status?: string;
  created_at: string;
};

export function saveMobileBrowserRequest(request: MobileBrowserRequest) {
  if (typeof window === "undefined") return;

  try {
    const existing = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    ) as MobileBrowserRequest[];

    const updated = [
      request,
      ...existing.filter((item) => item.id !== request.id),
    ].slice(0, 10);

    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event(REQUEST_EVENT));
  } catch (error) {
    console.error("Could not save browser request history:", error);
  }
}

export default function MobileRecentRequests() {
  const [isExpanded, setIsExpanded] = useState(false);
  const [requests, setRequests] = useState<MobileBrowserRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [driverContacts, setDriverContacts] = useState<Record<string, RequesterAssignedDriverContact>>({});

  const [editingRequest, setEditingRequest] =
    useState<MobileBrowserRequest | null>(null);

  const [callerName, setCallerName] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [emergencyType, setEmergencyType] = useState("");
  const [priority, setPriority] = useState("high");

  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [editError, setEditError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadRequests = useCallback(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || "[]"
      ) as MobileBrowserRequest[];

      setRequests(Array.isArray(saved) ? saved : []);
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();

    window.addEventListener(REQUEST_EVENT, loadRequests);
    window.addEventListener("storage", loadRequests);

    return () => {
      window.removeEventListener(REQUEST_EVENT, loadRequests);
      window.removeEventListener("storage", loadRequests);
    };
  }, [loadRequests]);

  useEffect(() => {
    if (requests.length === 0) return;
    let cancelled = false;
    const refreshAssignedContacts = async () => {
      try {
        const profileId = getOrCreateMobileProfileId();
        const results = await Promise.all(requests.map(async (request) => {
          try {
            return [request.id, await getRequesterAssignedDriverContact(request.id, profileId)] as const;
          } catch {
            return null;
          }
        }));
        if (!cancelled) {
          const statusUpdates = new Map<string, string>();
          setDriverContacts((previous) => {
            const next = { ...previous };
            for (const item of results) {
              if (!item) continue;
              next[item[0]] = item[1];
              statusUpdates.set(item[0], item[1].request_status);
            }
            return next;
          });
          if (statusUpdates.size > 0) {
            setRequests((previous) => {
              const updated = previous.map((request) => ({
                ...request,
                status: statusUpdates.get(request.id) || request.status,
              }));
              localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
              return updated;
            });
          }
        }
      } catch {
        // Keep request history available if contact lookup fails.
      }
    };
    void refreshAssignedContacts();
    const interval = window.setInterval(refreshAssignedContacts, 8000);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, [requests]);

  const formatDate = (value: string | null | undefined) => {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? "Date unavailable"
      : date.toLocaleString();
  };

  const openEdit = (request: MobileBrowserRequest) => {
    setEditingRequest(request);
    setCallerName(request.caller_name || "");
    setContactNumber(request.contact_number || "");
    setEmergencyType(request.emergency_type || "");
    setPriority(request.priority || "high");
    setEditError("");
    setSuccessMessage("");
  };

  const closeEdit = () => {
    if (saving) return;

    setEditingRequest(null);
    setEditError("");
  };

  const handleDeleteRequest = async (request: MobileBrowserRequest) => {
    if ((request.status || "").toLowerCase() !== "pending") {
      setSuccessMessage("Only a pending request can be deleted. Accepted requests must be completed by the driver.");
      return;
    }

    const confirmed = window.confirm(
      "Delete this request? This is available only before a driver accepts it."
    );
    if (!confirmed) return;

    setDeletingId(request.id);
    setSuccessMessage("");
    setEditError("");
    try {
      await deleteRequest(request.id, getOrCreateMobileProfileId());
      const remaining = requests.filter((item) => item.id !== request.id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
      window.dispatchEvent(new Event(REQUEST_EVENT));
      setRequests(remaining);
      setDriverContacts((previous) => {
        const next = { ...previous };
        delete next[request.id];
        return next;
      });
      setSuccessMessage("Your mistaken request was deleted.");
    } catch (error) {
      setSuccessMessage(
        error instanceof Error ? error.message : "Could not delete this request."
      );
    } finally {
      setDeletingId("");
    }
  };

  const handleSaveEdit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!editingRequest) return;

    if (callerName.trim().length < 2) {
      setEditError("Please enter a valid caller name.");
      return;
    }

    if (contactNumber.trim().length < 7) {
      setEditError("Please enter a valid contact number.");
      return;
    }

    if (emergencyType.trim().length < 3) {
      setEditError("Please enter an emergency type.");
      return;
    }

    setSaving(true);
    setEditError("");

    try {
      const result = await updateRequest(editingRequest.id, {
        caller_name: callerName.trim(),
        contact_number: contactNumber.trim(),
        emergency_type: emergencyType.trim(),
        priority,
      });

      saveMobileBrowserRequest({
        id: result.request.id,
        caller_name: result.request.caller_name,
        contact_number: result.request.contact_number,
        pickup_address: result.request.pickup_address,
        emergency_type: result.request.emergency_type,
        priority: result.request.priority,
        status: result.request.status,
        created_at: result.request.created_at,
      });

      setEditingRequest(null);
      setSuccessMessage("Your request details were updated.");
      loadRequests();
    } catch (error) {
      setEditError(
        error instanceof Error
          ? error.message
          : "Could not update this request. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const cardStyle: React.CSSProperties = {
    padding: 16,
    border: "1px solid #e5e7eb",
    borderRadius: 17,
    background: "#ffffff",
    boxShadow: "0 3px 12px rgba(15, 23, 42, 0.035)",
  };

  const fieldStyle: React.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px 13px",
    border: "1px solid #d1d5db",
    borderRadius: 11,
    background: "#ffffff",
    color: "#111827",
    fontSize: 14,
    outline: "none",
  };

  return (
    <section
      style={{
        marginTop: 24,
        padding: 18,
        border: "1px solid #e5e7eb",
        borderRadius: 22,
        background: "#ffffff",
        color: "#111827",
        boxShadow: "0 8px 28px rgba(15, 23, 42, 0.045)",
      }}
    >
      {/* COLLAPSIBLE HEADER */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <button
          type="button"
          onClick={() => setIsExpanded((previous) => !previous)}
          aria-expanded={isExpanded}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 11,
            flex: 1,
            minWidth: 0,
            padding: 0,
            border: 0,
            background: "transparent",
            color: "#111827",
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              flexShrink: 0,
              display: "grid",
              placeItems: "center",
              borderRadius: 14,
              background: "#f3f4f6",
            }}
          >
            <ClipboardList size={22} />
          </div>

          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>
              My Recent Requests
            </h2>
            <p style={{ margin: "4px 0 0", color: "#6b7280", fontSize: 12 }}>
              {requests.length} saved request{requests.length === 1 ? "" : "s"}
            </p>
          </div>

          <ChevronDown
            size={20}
            style={{
              flexShrink: 0,
              transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
              transition: "transform 0.2s ease",
            }}
          />
        </button>

        <button
          type="button"
          onClick={loadRequests}
          aria-label="Refresh requests"
          style={{
            width: 39,
            height: 39,
            flexShrink: 0,
            borderRadius: 12,
            border: "1px solid #e5e7eb",
            background: "#ffffff",
            color: "#374151",
            display: "grid",
            placeItems: "center",
            cursor: "pointer",
          }}
        >
          <RefreshCw size={17} />
        </button>
      </div>

      {/* EXPANDABLE CONTENT */}
      {isExpanded && (
        <div style={{ marginTop: 18 }}>
          {successMessage && (
            <div
              role="status"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: 11,
                marginBottom: 13,
                borderRadius: 11,
                background: "#f0fdf4",
                color: "#166534",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              <CheckCircle2 size={17} />
              {successMessage}
            </div>
          )}

          {loading ? (
            <p style={{ color: "#6b7280", fontSize: 14 }}>
              Loading your requests...
            </p>
          ) : requests.length === 0 ? (
            <div
              style={{
                padding: "28px 12px",
                textAlign: "center",
                borderRadius: 15,
                background: "#f9fafb",
              }}
            >
              <ClipboardList
                size={30}
                color="#9ca3af"
                style={{ margin: "0 auto 10px" }}
              />
              <strong style={{ display: "block", fontSize: 14 }}>
                No requests yet
              </strong>
              <p style={{ color: "#6b7280", fontSize: 12, margin: "6px 0 0" }}>
                Your requests submitted through Find Nearest will appear here.
              </p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {requests.map((request) => (
                <article key={request.id} style={cardStyle}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: 10,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <span
                        style={{
                          color: "#6b7280",
                          fontSize: 10,
                          fontWeight: 800,
                          letterSpacing: 0.8,
                          textTransform: "uppercase",
                        }}
                      >
                        Emergency request
                      </span>

                      <h3
                        style={{
                          margin: "5px 0 0",
                          fontSize: 16,
                          fontWeight: 800,
                          overflowWrap: "anywhere",
                        }}
                      >
                        {request.emergency_type || "Emergency request"}
                      </h3>
                    </div>

                    <span
                      style={{
                        flexShrink: 0,
                        padding: "6px 9px",
                        borderRadius: 20,
                        background: "#f3f4f6",
                        color: "#374151",
                        fontSize: 10,
                        fontWeight: 800,
                        textTransform: "uppercase",
                      }}
                    >
                      {request.status || "Submitted"}
                    </span>
                  </div>

                  {driverContacts[request.id]?.assigned && (
                    <div style={{ marginTop: 13, padding: 13, borderRadius: 12, border: "1px solid #bbf7d0", background: "#f0fdf4", color: "#166534" }}>
                      <strong style={{ display: "block", fontSize: 13 }}>Driver & response timeline</strong>
                      <div style={{ display: "grid", gap: 9, marginTop: 10, fontSize: 12 }}>
                        <div><strong>Accepted by:</strong> {driverContacts[request.id].driver_name || "Driver assigned"}</div>
                        <div><strong>Accepted at:</strong> {driverContacts[request.id].accepted_at ? formatDate(driverContacts[request.id].accepted_at) : "Time unavailable"}</div>
                        <div><strong>Started at:</strong> {driverContacts[request.id].started_at ? formatDate(driverContacts[request.id].started_at) : "Not started yet"}</div>
                        <div><strong>Completed at:</strong> {driverContacts[request.id].completed_at ? formatDate(driverContacts[request.id].completed_at) : "Not completed yet"}</div>
                      </div>
                      {driverContacts[request.id].driver_phone ? (
                        <a href={`tel:${driverContacts[request.id].driver_phone}`} style={{ display: "inline-flex", alignItems: "center", gap: 7, marginTop: 11, padding: "9px 12px", borderRadius: 9, background: "#15803d", color: "#ffffff", textDecoration: "none", fontSize: 12, fontWeight: 700 }}>
                          <Phone size={15} /> Call driver · {driverContacts[request.id].driver_phone}
                        </a>
                      ) : (
                        <span style={{ display: "block", marginTop: 7, fontSize: 11 }}>Driver contact number is not available.</span>
                      )}
                    </div>
                  )}

                  <div
                    style={{
                      display: "grid",
                      gap: 9,
                      marginTop: 15,
                      color: "#4b5563",
                      fontSize: 12,
                    }}
                  >
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <UserRound size={15} color="#6b7280" />
                      <span>{request.caller_name || "Name not provided"}</span>
                    </div>

                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <Phone size={15} color="#6b7280" />
                      <span>
                        {request.contact_number || "Contact not provided"}
                      </span>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "flex-start",
                        lineHeight: 1.5,
                      }}
                    >
                      <MapPin
                        size={15}
                        color="#6b7280"
                        style={{ flexShrink: 0, marginTop: 1 }}
                      />
                      <span>{request.pickup_address}</span>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 8,
                      marginTop: 14,
                      paddingTop: 12,
                      borderTop: "1px solid #f3f4f6",
                      color: "#6b7280",
                      fontSize: 11,
                    }}
                  >
                    <span>
                      Priority:{" "}
                      <strong style={{ color: "#374151" }}>
                        {request.priority || "Normal"}
                      </strong>
                    </span>

                    <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                      <Clock3 size={12} />
                      {formatDate(request.created_at)}
                    </span>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 8, marginTop: 14 }}>
                    <button
                      type="button"
                      onClick={() => openEdit(request)}
                      disabled={(request.status || "").toLowerCase() !== "pending" || Boolean(deletingId)}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                        padding: "11px 10px",
                        border: "1px solid #d1d5db",
                        borderRadius: 11,
                        background: "#f9fafb",
                        color: "#111827",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <Pencil size={15} /> Edit Request
                    </button>
                    {(request.status || "").toLowerCase() === "pending" && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteRequest(request)}
                        disabled={Boolean(deletingId)}
                        style={{
                          width: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 8,
                          padding: "12px 10px",
                          border: "1px solid #fecaca",
                          borderRadius: 11,
                          background: "#fff1f2",
                          color: "#b91c1c",
                          fontSize: 14,
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        {deletingId === request.id ? <RefreshCw size={16} /> : <Trash2 size={16} />}
                        {deletingId === request.id ? "Deleting..." : "Delete Request"}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          <p style={{ color: "#9ca3af", fontSize: 10, margin: "15px 0 0" }}>
            Local browser history · Demonstration only · Not a live dispatch record
          </p>
        </div>
      )}

      {/* EDIT MODAL */}
      {editingRequest && (
        <div
          role="presentation"
          onClick={closeEdit}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            background: "rgba(15, 23, 42, 0.55)",
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-request-title"
            onClick={(event) => event.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 440,
              maxHeight: "90vh",
              overflowY: "auto",
              padding: 20,
              borderRadius: 20,
              background: "#ffffff",
              color: "#111827",
              boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                marginBottom: 18,
              }}
            >
              <div>
                <h3
                  id="edit-request-title"
                  style={{ margin: 0, fontSize: 19, fontWeight: 800 }}
                >
                  Edit Request
                </h3>
                <p style={{ margin: "5px 0 0", color: "#6b7280", fontSize: 12 }}>
                  Update your contact and emergency details
                </p>
              </div>

              <button
                type="button"
                onClick={closeEdit}
                aria-label="Close edit form"
                disabled={saving}
                style={{
                  width: 35,
                  height: 35,
                  border: "1px solid #e5e7eb",
                  borderRadius: 10,
                  background: "#ffffff",
                  color: "#374151",
                  cursor: "pointer",
                }}
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit}>
              <div style={{ display: "grid", gap: 14 }}>
                <label style={{ display: "grid", gap: 7 }}>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>
                    Caller name
                  </span>
                  <input
                    value={callerName}
                    onChange={(event) => setCallerName(event.target.value)}
                    required
                    minLength={2}
                    maxLength={100}
                    autoComplete="name"
                    style={fieldStyle}
                    placeholder="Enter caller name"
                  />
                </label>

                <label style={{ display: "grid", gap: 7 }}>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>
                    Contact number
                  </span>
                  <input
                    type="tel"
                    value={contactNumber}
                    onChange={(event) => setContactNumber(event.target.value)}
                    required
                    minLength={7}
                    maxLength={20}
                    autoComplete="tel"
                    style={fieldStyle}
                    placeholder="Enter contact number"
                  />
                </label>

                <label style={{ display: "grid", gap: 7 }}>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>
                    Emergency type
                  </span>
                  <input
                    value={emergencyType}
                    onChange={(event) => setEmergencyType(event.target.value)}
                    required
                    minLength={3}
                    maxLength={80}
                    style={fieldStyle}
                    placeholder="e.g. Medical emergency"
                  />
                </label>

                <label style={{ display: "grid", gap: 7 }}>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>
                    Priority
                  </span>
                  <select
                    value={priority}
                    onChange={(event) => setPriority(event.target.value)}
                    style={fieldStyle}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </label>
              </div>

              {editError && (
                <div
                  role="alert"
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 8,
                    marginTop: 14,
                    padding: 11,
                    borderRadius: 10,
                    background: "#fef2f2",
                    color: "#b91c1c",
                    fontSize: 12,
                  }}
                >
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  {editError}
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  gap: 9,
                  marginTop: 20,
                }}
              >
                <button
                  type="button"
                  onClick={closeEdit}
                  disabled={saving}
                  style={{
                    flex: 1,
                    padding: 12,
                    border: "1px solid #d1d5db",
                    borderRadius: 11,
                    background: "#ffffff",
                    color: "#374151",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    flex: 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 7,
                    padding: 12,
                    border: "1px solid #111827",
                    borderRadius: 11,
                    background: "#111827",
                    color: "#ffffff",
                    fontWeight: 700,
                    cursor: saving ? "wait" : "pointer",
                    opacity: saving ? 0.65 : 1,
                  }}
                >
                  <CheckCircle2 size={16} />
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>

            <p
              style={{
                margin: "14px 0 0",
                color: "#9ca3af",
                fontSize: 10,
                lineHeight: 1.5,
                textAlign: "center",
              }}
            >
              Demonstration request editing only. This does not contact
              emergency services or dispatch an ambulance.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
