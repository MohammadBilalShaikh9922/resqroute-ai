
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { saveMobileBrowserRequest } from "./MobileRecentRequests";

import {
  Ambulance,
  Building2,
  Crosshair,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Star,
  Siren,
  CheckCircle2,
  Clock3,
  Navigation,
  LocateFixed,
  Activity,
  MapPinned,
} from "lucide-react";

import {
  createRequest,
  getAmbulances,
  getHospitals,
  getMobileGuestProfile,
  getOrCreateMobileProfileId,
} from "../lib/api";

const PuneMap = dynamic(() => import("./PuneMap"), {
  ssr: false,
  loading: () => (
    <div className="nearest-map-loading">
      <MapPinned size={24} />
      <span>Loading interactive Pune map…</span>
    </div>
  ),
});

type AmbulanceRecord =
  Awaited<ReturnType<typeof getAmbulances>>[number];

type HospitalRecord =
  Awaited<ReturnType<typeof getHospitals>>[number];

type CreatedRequest =
  Awaited<ReturnType<typeof createRequest>>;

type PickupLocation = {
  latitude: number;
  longitude: number;
};

type NearbyAmbulance = {
  record: AmbulanceRecord;
  distance: number;
};

type NearbyHospital = {
  record: HospitalRecord;
  distance: number;
};

type RequestPriority = "high" | "critical";

function validCoordinates(
  latitude: unknown,
  longitude: unknown
): boolean {
  if (
    latitude === null ||
    latitude === undefined ||
    longitude === null ||
    longitude === undefined ||
    String(latitude).trim() === "" ||
    String(longitude).trim() === ""
  ) {
    return false;
  }

  const lat = Number(latitude);
  const lon = Number(longitude);

  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function distanceInKm(
  first: PickupLocation,
  second: PickupLocation
): number {
  const earthRadius = 6371;
  const toRadians = (degrees: number) =>
    (degrees * Math.PI) / 180;

  const latitudeDifference = toRadians(
    second.latitude - first.latitude
  );

  const longitudeDifference = toRadians(
    second.longitude - first.longitude
  );

  const a =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(toRadians(first.latitude)) *
      Math.cos(toRadians(second.latitude)) *
      Math.sin(longitudeDifference / 2) ** 2;

  return (
    earthRadius *
    2 *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  );
}

function getDistance(
  pickup: PickupLocation,
  latitude: unknown,
  longitude: unknown
): number | null {
  if (!validCoordinates(latitude, longitude)) {
    return null;
  }

  return distanceInKm(pickup, {
    latitude: Number(latitude),
    longitude: Number(longitude),
  });
}

function formatDistance(distance: number): string {
  return distance < 1
    ? `${(distance * 1000).toFixed(0)} m`
    : `${distance.toFixed(2)} km`;
}

type NearestFinderProps = {
  showRoutePlanner?: boolean;
  mobileMapStyle?: boolean;
};

export default function NearestFinder({
  showRoutePlanner = true,
  mobileMapStyle = false,
}: NearestFinderProps) {
  const [ambulances, setAmbulances] =
    useState<AmbulanceRecord[]>([]);

  const [hospitals, setHospitals] =
    useState<HospitalRecord[]>([]);

  const [pickup, setPickup] =
    useState<PickupLocation | null>(null);

  const [latitudeInput, setLatitudeInput] = useState("");
  const [longitudeInput, setLongitudeInput] = useState("");
  const [locationSource, setLocationSource] = useState("");

  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [dataError, setDataError] = useState("");

  const [submittingPriority, setSubmittingPriority] =
    useState<RequestPriority | null>(null);

  const [requestError, setRequestError] = useState("");
  const [callerName, setCallerName] = useState("");
  const [contactNumber, setContactNumber] = useState("");

  const [profilePrefillStatus, setProfilePrefillStatus] =
    useState<"loading" | "loaded" | "unavailable">("loading");

  const [createdRequest, setCreatedRequest] =
    useState<CreatedRequest | null>(null);

  const automaticLocationRequested = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const loadSavedProfile = async () => {
      try {
        const profileId = getOrCreateMobileProfileId();
        const profile = await getMobileGuestProfile(profileId);

        if (cancelled) {
          return;
        }

        setCallerName((current) =>
          current.trim() ? current : profile.full_name || ""
        );

        setContactNumber((current) =>
          current.trim() ? current : profile.phone || ""
        );

        setProfilePrefillStatus("loaded");
      } catch {
        if (!cancelled) {
          setProfilePrefillStatus("unavailable");
        }
      }
    };

    void loadSavedProfile();

    return () => {
      cancelled = true;
    };
  }, []);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setDataError("");

    try {
      const [ambulanceRecords, hospitalRecords] =
        await Promise.all([
          getAmbulances(),
          getHospitals(),
        ]);

      setAmbulances(ambulanceRecords);
      setHospitals(hospitalRecords);
    } catch (e) {
      setDataError(
        e instanceof Error
          ? e.message
          : "Could not load ambulance and hospital records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const selectPickup = useCallback(
    (location: PickupLocation, source: string) => {
      setPickup(location);
      setLatitudeInput(location.latitude.toFixed(6));
      setLongitudeInput(location.longitude.toFixed(6));
      setLocationSource(source);
      setError("");
      setCreatedRequest(null);
      setRequestError("");
    },
    []
  );

  const useCurrentLocation = useCallback(
    (automatic = false) => {
      setError("");

      if (!navigator.geolocation) {
        setError(
          "Geolocation is not supported by this browser. Please select a location manually."
        );
        return;
      }

      setLocating(true);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          selectPickup(
            {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            },
            "Browser GPS"
          );

          setLocating(false);
        },
        (locationError) => {
          let message =
            "Could not obtain your current location.";

          if (locationError.code === 1) {
            message =
              "Location permission was denied. Allow location access in your browser settings, or select a point manually.";
          } else if (locationError.code === 2) {
            message =
              "Your current location is unavailable. Try again or select a point manually.";
          } else if (locationError.code === 3) {
            message =
              "Location request timed out. Please try again.";
          }

          if (automatic) {
            message =
              "Automatic location detection was unsuccessful. You can click Use my location to retry or select a location manually. " +
              message;
          }

          setError(message);
          setLocating(false);
        },
        {
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 30000,
        }
      );
    },
    [selectPickup]
  );

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    if (automaticLocationRequested.current) {
      return;
    }

    automaticLocationRequested.current = true;
    useCurrentLocation(true);
  }, [useCurrentLocation]);

  function applyManualCoordinates() {
    const latitude = Number(latitudeInput);
    const longitude = Number(longitudeInput);

    if (
      latitudeInput.trim() === "" ||
      longitudeInput.trim() === "" ||
      !validCoordinates(latitude, longitude)
    ) {
      setError("Enter valid latitude and longitude values.");
      return;
    }

    selectPickup(
      { latitude, longitude },
      "Manually entered coordinates"
    );
  }

  async function submitDemoRequest(
    priority: RequestPriority
  ) {
    if (!pickup) {
      setRequestError(
        "Please detect or select a pickup location first."
      );
      return;
    }

    if (callerName.trim().length < 2) {
      setRequestError("Please enter your name.");
      return;
    }

    if (contactNumber.trim().length < 7) {
      setRequestError("Please enter a valid contact number.");
      return;
    }

    if (submittingPriority !== null) {
      return;
    }

    setSubmittingPriority(priority);
    setRequestError("");
    setCreatedRequest(null);

    try {
      const mobileProfileId = getOrCreateMobileProfileId();
      const result = await createRequest({
        mobile_profile_id: mobileProfileId,
        caller_name: callerName.trim(),
        contact_number: contactNumber.trim(),
        pickup_address: `GPS pickup: ${pickup.latitude.toFixed(6)}, ${pickup.longitude.toFixed(6)}`,
        emergency_type: "General Emergency",
        priority,
        notes:
          "Demo request created from the selected browser or map location. No ambulance dispatch or assignment triggered.",
        latitude: pickup.latitude,
        longitude: pickup.longitude,
        preferred_ambulance_id:
          nearestAvailableAmbulance?.record.id ?? null,
      });

      saveMobileBrowserRequest({
        id: result.id,
        caller_name: result.caller_name,
        contact_number: result.contact_number,
        pickup_address: result.pickup_address,
        emergency_type: result.emergency_type,
        priority: result.priority,
        status: result.status,
        created_at: result.created_at,
      });

      setCreatedRequest(result);
    } catch (e) {
      setRequestError(
        e instanceof Error
          ? e.message
          : "Could not create the demonstration request. Please try again."
      );
    } finally {
      setSubmittingPriority(null);
    }
  }

  const nearbyAmbulances: NearbyAmbulance[] = pickup
    ? ambulances
        .map((record) => {
          const distance = getDistance(
            pickup,
            record.latitude,
            record.longitude
          );

          return distance === null
            ? null
            : { record, distance };
        })
        .filter(
          (item): item is NearbyAmbulance => item !== null
        )
        .sort((a, b) => a.distance - b.distance)
    : [];

  const nearbyHospitals: NearbyHospital[] = pickup
    ? hospitals
        .map((record) => {
          const distance = getDistance(
            pickup,
            record.latitude,
            record.longitude
          );

          return distance === null
            ? null
            : { record, distance };
        })
        .filter(
          (item): item is NearbyHospital => item !== null
        )
        .sort((a, b) => a.distance - b.distance)
    : [];

  const topFiveAvailableAmbulances = nearbyAmbulances
    .filter(
      ({ record }) =>
        String(record.status || "").toLowerCase() ===
        "available"
    )
    .slice(0, 5);

  const nearestAvailableAmbulance =
    topFiveAvailableAmbulances[0] ?? null;

  const nearestActiveHospital =
    nearbyHospitals.find(
      ({ record }) => record.is_active === true
    ) ?? null;
    return (
    <div className="resq-nearest-root">
      <style jsx>{`
        .resq-nearest-root {
          --rn-bg: #080f0b;
          --rn-surface: #0d1711;
          --rn-surface-2: #111e16;
          --rn-border: rgba(133, 183, 145, 0.15);
          --rn-green: #55df78;
          --rn-green-soft: rgba(85, 223, 120, 0.1);
          --rn-muted: #91a397;
          --rn-text: #edf7ef;
          display: grid;
          gap: 18px;
          width: 100%;
          min-width: 0;
          max-width: 100%;
          color: var(--rn-text);
          box-sizing: border-box;
        }

        .resq-nearest-root *,
        .resq-nearest-root *::before,
        .resq-nearest-root *::after {
          box-sizing: border-box;
        }

        .resq-nearest-root .rn-panel {
          position: relative;
          min-width: 0;
          width: 100%;
          padding: 22px;
          overflow: hidden;
          border: 1px solid var(--rn-border);
          border-radius: 17px;
          background:
            radial-gradient(
              circle at 100% 0%,
              rgba(85, 223, 120, 0.055),
              transparent 34%
            ),
            var(--rn-surface);
          box-shadow: 0 10px 35px rgba(0, 0, 0, 0.12);
        }

        .resq-nearest-root .rn-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 14px;
          margin-bottom: 20px;
        }

        .resq-nearest-root .rn-heading-main {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          min-width: 0;
        }

        .resq-nearest-root .rn-heading-icon {
          display: grid;
          flex: 0 0 42px;
          width: 42px;
          height: 42px;
          place-items: center;
          border: 1px solid rgba(85, 223, 120, 0.2);
          border-radius: 12px;
          background: var(--rn-green-soft);
          color: var(--rn-green);
        }

        .resq-nearest-root .rn-heading h2 {
          margin: 0;
          color: var(--rn-text);
          font-size: 18px;
          line-height: 1.4;
          font-weight: 750;
          letter-spacing: -0.35px;
          overflow-wrap: anywhere;
        }

        .resq-nearest-root .rn-heading p {
          margin: 5px 0 0;
          color: var(--rn-muted);
          font-size: 12px;
          line-height: 1.65;
        }

        .resq-nearest-root .rn-eyebrow {
          display: block;
          margin-bottom: 5px;
          color: var(--rn-green);
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.5px;
          text-transform: uppercase;
        }

        .resq-nearest-root .rn-heading-symbol {
          flex: 0 0 auto;
          color: var(--rn-green);
          opacity: 0.85;
        }

        .resq-nearest-root .rn-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-bottom: 18px;
        }

        .resq-nearest-root .rn-button {
          display: inline-flex;
          min-height: 43px;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 11px 15px;
          border: 1px solid transparent;
          border-radius: 10px;
          font-size: 12px;
          font-weight: 750;
          line-height: 1.35;
          text-align: center;
          cursor: pointer;
          transition:
            transform 160ms ease,
            background 160ms ease,
            border-color 160ms ease;
        }

        .resq-nearest-root .rn-button:hover:not(:disabled) {
          transform: translateY(-1px);
        }

        .resq-nearest-root .rn-button:disabled {
          cursor: not-allowed;
          opacity: 0.55;
        }

        .resq-nearest-root .rn-button-primary {
          border-color: rgba(85, 223, 120, 0.35);
          background: var(--rn-green);
          color: #06130a;
        }

        .resq-nearest-root .rn-button-primary:hover:not(:disabled) {
          background: #70eb8e;
        }

        .resq-nearest-root .rn-button-secondary {
          border-color: var(--rn-border);
          background: #142219;
          color: #d6e7d9;
        }

        .resq-nearest-root .rn-button-secondary:hover:not(:disabled) {
          border-color: rgba(85, 223, 120, 0.4);
          background: #192c20;
        }

        .resq-nearest-root .rn-coordinate-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
          margin-bottom: 13px;
        }

        .resq-nearest-root .rn-field {
          display: grid;
          min-width: 0;
          gap: 7px;
        }

        .resq-nearest-root .rn-field label,
        .resq-nearest-root .rn-label {
          color: #cbdccf;
          font-size: 11px;
          font-weight: 700;
        }

        .resq-nearest-root .rn-input {
          display: block;
          width: 100%;
          min-width: 0;
          min-height: 45px;
          padding: 11px 13px;
          border: 1px solid rgba(145, 163, 151, 0.22);
          border-radius: 9px;
          outline: none;
          background: #08110b;
          color: #f1f8f2;
          font-family: inherit;
          font-size: 14px;
          transition: border-color 160ms ease;
        }

        .resq-nearest-root .rn-input::placeholder {
          color: #607166;
        }

        .resq-nearest-root .rn-input:focus {
          border-color: var(--rn-green);
          box-shadow: 0 0 0 3px rgba(85, 223, 120, 0.08);
        }

        .resq-nearest-root .rn-location-status {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          margin-top: 16px;
          padding: 13px;
          border: 1px solid rgba(85, 223, 120, 0.2);
          border-radius: 11px;
          background: rgba(85, 223, 120, 0.07);
          color: #d8f8df;
          font-size: 12px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .resq-nearest-root .rn-location-status svg {
          flex: 0 0 auto;
          margin-top: 1px;
          color: var(--rn-green);
        }

        .resq-nearest-root .rn-location-status strong {
          display: block;
          margin-bottom: 3px;
          color: var(--rn-green);
        }

        .resq-nearest-root .rn-location-status p {
          margin: 0;
          color: #c3d8c8;
          font-variant-numeric: tabular-nums;
        }

        .resq-nearest-root .rn-empty {
          display: flex;
          min-height: 115px;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 20px;
          border: 1px dashed rgba(145, 163, 151, 0.22);
          border-radius: 12px;
          background: rgba(255, 255, 255, 0.015);
          color: var(--rn-muted);
          text-align: center;
        }

        .resq-nearest-root .rn-empty svg {
          color: var(--rn-green);
        }

        .resq-nearest-root .rn-empty strong {
          color: #dcebe0;
          font-size: 13px;
        }

        .resq-nearest-root .rn-empty span {
          max-width: 420px;
          font-size: 11px;
          line-height: 1.6;
        }

        .resq-nearest-root .rn-alert {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          margin-top: 13px;
          padding: 12px;
          border: 1px solid rgba(248, 113, 113, 0.25);
          border-radius: 10px;
          background: rgba(127, 29, 29, 0.16);
          color: #fecaca;
          font-size: 12px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .resq-nearest-root .rn-alert svg {
          flex: 0 0 auto;
          margin-top: 1px;
        }

        .resq-nearest-root .rn-resource-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
        }

        .resq-nearest-root .rn-resource-card {
          position: relative;
          min-width: 0;
          padding: 18px;
          overflow: hidden;
          border: 1px solid var(--rn-border);
          border-radius: 13px;
          background: var(--rn-surface-2);
        }

        .resq-nearest-root .rn-resource-card.ambulance {
          border-color: rgba(85, 223, 120, 0.24);
          background:
            radial-gradient(
              circle at 100% 0%,
              rgba(85, 223, 120, 0.1),
              transparent 55%
            ),
            #101e15;
        }

        .resq-nearest-root .rn-resource-card.hospital {
          border-color: rgba(103, 180, 214, 0.2);
          background:
            radial-gradient(
              circle at 100% 0%,
              rgba(103, 180, 214, 0.1),
              transparent 55%
            ),
            #101a20;
        }

        .resq-nearest-root .rn-resource-title {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #cfe5d3;
          font-size: 11px;
          font-weight: 750;
          line-height: 1.5;
        }

        .resq-nearest-root .rn-resource-title svg {
          flex: 0 0 auto;
          color: var(--rn-green);
        }

        .resq-nearest-root .hospital .rn-resource-title svg {
          color: #7dc9e8;
        }

        .resq-nearest-root .rn-resource-card h3 {
          margin: 16px 0 0;
          color: #f0f8f1;
          font-size: 17px;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }

        .resq-nearest-root .rn-distance {
          margin-top: 7px;
          color: var(--rn-green);
          font-size: 27px;
          font-weight: 850;
          letter-spacing: -0.8px;
          font-variant-numeric: tabular-nums;
        }

        .resq-nearest-root .hospital .rn-distance {
          color: #83cce8;
        }

        .resq-nearest-root .rn-resource-detail {
          margin: 9px 0 13px;
          color: var(--rn-muted);
          font-size: 11px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .resq-nearest-root .rn-status {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 9px;
          border: 1px solid rgba(85, 223, 120, 0.2);
          border-radius: 7px;
          background: rgba(85, 223, 120, 0.08);
          color: #9af0ae;
          font-size: 10px;
          font-weight: 750;
          line-height: 1.4;
        }

        .resq-nearest-root .rn-status::before {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: currentColor;
          content: "";
        }

        .resq-nearest-root .rn-status.inactive {
          border-color: rgba(248, 113, 113, 0.2);
          background: rgba(248, 113, 113, 0.07);
          color: #fca5a5;
        }

        .resq-nearest-root .rn-footnote {
          margin: 13px 0 0;
          color: #809287;
          font-size: 10px;
          line-height: 1.65;
        }

        .resq-nearest-root .rn-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
          margin-bottom: 16px;
        }

        .resq-nearest-root .rn-pickup-summary {
          margin-bottom: 17px;
        }

        .resq-nearest-root .rn-priority-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .resq-nearest-root .rn-priority-button {
          display: flex;
          min-height: 54px;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 13px;
          border: 1px solid;
          border-radius: 11px;
          font-size: 12px;
          font-weight: 850;
          cursor: pointer;
          transition: transform 160ms ease, opacity 160ms ease;
        }

        .resq-nearest-root .rn-priority-button:hover:not(:disabled) {
          transform: translateY(-2px);
        }

        .resq-nearest-root .rn-priority-button:disabled {
          cursor: not-allowed;
          opacity: 0.55;
        }

        .resq-nearest-root .rn-priority-high {
          border-color: rgba(245, 158, 11, 0.35);
          background: rgba(245, 158, 11, 0.09);
          color: #fbbf24;
        }

        .resq-nearest-root .rn-priority-critical {
          border-color: rgba(248, 113, 113, 0.35);
          background: rgba(248, 113, 113, 0.09);
          color: #fca5a5;
        }

        .resq-nearest-root .rn-success {
          margin-top: 16px;
          padding: 16px;
          border: 1px solid rgba(85, 223, 120, 0.3);
          border-radius: 12px;
          background: rgba(85, 223, 120, 0.075);
          color: #d9f8df;
          overflow-wrap: anywhere;
        }

        .resq-nearest-root .rn-success-heading {
          display: flex;
          align-items: center;
          gap: 9px;
          color: var(--rn-green);
          font-size: 13px;
          font-weight: 850;
        }

        .resq-nearest-root .rn-success p {
          margin: 8px 0 0;
          color: #c6ddcc;
          font-size: 11px;
          line-height: 1.6;
        }

        .resq-nearest-root .rn-warning {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          margin-top: 16px;
          padding: 13px;
          border: 1px solid rgba(245, 158, 11, 0.2);
          border-radius: 11px;
          background: rgba(245, 158, 11, 0.055);
          color: #e7d5ad;
          font-size: 11px;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .resq-nearest-root .rn-warning svg {
          flex: 0 0 auto;
          margin-top: 2px;
          color: #eab75b;
        }

        .resq-nearest-root .rn-warning strong {
          display: block;
          margin-bottom: 3px;
          color: #f1d18e;
        }

        .resq-nearest-root .rn-warning p {
          margin: 0;
        }

        .resq-nearest-root .rn-map-wrap {
          width: 100%;
          min-width: 0;
          overflow: hidden;
          border: 1px solid var(--rn-border);
          border-radius: 12px;
          background: #0a130d;
        }

        .resq-nearest-root .nearest-map-loading {
          display: flex;
          min-height: 220px;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 12px;
          color: var(--rn-muted);
          font-size: 12px;
        }

        .resq-nearest-root .nearest-map-loading svg {
          color: var(--rn-green);
        }

        .resq-nearest-root .rn-map-note {
          display: flex;
          align-items: center;
          gap: 7px;
          margin-top: 12px;
          color: var(--rn-muted);
          font-size: 10px;
          line-height: 1.6;
        }

        .resq-nearest-root .rn-map-note svg {
          flex: 0 0 auto;
          color: var(--rn-green);
        }

        .resq-nearest-root .rn-table-wrap {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }

        .resq-nearest-root .rn-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }

        .resq-nearest-root .rn-table th {
          padding: 12px 13px;
          border-bottom: 1px solid var(--rn-border);
          color: #82978a;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 0.8px;
          white-space: nowrap;
        }

        .resq-nearest-root .rn-table td {
          padding: 14px 13px;
          border-bottom: 1px solid rgba(133, 183, 145, 0.09);
          color: #c7d8cb;
          font-size: 11px;
          line-height: 1.55;
          vertical-align: middle;
        }

        .resq-nearest-root .rn-table tr:last-child td {
          border-bottom: 0;
        }

        .resq-nearest-root .rn-table td strong {
          color: #edf7ef;
        }

        .resq-nearest-root .rn-table small {
          display: block;
          margin-top: 3px;
          color: #819287;
          font-size: 9px;
        }

        .resq-nearest-root .rn-mobile-list {
          display: none;
          gap: 10px;
        }

        .resq-nearest-root .rn-mobile-record {
          display: grid;
          gap: 10px;
          padding: 13px;
          border: 1px solid var(--rn-border);
          border-radius: 11px;
          background: #101c14;
        }

        .resq-nearest-root .rn-record-top {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 10px;
        }

        .resq-nearest-root .rn-record-name {
          min-width: 0;
          color: #edf7ef;
          font-size: 12px;
          font-weight: 800;
          overflow-wrap: anywhere;
        }

        .resq-nearest-root .rn-record-subtitle {
          margin-top: 4px;
          color: var(--rn-muted);
          font-size: 10px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .resq-nearest-root .rn-record-bottom {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding-top: 9px;
          border-top: 1px solid var(--rn-border);
        }

        .resq-nearest-root .rn-record-distance {
          color: var(--rn-green);
          font-size: 15px;
          font-weight: 850;
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
        }

        .resq-nearest-root .rn-disclaimer {
          display: flex;
          align-items: flex-start;
          gap: 11px;
          padding: 16px;
          border: 1px solid rgba(245, 158, 11, 0.2);
          border-radius: 13px;
          background: rgba(245, 158, 11, 0.045);
          color: #d8c9a8;
          font-size: 11px;
          line-height: 1.75;
        }

        .resq-nearest-root .rn-disclaimer svg {
          flex: 0 0 auto;
          margin-top: 2px;
          color: #eab75b;
        }

        .resq-nearest-root .rn-disclaimer strong {
          display: block;
          margin-bottom: 4px;
          color: #f1d18e;
        }

        .resq-nearest-root .rn-disclaimer p {
          margin: 0;
        }

        /* =====================================================
           RESQROUTE — UNIFIED FIND NEAREST THEME
           Desktop: dashboard blue
           Mobile: app green
        ===================================================== */

        .resq-nearest-root {
          --rn-bg: #f5f7fb;
          --rn-surface: #ffffff;
          --rn-surface-2: #f8faff;
          --rn-border: #e8ecf3;
          --rn-green: #3569e8;
          --rn-green-soft: rgba(53, 105, 232, 0.08);
          --rn-muted: #7b8497;
          --rn-text: #172033;
          gap: 12px;
          color: var(--rn-text);
        }

        .resq-nearest-root .rn-panel {
          padding: 18px 20px;
          border: 0;
          border-bottom: 1px solid var(--rn-border);
          border-radius: 0;
          background: transparent;
          box-shadow: none;
        }

        .resq-nearest-root .rn-heading {
          margin-bottom: 15px;
        }

        .resq-nearest-root .rn-heading-icon {
          border-color: rgba(53, 105, 232, 0.14);
          background: var(--rn-green-soft);
        }

        .resq-nearest-root .rn-heading h2,
        .resq-nearest-root .rn-resource-card h3,
        .resq-nearest-root .rn-empty strong,
        .resq-nearest-root .rn-table td strong,
        .resq-nearest-root .rn-record-name {
          color: #172033;
        }

        .resq-nearest-root .rn-heading p,
        .resq-nearest-root .rn-resource-detail,
        .resq-nearest-root .rn-footnote,
        .resq-nearest-root .rn-record-subtitle {
          color: #7b8497;
        }

        .resq-nearest-root .rn-eyebrow,
        .resq-nearest-root .rn-heading-symbol,
        .resq-nearest-root .rn-distance,
        .resq-nearest-root .rn-resource-title svg,
        .resq-nearest-root .rn-record-distance {
          color: #3569e8;
        }

        .resq-nearest-root .rn-resource-card,
        .resq-nearest-root .rn-resource-card.ambulance,
        .resq-nearest-root .rn-resource-card.hospital,
        .resq-nearest-root .rn-mobile-record {
          border-color: #e8ecf3;
          background: #f8faff;
        }

        .resq-nearest-root .rn-resource-title {
          color: #46536a;
        }

        .resq-nearest-root .rn-input {
          border-color: #dfe5ef;
          background: #ffffff;
          color: #172033;
        }

        .resq-nearest-root .rn-input::placeholder {
          color: #9aa3b4;
        }

        .resq-nearest-root .rn-field label,
        .resq-nearest-root .rn-label {
          color: #46536a;
        }

        .resq-nearest-root .rn-button-secondary {
          border-color: #dfe5ef;
          background: #ffffff;
          color: #46536a;
        }

        .resq-nearest-root .rn-button-primary {
          border-color: #3569e8;
          background: #3569e8;
          color: #ffffff;
        }

        .resq-nearest-root .rn-button-primary:hover:not(:disabled) {
          background: #2458d0;
        }

        .resq-nearest-root .rn-empty {
          border-color: #dfe5ef;
          background: #f8faff;
        }

        .resq-nearest-root .rn-location-status {
          border-color: #d9e4fb;
          background: #f2f6ff;
          color: #46536a;
        }

        .resq-nearest-root .rn-location-status strong,
        .resq-nearest-root .rn-location-status svg {
          color: #3569e8;
        }

        .resq-nearest-root .rn-location-status p {
          color: #64718a;
        }

        .resq-nearest-root .rn-status {
          border-color: #cdebdc;
          background: #edf8f2;
          color: #168653;
        }

        .resq-nearest-root .rn-map-wrap {
          border-color: #e8ecf3;
          background: #ffffff;
        }

        .resq-nearest-root .rn-table th {
          color: #7b8497;
        }

        .resq-nearest-root .rn-table td {
          border-color: #e8ecf3;
          color: #46536a;
        }

        .resq-nearest-root .rn-record-bottom {
          border-color: #e8ecf3;
        }

        .resq-nearest-root .rn-disclaimer {
          border-color: #f0dfbd;
          background: #fffaf0;
          color: #78633d;
        }

        .resq-nearest-root .rn-disclaimer strong {
          color: #8b682b;
        }

        .resq-nearest-root .rn-warning {
          border-color: #f0dfbd;
          background: #fffaf0;
          color: #78633d;
        }

        .resq-nearest-root .rn-warning strong {
          color: #8b682b;
        }

        .resq-nearest-root .rn-success {
          border-color: #cdebdc;
          background: #edf8f2;
          color: #315e48;
        }

        .resq-nearest-root .rn-success p {
          color: #466a56;
        }

        .resq-nearest-root .rn-success-heading {
          color: #168653;
        }

        /* Mobile app keeps its existing green identity */
        :global(.mobile-app-shell) .resq-nearest-root {
          --rn-green: #168653;
          --rn-green-soft: rgba(22, 134, 83, 0.08);
        }

        :global(.mobile-app-shell) .resq-nearest-root .rn-button-primary {
          border-color: #168653;
          background: #168653;
        }

        :global(.mobile-app-shell) .resq-nearest-root .rn-button-primary:hover:not(:disabled) {
          background: #107345;
        }

        :global(.mobile-app-shell) .resq-nearest-root .rn-eyebrow,
        :global(.mobile-app-shell) .resq-nearest-root .rn-heading-symbol,
        :global(.mobile-app-shell) .resq-nearest-root .rn-distance,
        :global(.mobile-app-shell) .resq-nearest-root .rn-resource-title svg,
        :global(.mobile-app-shell) .resq-nearest-root .rn-record-distance {
          color: #168653;
        }

        @media (max-width: 700px) {
          .resq-nearest-root {
            gap: 13px;
          }

          .resq-nearest-root .rn-panel {
            padding: 16px;
            border-radius: 14px;
          }

          .resq-nearest-root .rn-heading {
            margin-bottom: 16px;
          }

          .resq-nearest-root .rn-heading h2 {
            font-size: 16px;
          }

          .resq-nearest-root .rn-heading p {
            font-size: 11px;
          }

          .resq-nearest-root .rn-heading-icon {
            width: 37px;
            height: 37px;
            flex-basis: 37px;
          }

          .resq-nearest-root .rn-heading-symbol {
            width: 19px;
            height: 19px;
          }

          .resq-nearest-root .rn-actions {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px;
          }

          .resq-nearest-root .rn-button {
            width: 100%;
            min-height: 44px;
            padding: 10px 8px;
            font-size: 11px;
          }

          .resq-nearest-root .rn-resource-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 10px;
          }

          .resq-nearest-root .rn-resource-card {
            padding: 15px;
          }

          .resq-nearest-root .rn-resource-card h3 {
            margin-top: 12px;
            font-size: 15px;
          }

          .resq-nearest-root .rn-distance {
            font-size: 25px;
          }

          .resq-nearest-root .rn-form-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 12px;
          }

          .resq-nearest-root .rn-mobile-list {
            display: grid;
          }

          .resq-nearest-root .rn-table-wrap {
            display: none;
          }

          .resq-nearest-root .rn-disclaimer {
            padding: 13px;
            font-size: 10px;
          }
        }

        @media (max-width: 390px) {
          .resq-nearest-root .rn-panel {
            padding: 13px;
          }

          .resq-nearest-root .rn-actions {
            grid-template-columns: minmax(0, 1fr);
          }

          .resq-nearest-root .rn-coordinate-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .resq-nearest-root .rn-priority-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .resq-nearest-root .rn-heading-icon {
            width: 34px;
            height: 34px;
            flex-basis: 34px;
          }
        }
      `}</style>

      {/* PICKUP LOCATION */}
      <section className="rn-panel">
        <div className="rn-heading">
          <div className="rn-heading-main">
            <div className="rn-heading-icon">
              <LocateFixed size={20} />
            </div>
            <div>
              <span className="rn-eyebrow">Step 01 · Location</span>
              <h2>Choose pickup location</h2>
              <p>
                Your browser can detect your location automatically
                with your permission.
              </p>
            </div>
          </div>
          <MapPin className="rn-heading-symbol" size={22} />
        </div>

        <div className="rn-actions">
          <button
            type="button"
            className="rn-button rn-button-primary"
            onClick={() => useCurrentLocation(false)}
            disabled={locating}
          >
            <Crosshair size={16} />
            {locating ? "Getting location…" : "Use my location"}
          </button>

          <button
            type="button"
            className="rn-button rn-button-secondary"
            onClick={() => void loadRecords()}
            disabled={loading}
          >
            <RefreshCw size={15} />
            {loading ? "Refreshing…" : "Refresh records"}
          </button>
        </div>

        {locating && (
          <div className="rn-empty">
            <Crosshair size={23} />
            <strong>Detecting your location</strong>
            <span>
              Please allow location access when your browser asks.
            </span>
          </div>
        )}

        <div className="rn-coordinate-grid">
          <div className="rn-field">
            <label htmlFor="nearest-latitude">Latitude</label>
            <input
              id="nearest-latitude"
              className="rn-input"
              type="number"
              step="any"
              value={latitudeInput}
              onChange={(event) =>
                setLatitudeInput(event.target.value)
              }
              placeholder="18.5204"
            />
          </div>

          <div className="rn-field">
            <label htmlFor="nearest-longitude">Longitude</label>
            <input
              id="nearest-longitude"
              className="rn-input"
              type="number"
              step="any"
              value={longitudeInput}
              onChange={(event) =>
                setLongitudeInput(event.target.value)
              }
              placeholder="73.8567"
            />
          </div>
        </div>

        <button
          type="button"
          className="rn-button rn-button-secondary"
          onClick={applyManualCoordinates}
        >
          <MapPin size={15} />
          Apply manual coordinates
        </button>

        {locationSource && pickup && (
          <div className="rn-location-status">
            <CheckCircle2 size={18} />
            <div>
              <strong>Pickup location selected</strong>
              <p>{locationSource}</p>
              <p>
                {pickup.latitude.toFixed(6)},{" "}
                {pickup.longitude.toFixed(6)}
              </p>
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="rn-alert">
            <ShieldAlert size={17} />
            {error}
          </div>
        )}

        {dataError && (
          <div role="alert" className="rn-alert">
            <ShieldAlert size={17} />
            {dataError}
          </div>
        )}
      </section>

            {/* NEAREST RESOURCES */}
      <section className="rn-panel">
        <div className="rn-heading">
          <div className="rn-heading-main">
            <div className="rn-heading-icon">
              <Star size={20} />
            </div>
            <div>
              <span className="rn-eyebrow">Step 02 · Nearby resources</span>
              <h2>Your nearest emergency resources</h2>
              <p>
                Ranked by distance from your selected pickup point.
              </p>
            </div>
          </div>
          <Activity className="rn-heading-symbol" size={22} />
        </div>

        {!pickup ? (
          <div className="rn-empty">
            <MapPin size={24} />
            <strong>Waiting for your location</strong>
            <span>
              Allow GPS access or select a pickup location manually.
            </span>
          </div>
        ) : loading ? (
          <div className="rn-empty">
            <Activity size={22} />
            <strong>Calculating nearby resources</strong>
            <span>Loading ambulance and hospital records…</span>
          </div>
        ) : (
          <div className="rn-resource-grid">
            <div className="rn-resource-card ambulance">
              <div className="rn-resource-title">
                <Ambulance size={19} />
                Nearest available ambulance
              </div>

              {nearestAvailableAmbulance ? (
                <>
                  <h3>
                    {nearestAvailableAmbulance.record.vehicle_code}
                  </h3>

                  <div className="rn-distance">
                    {formatDistance(
                      nearestAvailableAmbulance.distance
                    )}
                  </div>

                  <p className="rn-resource-detail">
                    {nearestAvailableAmbulance.record.vehicle_type ||
                      "Type unavailable"}
                    {" · "}
                    {nearestAvailableAmbulance.record.last_known_address ||
                      "Location unavailable"}
                  </p>

                  <span className="rn-status">
                    Recorded status: available
                  </span>
                </>
              ) : (
                <p className="rn-resource-detail">
                  No available ambulance records with valid coordinates.
                </p>
              )}
            </div>

            <div className="rn-resource-card hospital">
              <div className="rn-resource-title">
                <Building2 size={19} />
                Nearest active hospital record
              </div>

              {nearestActiveHospital ? (
                <>
                  <h3>{nearestActiveHospital.record.name}</h3>

                  <div className="rn-distance">
                    {formatDistance(
                      nearestActiveHospital.distance
                    )}
                  </div>

                  <p className="rn-resource-detail">
                    {nearestActiveHospital.record.address ||
                      "Address unavailable"}
                  </p>

                  <span className="rn-status">
                    Active database record
                  </span>
                </>
              ) : (
                <p className="rn-resource-detail">
                  No active hospital records with valid coordinates.
                </p>
              )}
            </div>
          </div>
        )}

        <p className="rn-footnote">
          Distances use straight-line calculations and stored demonstration
          coordinates, not road distances or travel-time estimates.
        </p>
      </section>

      {/* DEMONSTRATION REQUEST */}
      <section className="rn-panel">
        <div className="rn-heading">
          <div className="rn-heading-main">
            <div className="rn-heading-icon">
              <Siren size={20} />
            </div>
            <div>
              <span className="rn-eyebrow">Step 03 · Demo request</span>
              <h2>Create emergency request</h2>
              <p>
                Create a demonstration database record using your
                selected pickup coordinates.
              </p>
            </div>
          </div>
          <ShieldAlert className="rn-heading-symbol" size={22} />
        </div>

        {!pickup ? (
          <div className="rn-empty">
            <MapPin size={24} />
            <strong>Pickup location required</strong>
            <span>
              Detect your location or select a point on the map before
              creating a request.
            </span>
          </div>
        ) : (
          <>
            <div className="rn-location-status rn-pickup-summary">
              <MapPin size={18} />
              <div>
                <strong>Request pickup location</strong>
                <p>
                  {pickup.latitude.toFixed(6)},{" "}
                  {pickup.longitude.toFixed(6)}
                </p>
                <p>Source: {locationSource || "Selected location"}</p>
              </div>
            </div>

            <div
              role="status"
              aria-live="polite"
              className="rn-footnote"
            >
              {profilePrefillStatus === "loading"
                ? "Loading your saved profile details…"
                : profilePrefillStatus === "loaded"
                  ? "Your saved profile details have been loaded where available. You can edit either field before submitting."
                  : "Saved profile details could not be loaded. Please enter your details manually."}
            </div>

            <div className="rn-form-grid">
              <div className="rn-field">
                <label htmlFor="nearest-caller-name">Your name</label>
                <input
                  id="nearest-caller-name"
                  className="rn-input"
                  type="text"
                  value={callerName}
                  onChange={(event) =>
                    setCallerName(event.target.value)
                  }
                  placeholder="Enter your full name"
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                />
              </div>

              <div className="rn-field">
                <label htmlFor="nearest-contact-number">
                  Contact number
                </label>
                <input
                  id="nearest-contact-number"
                  className="rn-input"
                  type="tel"
                  value={contactNumber}
                  onChange={(event) =>
                    setContactNumber(event.target.value)
                  }
                  placeholder="Enter your phone number"
                  required
                  minLength={7}
                  maxLength={20}
                  autoComplete="tel"
                />
              </div>
            </div>

            <div className="rn-priority-grid">
              <button
                type="button"
                className="rn-priority-button rn-priority-high"
                onClick={() => void submitDemoRequest("high")}
                disabled={submittingPriority !== null}
              >
                <Siren size={18} />
                {submittingPriority === "high"
                  ? "Creating request…"
                  : "HIGH PRIORITY"}
              </button>

              <button
                type="button"
                className="rn-priority-button rn-priority-critical"
                onClick={() => void submitDemoRequest("critical")}
                disabled={submittingPriority !== null}
              >
                <ShieldAlert size={18} />
                {submittingPriority === "critical"
                  ? "Creating request…"
                  : "CRITICAL PRIORITY"}
              </button>
            </div>
          </>
        )}

        {submittingPriority && (
          <div className="rn-empty" style={{ marginTop: 14 }}>
            <Clock3 size={20} />
            <strong>Creating demonstration request…</strong>
            <span>Please wait while the request is saved.</span>
          </div>
        )}

        {requestError && (
          <div role="alert" className="rn-alert">
            <ShieldAlert size={17} />
            {requestError}
          </div>
        )}

        {createdRequest && (
          <div role="status" className="rn-success">
            <div className="rn-success-heading">
              <CheckCircle2 size={21} />
              Demonstration request created
            </div>

            <p>
              <strong>Request ID:</strong> {createdRequest.id}
            </p>

            <p>
              <strong>Priority:</strong>{" "}
              {String(createdRequest.priority).toUpperCase()}
            </p>

            <p>
              <strong>Request status:</strong> {createdRequest.status}
            </p>

            <p>
              This request has been saved as a demonstration record only.
              No ambulance has been booked, assigned or dispatched, and
              no emergency service has been contacted.
            </p>
          </div>
        )}

        <div className="rn-warning">
          <ShieldAlert size={18} />
          <div>
            <strong>Important safety notice</strong>
            <p>
              This feature creates a sample request in the prototype
              database. It does not contact emergency services or
              guarantee assistance. Do not use it to request real
              emergency help.
            </p>
          </div>
        </div>
      </section>

      {/* INTERACTIVE MAP */}
      <section className="rn-panel">
        <div className="rn-heading">
          <div className="rn-heading-main">
            <div className="rn-heading-icon">
              <MapPinned size={20} />
            </div>
            <div>
              <span className="rn-eyebrow">Step 04 · Map</span>
              <h2>Pickup and nearest resources map</h2>
              <p>
                Select any point on the map to change your pickup location.
              </p>
            </div>
          </div>
          <Navigation className="rn-heading-symbol" size={22} />
        </div>

        <div className="rn-map-wrap">
          <PuneMap
            showRoutePlanner={showRoutePlanner}
            mobileMapStyle={mobileMapStyle}
            ambulances={topFiveAvailableAmbulances.map(
              ({ record }) => record
            )}
            hospitals={hospitals}
            selectedLocation={pickup}
            onLocationSelect={(location) =>
              selectPickup(location, "Map selection")
            }
            nearestAmbulanceId={
              nearestAvailableAmbulance?.record.id
                ? String(nearestAvailableAmbulance.record.id)
                : null
            }
            nearestHospitalId={
              nearestActiveHospital?.record.id
                ? String(nearestActiveHospital.record.id)
                : null
            }
          />
        </div>

        <div className="rn-map-note">
          <MapPin size={14} />
          Tap or click a point on the map to choose a new pickup location.
        </div>
      </section>

      {/* FIVE NEAREST AVAILABLE AMBULANCES */}
      <section className="rn-panel">
        <div className="rn-heading">
          <div className="rn-heading-main">
            <div className="rn-heading-icon">
              <Ambulance size={20} />
            </div>
            <div>
              <span className="rn-eyebrow">Ranked results</span>
              <h2>Five nearest available ambulances</h2>
              <p>
                The five closest records with available status.
              </p>
            </div>
          </div>
          <span className="rn-heading-symbol">
            <Activity size={21} />
          </span>
        </div>

        {!pickup ? (
          <div className="rn-empty">
            <MapPin size={22} />
            <strong>Select a pickup location first.</strong>
          </div>
        ) : loading ? (
          <div className="rn-empty">
            Loading ambulance records…
          </div>
        ) : topFiveAvailableAmbulances.length === 0 ? (
          <div className="rn-empty">
            <Ambulance size={23} />
            <strong>No matching ambulance records</strong>
            <span>
              No ambulance records with valid coordinates were found.
            </span>
          </div>
        ) : (
          <>
            <div className="rn-table-wrap">
              <table className="rn-table">
                <thead>
                  <tr>
                    <th>AMBULANCE</th>
                    <th>TYPE</th>
                    <th>RECORDED LOCATION</th>
                    <th>STATUS</th>
                    <th>DISTANCE</th>
                  </tr>
                </thead>
                <tbody>
                  {topFiveAvailableAmbulances.map(
                    ({ record, distance }) => (
                      <tr key={record.id}>
                        <td>
                          <strong>{record.vehicle_code}</strong>
                          <small>Demonstration record</small>
                        </td>
                        <td>{record.vehicle_type || "Unknown"}</td>
                        <td>
                          {record.last_known_address || "Not available"}
                        </td>
                        <td>
                          <span className="rn-status">
                            {record.status || "Unknown"}
                          </span>
                        </td>
                        <td>
                          <strong>{formatDistance(distance)}</strong>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            <div className="rn-mobile-list">
              {topFiveAvailableAmbulances.map(
                ({ record, distance }, index) => (
                  <div className="rn-mobile-record" key={record.id}>
                    <div className="rn-record-top">
                      <div style={{ minWidth: 0 }}>
                        <div className="rn-record-name">
                          <span style={{ color: "#55df78" }}>
                            #{index + 1}{" "}
                          </span>
                          {record.vehicle_code}
                        </div>
                        <div className="rn-record-subtitle">
                          {record.vehicle_type || "Type unavailable"}
                          {" · "}
                          {record.last_known_address || "Location unavailable"}
                        </div>
                      </div>
                      <span className="rn-status">
                        {record.status || "Unknown"}
                      </span>
                    </div>

                    <div className="rn-record-bottom">
                      <span className="rn-record-subtitle">
                        Straight-line distance
                      </span>
                      <span className="rn-record-distance">
                        {formatDistance(distance)}
                      </span>
                    </div>
                  </div>
                )
              )}
            </div>
          </>
        )}

        {pickup && (
          <p className="rn-footnote">
            Showing {topFiveAvailableAmbulances.length} of the five
            closest available ambulance records.
          </p>
        )}
      </section>

      {/* FINAL DISCLAIMER */}
      <div className="rn-disclaimer">
        <ShieldAlert size={19} />
        <div>
          <strong>Simulation and distance disclaimer</strong>
          <p>
            Distances are straight-line calculations using stored
            demonstration coordinates. They are not road distances or
            travel-time estimates. Ambulance coordinates are not live GPS
            positions. The available status is a stored database status,
            not confirmed real-time vehicle availability. Active hospital
            records do not confirm emergency service availability or
            available beds. This feature does not dispatch or assign an
            ambulance and is not connected to emergency services.
          </p>
        </div>
      </div>
    </div>
  );
}
