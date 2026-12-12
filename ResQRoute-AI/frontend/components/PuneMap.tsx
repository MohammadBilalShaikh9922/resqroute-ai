
"use client";

import { useMemo } from "react";
import { divIcon, type LatLngExpression } from "leaflet";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
} from "react-leaflet";

type MapRecord = {
  id?: string;
  name?: string;
  vehicle_code?: string;
  vehicle_type?: string;
  operator_name?: string;
  status?: string;
  address?: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  is_active?: boolean;
  [key: string]: unknown;
};

type PuneMapProps = {
  ambulances: MapRecord[];
  hospitals: MapRecord[];
  compact?: boolean;
};

const PUNE_CENTER: LatLngExpression = [18.5204, 73.8567];

function getCoordinates(record: MapRecord) {
  const latitude = Number(record.latitude);
  const longitude = Number(record.longitude);

  if (
    record.latitude === null ||
    record.latitude === undefined ||
    record.longitude === null ||
    record.longitude === undefined ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  return [latitude, longitude] as LatLngExpression;
}

function createMarkerIcon(type: "ambulance" | "hospital") {
  const isAmbulance = type === "ambulance";

  return divIcon({
    className: "resqroute-map-marker",
    html: `
      <div style="
        width: 34px;
        height: 34px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: ${isAmbulance ? "#dc2626" : "#15803d"};
        color: white;
        border: 3px solid white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        font-size: 13px;
        font-weight: 800;
      ">
        ${isAmbulance ? "A" : "H"}
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -17],
  });
}

export default function PuneMap({
  ambulances,
  hospitals,
  compact = false,
}: PuneMapProps) {
  const ambulanceIcon = useMemo(
    () => createMarkerIcon("ambulance"),
    []
  );

  const hospitalIcon = useMemo(
    () => createMarkerIcon("hospital"),
    []
  );

  const mappedAmbulances = ambulances
    .map((item) => ({
      item,
      position: getCoordinates(item),
    }))
    .filter(
      (
        entry
      ): entry is {
        item: MapRecord;
        position: LatLngExpression;
      } => entry.position !== null
    );

  const mappedHospitals = hospitals
    .map((item) => ({
      item,
      position: getCoordinates(item),
    }))
    .filter(
      (
        entry
      ): entry is {
        item: MapRecord;
        position: LatLngExpression;
      } => entry.position !== null
    );

  return (
    <div className="resqroute-map-wrapper">
      <div className="resqroute-map-legend">
        <span>
          <i className="resqroute-legend-ambulance" />
          Ambulance
        </span>

        <span>
          <i className="resqroute-legend-hospital" />
          Hospital
        </span>

        <span className="resqroute-map-count">
          {mappedAmbulances.length} ambulance coordinates ·{" "}
          {mappedHospitals.length} hospital coordinates
        </span>
      </div>

      <div
        className="resqroute-map-frame"
        style={
          compact
            ? {
                height: "320px",
                minHeight: "320px",
              }
            : {
                minHeight: "480px",
              }
        }
      >
        <MapContainer
          center={PUNE_CENTER}
          zoom={12}
          scrollWheelZoom
          style={{
            width: "100%",
            height: "100%",
            minHeight: compact ? "320px" : "480px",
          }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {mappedAmbulances.map(({ item, position }, index) => (
            <Marker
              key={`ambulance-${item.id ?? index}`}
              position={position}
              icon={ambulanceIcon}
            >
              <Popup>
                <strong>
                  {item.vehicle_code || item.name || "Demo ambulance"}
                </strong>
                <br />
                Type: {item.vehicle_type || "Not available"}
                <br />
                Status: {item.status || "Not available"}
                <br />
                Location: {item.address || "Recorded coordinates"}
                <br />
                <small>Stored demo coordinates — not live GPS.</small>
              </Popup>
            </Marker>
          ))}

          {mappedHospitals.map(({ item, position }, index) => (
            <Marker
              key={`hospital-${item.id ?? index}`}
              position={position}
              icon={hospitalIcon}
            >
              <Popup>
                <strong>{item.name || "Demo hospital"}</strong>
                <br />
                Address: {item.address || "Not available"}
                <br />
                Status:{" "}
                {item.is_active === undefined
                  ? "Not available"
                  : item.is_active
                    ? "Active record"
                    : "Inactive record"}
                <br />
                <small>
                  Recorded hospital coordinates — not live capacity data.
                </small>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <div className="resqroute-map-disclaimer">
        <strong>Prototype map:</strong> Markers use coordinates stored in the
        database. This map does not show live GPS movement, live traffic,
        calculated road routes, or real-time hospital availability.
      </div>

      {mappedAmbulances.length === 0 && mappedHospitals.length === 0 && (
        <p className="resqroute-map-empty">
          No valid ambulance or hospital coordinates were returned by the API.
        </p>
      )}
    </div>
  );
}
