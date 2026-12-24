
"use client";

import { useCallback, useEffect, useState } from "react";
import { Ambulance, CheckCircle2, Lock, RefreshCw } from "lucide-react";
import { getDriverToken } from "../lib/api";

type AvailableAmbulance = {
  id: string;
  vehicle_code: string;
  operator_name: string;
  vehicle_type: string;
  status: string;
};

type SelectedAmbulance = {
  ambulance_id: string;
  vehicle_code: string;
  operator_name: string;
  vehicle_type: string;
  status: string;
};

type SelectionResponse = {
  mode: string;
  selected_ambulance: SelectedAmbulance | null;
  available_ambulances: AvailableAmbulance[];
  switching_locked: boolean;
  message: string;
};

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

export default function DriverAmbulanceSelection() {
  const [data, setData] = useState<SelectionResponse | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadSelection = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = getDriverToken();

      if (!token) {
        throw new Error("Please log in as a driver first.");
      }

      const response = await fetch(
        `${API_BASE}/api/v1/driver/ambulance-selection`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        }
      );

      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          body?.detail || "Could not load ambulance selection."
        );
      }

      const result = body as SelectionResponse;

      setData(result);
      setSelectedId(
        result.selected_ambulance?.ambulance_id || ""
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load ambulance selection."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSelection();
  }, [loadSelection]);

  const handleSave = async () => {
    if (!selectedId || saving || data?.switching_locked) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const token = getDriverToken();

      if (!token) {
        throw new Error("Please log in as a driver first.");
      }

      const response = await fetch(
        `${API_BASE}/api/v1/driver/ambulance-selection`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            ambulance_id: selectedId,
          }),
          cache: "no-store",
        }
      );

      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          body?.detail || "Could not save ambulance selection."
        );
      }

      setNotice(
        body?.message || "Ambulance selected successfully."
      );

      await loadSelection();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save ambulance selection."
      );
      await loadSelection();
    } finally {
      setSaving(false);
    }
  };

  const selected = data?.selected_ambulance || null;

  const selectionChanged =
    Boolean(selectedId) &&
    selectedId !== selected?.ambulance_id;

  return (
    <>
      <section className="driver-section driver-ambulance-selection">
        <div className="driver-section-heading">
          <div>
            <span className="driver-section-kicker">
              VEHICLE CONTROL
            </span>
            <h2>My Ambulance</h2>
          </div>

          {data?.switching_locked ? (
            <span className="driver-lock-pill">
              <Lock size={13} />
              Locked
            </span>
          ) : (
            <span className="driver-count">Switch available</span>
          )}
        </div>

        {loading ? (
          <div className="driver-empty">
            <RefreshCw size={21} className="driver-spin" />
            Loading available ambulances...
          </div>
        ) : (
          <>
            {selected ? (
              <div className="driver-selected-ambulance">
                <div className="driver-selected-icon">
                  <Ambulance size={25} />
                </div>

                <div>
                  <small>CURRENTLY SELECTED VEHICLE</small>
                  <strong>{selected.vehicle_code}</strong>
                  <span>
                    {selected.vehicle_type} · {selected.operator_name}
                  </span>
                  <span className="driver-selected-status">
                    Status: {selected.status}
                  </span>
                </div>

                <CheckCircle2
                  className="driver-selected-check"
                  size={21}
                />
              </div>
            ) : (
              <div className="driver-empty">
                <Ambulance size={28} />
                <h3>No ambulance selected</h3>
                <p>Select an available demonstration ambulance below.</p>
              </div>
            )}

            {data?.switching_locked ? (
              <div className="driver-selection-locked">
                <Lock size={17} />
                <span>
                  Your ambulance is locked to the active assignment.
                  Complete the assignment before switching vehicles.
                </span>
              </div>
            ) : (
              <>
                <label
                  className="driver-select-label"
                  htmlFor="driver-global-ambulance"
                >
                  Choose an available ambulance
                </label>

                <select
                  id="driver-global-ambulance"
                  value={selectedId}
                  onChange={(event) =>
                    setSelectedId(event.target.value)
                  }
                  disabled={saving || data?.available_ambulances.length === 0}
                >
                  <option value="">Select an ambulance</option>

                  {data?.available_ambulances.map((ambulance) => (
                    <option key={ambulance.id} value={ambulance.id}>
                      {ambulance.vehicle_code} — {ambulance.vehicle_type}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className="driver-button driver-button-primary driver-full-button"
                  onClick={() => void handleSave()}
                  disabled={
                    saving ||
                    !selectedId ||
                    !selectionChanged
                  }
                >
                  {saving ? (
                    <RefreshCw size={16} className="driver-spin" />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}
                  {saving ? "Saving selection..." : "Confirm ambulance"}
                </button>

                {data?.available_ambulances.length === 0 && (
                  <p className="driver-help-text">
                    No available demonstration ambulances are currently
                    listed.
                  </p>
                )}
              </>
            )}
          </>
        )}

        {error && (
          <div className="driver-inline-error" role="alert">
            {error}
          </div>
        )}

        {notice && (
          <p className="driver-selection-notice" role="status">
            <CheckCircle2 size={15} />
            {notice}
          </p>
        )}

        <p className="driver-help-text">
          This selection is saved to your driver account. It is a
          demonstration vehicle selection, not a real-world vehicle
          reservation.
        </p>
      </section>

      <style jsx global>{`
        .driver-ambulance-selection .driver-selected-ambulance {
          display: flex;
          align-items: center;
          gap: 13px;
          padding: 15px;
          border: 1px solid #31583c;
          border-radius: 12px;
          background: #112219;
        }

        .driver-selected-icon {
          display: grid;
          place-items: center;
          width: 48px;
          height: 48px;
          flex: 0 0 auto;
          border-radius: 11px;
          color: #79e39a;
          background: #1a3524;
        }

        .driver-selected-ambulance > div:nth-child(2) {
          display: grid;
          gap: 4px;
          flex: 1;
        }

        .driver-selected-ambulance small {
          color: #8ca795;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .driver-selected-ambulance strong {
          color: #f0faf2;
          font-size: 19px;
        }

        .driver-selected-ambulance span {
          color: #a9bbae;
          font-size: 12px;
        }

        .driver-selected-ambulance .driver-selected-status {
          color: #8de3a4;
          text-transform: capitalize;
        }

        .driver-selected-check {
          flex: 0 0 auto;
          color: #75df95;
        }

        .driver-lock-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 6px 10px;
          border: 1px solid #634b2b;
          border-radius: 30px;
          color: #f0cb85;
          background: #2a2114;
          font-size: 11px;
          font-weight: 750;
        }

        .driver-selection-locked {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          margin-top: 13px;
          padding: 12px;
          border: 1px solid #59482a;
          border-radius: 10px;
          color: #e6d2a6;
          background: #211c12;
          font-size: 12px;
          line-height: 1.55;
        }

        .driver-selection-locked svg {
          flex: 0 0 auto;
        }

        .driver-ambulance-selection select {
          display: block;
          width: 100%;
          min-height: 46px;
          margin-top: 8px;
          padding: 10px 12px;
          border: 1px solid #35483a;
          border-radius: 9px;
          color: #e7f2e9;
          background: #0b130e;
          font: inherit;
          font-size: 13px;
        }

        .driver-ambulance-selection select:focus {
          outline: 1px solid #65df8a;
          border-color: #65df8a;
        }

        .driver-selection-notice {
          display: flex;
          align-items: center;
          gap: 7px;
          margin: 12px 0 0;
          color: #9ceab0;
          font-size: 12px;
        }

        /* The global My Ambulance panel replaces the old
           per-request ambulance selector. */
        .driver-request-card .driver-select-label,
        .driver-request-card select {
          display: none !important;
        }
      `}</style>
    </>
  );
}
