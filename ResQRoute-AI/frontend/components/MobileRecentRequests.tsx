
"use client";

import { useCallback, useEffect, useState } from "react";
import { Clock3, MapPin, RefreshCw, ClipboardList } from "lucide-react";

export type MobileBrowserRequest = {
  id: string;
  caller_name: string;
  pickup_address: string;
  emergency_type: string;
  priority: string;
  status: string;
  created_at: string;
};

const STORAGE_KEY = "resqroute_mobile_browser_requests";
const REQUEST_EVENT = "resqroute:mobile-request-created";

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
  const [requests, setRequests] = useState<MobileBrowserRequest[]>([]);
  const [loading, setLoading] = useState(true);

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

  const formatDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "Date unavailable"
      : date.toLocaleString();
  };

  return (
    <section
      style={{
        marginTop: 24,
        padding: 18,
        border: "1px solid #e5e7eb",
        borderRadius: 20,
        background: "#ffffff",
        color: "#111827",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <span
            style={{
              color: "#15803d",
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            YOUR ACTIVITY
          </span>
          <h2 style={{ margin: "5px 0 0", fontSize: 20 }}>
            My Recent Requests
          </h2>
          <p style={{ margin: "5px 0 0", color: "#6b7280", fontSize: 12 }}>
            Requests submitted from this browser
          </p>
        </div>

        <button
          type="button"
          onClick={loadRequests}
          aria-label="Refresh requests"
          style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            border: "1px solid #e5e7eb",
            background: "#f9fafb",
            color: "#374151",
            display: "grid",
            placeItems: "center",
            cursor: "pointer",
          }}
        >
          <RefreshCw size={17} />
        </button>
      </div>

      {loading ? (
        <p style={{ color: "#6b7280", fontSize: 14 }}>
          Loading your requests...
        </p>
      ) : requests.length === 0 ? (
        <div
          style={{
            padding: "24px 12px",
            textAlign: "center",
            borderRadius: 14,
            background: "#f9fafb",
          }}
        >
          <ClipboardList
            size={28}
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
            <article
              key={request.id}
              style={{
                padding: 14,
                border: "1px solid #e5e7eb",
                borderRadius: 14,
                background: "#ffffff",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                <strong style={{ fontSize: 14 }}>
                  {request.emergency_type || "Emergency request"}
                </strong>
                <span
                  style={{
                    padding: "5px 8px",
                    borderRadius: 20,
                    background: "#f0fdf4",
                    color: "#15803d",
                    fontSize: 10,
                    fontWeight: 800,
                    textTransform: "uppercase",
                  }}
                >
                  {request.status || "Submitted"}
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 7,
                  color: "#4b5563",
                  fontSize: 12,
                  lineHeight: 1.5,
                }}
              >
                <MapPin size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{request.pickup_address}</span>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 8,
                  marginTop: 12,
                  paddingTop: 10,
                  borderTop: "1px solid #f3f4f6",
                  color: "#6b7280",
                  fontSize: 11,
                }}
              >
                <span>
                  Priority: {request.priority || "Normal"}
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <Clock3 size={12} />
                  {formatDate(request.created_at)}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      <p style={{ color: "#9ca3af", fontSize: 10, margin: "14px 0 0" }}>
        Local browser history · Demonstration only · Not a live dispatch record
      </p>
    </section>
  );
}

