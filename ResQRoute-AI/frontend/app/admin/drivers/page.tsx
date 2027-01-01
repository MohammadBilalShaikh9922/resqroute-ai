"use client";

import { useState } from "react";
import QRCode from "qrcode";
import {
  ShieldCheck,
  UserPlus,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Users,
  RefreshCw,
  UserX,
  UserCheck,
  QrCode,
  Download,
  Ban,
  Ambulance as AmbulanceIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";

import AdminModuleNavigation from "../../../components/AdminModuleNavigation";

import {
  adminCreateDriver,
  getAdminDrivers,
  adminDisableDriver,
  adminUpdateDriverPhone,
  getAmbulances,
  adminGenerateAmbulanceQR,
  adminRevokeAmbulanceQR,
  type AdminDriver,
  type Ambulance,
} from "../../../lib/api";

export default function AdminDriverRegistrationPage() {
  const router = useRouter();

  const [adminPassword, setAdminPassword] = useState("");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");

  const [drivers, setDrivers] = useState<AdminDriver[]>([]);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [disablingId, setDisablingId] = useState("");

  const [ambulances, setAmbulances] = useState<Ambulance[]>([]);
  const [selectedAmbulanceId, setSelectedAmbulanceId] = useState("");
  const [ambulanceLoading, setAmbulanceLoading] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrRevoking, setQrRevoking] = useState(false);

  const [qrImage, setQrImage] = useState("");
  const [qrVehicleCode, setQrVehicleCode] = useState("");
  const [qrPayload, setQrPayload] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selectedAmbulance = ambulances.find(
    (ambulance) => ambulance.id === selectedAmbulanceId
  );

  const clearQR = () => {
    setQrImage("");
    setQrPayload("");
    setQrVehicleCode("");
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/driver");
    }
  };

  const handleLoadDrivers = async () => {
    setError("");
    setSuccess("");

    if (!adminPassword) {
      setError("Enter the administrator password first.");
      return;
    }

    setListLoading(true);

    try {
      const result = await getAdminDrivers(adminPassword);
      setDrivers(result.drivers || []);
      setTotal(result.total || 0);
      setSuccess("Driver accounts loaded successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load driver accounts."
      );
    } finally {
      setListLoading(false);
    }
  };

  const handleCreateAccount = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!adminPassword || !username.trim() || !fullName.trim() || phoneNumber.trim().length < 7) {
      setError("Please complete all fields.");
      return;
    }

    setLoading(true);

    try {
      const result = await adminCreateDriver(
        adminPassword,
        username,
        fullName,
        phoneNumber
      );

      setSuccess(
        `Account created successfully for ${result.driver.full_name}. Username: ${result.driver.username}`
      );

      setUsername("");
      setFullName("");
      setPhoneNumber("");

      const refreshed = await getAdminDrivers(adminPassword);
      setDrivers(refreshed.drivers || []);
      setTotal(refreshed.total || 0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create the driver account."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateDriverPhone = async (driver: AdminDriver) => {
    if (!adminPassword) {
      setError("Enter the administrator password first.");
      return;
    }

    const phone = window.prompt(
      `Enter the phone number for ${driver.full_name}:`,
      driver.phone_number || ""
    );
    if (phone === null) return;

    if (phone.trim().length < 7 || phone.trim().length > 20) {
      setError("Enter a valid phone number (7–20 characters).");
      return;
    }

    setError("");
    setSuccess("");
    try {
      await adminUpdateDriverPhone(adminPassword, driver.id, phone);
      const refreshed = await getAdminDrivers(adminPassword);
      setDrivers(refreshed.drivers || []);
      setTotal(refreshed.total || 0);
      setSuccess(`Phone number updated for ${driver.full_name}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update driver phone number."
      );
    }
  };

  const handleDisableDriver = async (driver: AdminDriver) => {
    if (!adminPassword) {
      setError("Enter the administrator password first.");
      return;
    }

    const confirmed = window.confirm(
      `Disable the account for ${driver.full_name} (${driver.username})?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setDisablingId(driver.id);

    try {
      await adminDisableDriver(adminPassword, driver.id);

      setSuccess(
        `Driver account ${driver.username} has been disabled.`
      );

      const refreshed = await getAdminDrivers(adminPassword);
      setDrivers(refreshed.drivers || []);
      setTotal(refreshed.total || 0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not disable the driver account."
      );
    } finally {
      setDisablingId("");
    }
  };

  // LOAD DEMONSTRATION AMBULANCES

  const handleLoadAmbulances = async () => {
    setError("");
    setSuccess("");
    setAmbulanceLoading(true);
    clearQR();
    setSelectedAmbulanceId("");

    try {
      const result = await getAmbulances();

      // Only show records explicitly marked as demonstrations.
      const demoAmbulances = result.filter(
        (ambulance) =>
          ambulance.is_demo === true &&
          ambulance.status !== "maintenance"
      );

      setAmbulances(demoAmbulances);

      if (demoAmbulances.length === 0) {
        setSuccess(
          "No eligible demonstration ambulances were found."
        );
      } else {
        setSuccess(
          `${demoAmbulances.length} demonstration ambulance(s) loaded.`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load demonstration ambulances."
      );
    } finally {
      setAmbulanceLoading(false);
    }
  };

  // GENERATE AMBULANCE QR CODE

  const handleGenerateQR = async () => {
    setError("");
    setSuccess("");

    if (!adminPassword) {
      setError("Enter the administrator password first.");
      return;
    }

    if (!selectedAmbulance) {
      setError("Select an ambulance first.");
      return;
    }

    const confirmed = window.confirm(
      `Generate or regenerate the QR code for ${selectedAmbulance.vehicle_code}?\n\nRegenerating will invalidate its previous QR token.`
    );

    if (!confirmed) return;

    setQrLoading(true);
    clearQR();

    try {
      const result = await adminGenerateAmbulanceQR(
        adminPassword,
        selectedAmbulance.id
      );

      const payload =
        result.qr_payload ||
        result.qr_token ||
        result.ambulance?.qr_payload ||
        result.ambulance?.qr_token;

      if (!payload || typeof payload !== "string") {
        throw new Error(
          "The backend did not return a valid QR token."
        );
      }

      const image = await QRCode.toDataURL(payload, {
        errorCorrectionLevel: "H",
        margin: 2,
        width: 380,
      });

      setQrPayload(payload);
      setQrImage(image);
      setQrVehicleCode(
        result.ambulance?.vehicle_code ||
          selectedAmbulance.vehicle_code
      );

      setSuccess(
        result.message ||
          `QR code generated for ${selectedAmbulance.vehicle_code}.`
      );
    } catch (err) {
      clearQR();

      setError(
        err instanceof Error
          ? err.message
          : "Could not generate the ambulance QR code."
      );
    } finally {
      setQrLoading(false);
    }
  };

  // REVOKE AMBULANCE QR CODE

  const handleRevokeQR = async () => {
    if (!adminPassword || !selectedAmbulance) {
      setError(
        "Administrator authorization and ambulance selection are required."
      );
      return;
    }

    const confirmed = window.confirm(
      `Revoke the QR token for ${selectedAmbulance.vehicle_code}?\n\nThe currently displayed QR code will no longer be valid.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setQrRevoking(true);

    try {
      const result = await adminRevokeAmbulanceQR(
        adminPassword,
        selectedAmbulance.id
      );

      clearQR();

      setSuccess(
        result.message ||
          `QR token revoked for ${selectedAmbulance.vehicle_code}.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not revoke the ambulance QR code."
      );
    } finally {
      setQrRevoking(false);
    }
  };

  // DOWNLOAD QR IMAGE

  const handleDownloadQR = () => {
    if (!qrImage) return;

    const link = document.createElement("a");
    link.href = qrImage;
    link.download = `ResQRoute-${qrVehicleCode}-QR.png`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <button
          type="button"
          onClick={handleBack}
          style={styles.backLink}
        >
          <ArrowLeft size={16} />
          Back to Previous Page
        </button>

        <AdminModuleNavigation active="drivers" />

        <header style={styles.header}>
          <div style={styles.headerIcon}>
            <ShieldCheck size={28} />
          </div>

          <div>
            <div style={styles.eyebrow}>
              RESQROUTE AI / ADMINISTRATION
            </div>

            <h1 style={styles.title}>Driver Management</h1>

            <p style={styles.subtitle}>
              Manage demonstration drivers and ambulance QR codes.
            </p>
          </div>
        </header>

        {error && (
          <div role="alert" style={styles.error}>
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div role="status" style={styles.success}>
            <CheckCircle2 size={18} />
            <span>{success}</span>
          </div>
        )}

        {/* ADMINISTRATOR AUTHORIZATION */}

        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>
            <ShieldCheck size={19} />
            Administrator Authorization
          </h2>

          <p style={styles.description}>
            Enter your administrator panel password to load or manage
            driver accounts and ambulance QR codes. The password is
            not saved in browser storage.
          </p>

          <label style={styles.label} htmlFor="admin-password">
            Administrator Password
          </label>

          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={adminPassword}
            onChange={(event) => setAdminPassword(event.target.value)}
            placeholder="Enter administrator password"
            style={styles.input}
          />

          <button
            type="button"
            onClick={handleLoadDrivers}
            disabled={listLoading || !adminPassword}
            style={{
              ...styles.secondaryButton,
              opacity: listLoading || !adminPassword ? 0.6 : 1,
            }}
          >
            {listLoading ? (
              <Loader2 size={17} />
            ) : (
              <RefreshCw size={17} />
            )}

            {listLoading ? "Loading..." : "Load Driver Accounts"}
          </button>
        </section>

        {/* AMBULANCE QR MANAGEMENT */}

        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>
            <QrCode size={20} />
            Ambulance QR Management
          </h2>

          <p style={styles.description}>
            Generate a unique QR token for an eligible demonstration
            ambulance. Drivers can scan the code from their assigned
            ambulance using the driver dashboard.
          </p>

          <button
            type="button"
            onClick={handleLoadAmbulances}
            disabled={ambulanceLoading || !adminPassword}
            style={{
              ...styles.secondaryButton,
              opacity:
                ambulanceLoading || !adminPassword ? 0.6 : 1,
            }}
          >
            {ambulanceLoading ? (
              <Loader2 size={17} />
            ) : (
              <RefreshCw size={17} />
            )}

            {ambulanceLoading
              ? "Loading Ambulances..."
              : "Load Demonstration Ambulances"}
          </button>

          <label style={styles.label} htmlFor="ambulance-select">
            Select Ambulance
          </label>

          <select
            id="ambulance-select"
            value={selectedAmbulanceId}
            onChange={(event) => {
              setSelectedAmbulanceId(event.target.value);
              clearQR();
              setError("");
              setSuccess("");
            }}
            style={styles.input}
            disabled={ambulances.length === 0 || qrLoading}
          >
            <option value="">
              {ambulances.length === 0
                ? "Load ambulances first"
                : "Choose an ambulance"}
            </option>

            {ambulances.map((ambulance) => (
              <option key={ambulance.id} value={ambulance.id}>
                {ambulance.vehicle_code} — {ambulance.status}
              </option>
            ))}
          </select>

          {selectedAmbulance && (
            <div style={styles.selectedAmbulance}>
              <AmbulanceIcon size={20} />

              <div>
                <strong>{selectedAmbulance.vehicle_code}</strong>
                <p style={styles.selectedAmbulanceText}>
                  {selectedAmbulance.vehicle_type} ·{" "}
                  {selectedAmbulance.status}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerateQR}
            disabled={
              !selectedAmbulance ||
              !adminPassword ||
              qrLoading ||
              qrRevoking
            }
            style={{
              ...styles.primaryButton,
              opacity:
                !selectedAmbulance ||
                !adminPassword ||
                qrLoading ||
                qrRevoking
                  ? 0.6
                  : 1,
            }}
          >
            {qrLoading ? (
              <Loader2 size={18} />
            ) : (
              <QrCode size={18} />
            )}

            {qrLoading
              ? "Generating QR Code..."
              : qrImage
                ? "Regenerate QR Code"
                : "Generate QR Code"}
          </button>

          {qrImage && (
            <div style={styles.qrResult}>
              <div style={styles.qrHeading}>
                <CheckCircle2 size={19} />
                QR Code Generated
              </div>

              <p style={styles.qrVehicle}>
                Ambulance: {qrVehicleCode}
              </p>

              <div style={styles.qrImageContainer}>
                <img
                  src={qrImage}
                  alt={`Ambulance QR code for ${qrVehicleCode}`}
                  style={styles.qrImage}
                />
              </div>

              <p style={styles.qrInstruction}>
                Download this QR image and place it at the
                corresponding demonstration ambulance for driver
                scanning.
              </p>

              <button
                type="button"
                onClick={handleDownloadQR}
                style={styles.downloadButton}
              >
                <Download size={17} />
                Download QR Code PNG
              </button>

              <button
                type="button"
                onClick={handleRevokeQR}
                disabled={qrRevoking}
                style={{
                  ...styles.revokeButton,
                  opacity: qrRevoking ? 0.6 : 1,
                }}
              >
                {qrRevoking ? (
                  <Loader2 size={17} />
                ) : (
                  <Ban size={17} />
                )}

                {qrRevoking ? "Revoking..." : "Revoke QR Code"}
              </button>
            </div>
          )}

          <div style={styles.qrDisclaimer}>
            <AlertTriangle size={16} />
            <span>
              A successful QR scan confirms that the QR token was
              scanned. It does not independently verify physical
              occupancy or the identity of the person holding the
              phone. Keep generated QR codes private and regenerate
              them if compromised.
            </span>
          </div>
        </section>

        {/* CREATE DRIVER ACCOUNT */}

        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>
            <UserPlus size={19} />
            Create Driver Account
          </h2>

          <p style={styles.description}>
            Register a new demonstration driver account.
          </p>

          <form onSubmit={handleCreateAccount}>
            <label style={styles.label} htmlFor="driver-name">
              Driver Full Name
            </label>

            <input
              id="driver-name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Example: Demo Driver 03"
              maxLength={120}
              style={styles.input}
              required
            />

            <label style={styles.label} htmlFor="driver-phone">
              Driver Phone Number
            </label>

            <input
              id="driver-phone"
              type="tel"
              autoComplete="tel"
              value={phoneNumber}
              onChange={(event) => setPhoneNumber(event.target.value)}
              placeholder="Example: +91 9876543210"
              minLength={7}
              maxLength={20}
              style={styles.input}
              required
            />

            <label style={styles.label} htmlFor="driver-username">
              Driver Username
            </label>

            <input
              id="driver-username"
              type="text"
              autoComplete="off"
              value={username}
              onChange={(event) =>
                setUsername(event.target.value.toLowerCase())
              }
              placeholder="Example: driver03"
              minLength={3}
              maxLength={50}
              pattern="[a-zA-Z0-9._-]{3,50}"
              style={styles.input}
              required
            />

            <p style={styles.hint}>
              Use 3–50 characters: letters, numbers, dots,
              underscores or hyphens.
            </p>

            <button
              type="submit"
              disabled={loading}
              style={{
                ...styles.primaryButton,
                opacity: loading ? 0.65 : 1,
              }}
            >
              {loading ? (
                <Loader2 size={18} />
              ) : (
                <UserPlus size={18} />
              )}

              {loading
                ? "Creating Account..."
                : "Create Driver Account"}
            </button>
          </form>
        </section>

        {/* REGISTERED DRIVERS */}

        <section style={styles.card}>
          <div style={styles.listHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                <Users size={19} />
                Registered Drivers
              </h2>

              <p style={styles.description}>
                Total registered accounts: <strong>{total}</strong>
              </p>
            </div>

            <button
              type="button"
              onClick={handleLoadDrivers}
              disabled={listLoading || !adminPassword}
              style={styles.refreshButton}
              aria-label="Refresh driver list"
            >
              <RefreshCw size={17} />
            </button>
          </div>

          {listLoading ? (
            <div style={styles.emptyState}>
              <Loader2 size={22} />
              Loading driver accounts...
            </div>
          ) : drivers.length === 0 ? (
            <div style={styles.emptyState}>
              No driver accounts loaded. Enter your administrator
              password and select Load Driver Accounts.
            </div>
          ) : (
            <div style={styles.driverList}>
              {drivers.map((driver) => (
                <article key={driver.id} style={styles.driverCard}>
                  <div style={styles.driverTop}>
                    <div style={styles.avatar}>
                      <Users size={20} />
                    </div>

                    <div style={styles.driverInfo}>
                      <h3 style={styles.driverName}>
                        {driver.full_name}
                      </h3>

                      <p style={styles.username}>
                        @{driver.username}
                      </p>
                    </div>

                    <span
                      style={{
                        ...styles.status,
                        ...(driver.is_active
                          ? styles.activeStatus
                          : styles.disabledStatus),
                      }}
                    >
                      {driver.is_active ? "Active" : "Disabled"}
                    </span>
                  </div>

                  <p style={{ ...styles.date, marginBottom: 8 }}>
                    Phone: {driver.phone_number || "Not provided"}
                    {driver.phone_number && (
                      <> · <a href={`tel:${driver.phone_number}`}>Call driver</a></>
                    )}
                  </p>

                  <p style={styles.date}>
                    Registered:{" "}
                    {driver.created_at
                      ? new Date(driver.created_at).toLocaleString()
                      : "Not available"}
                  </p>

                  <button
                    type="button"
                    onClick={() => handleUpdateDriverPhone(driver)}
                    style={{
                      ...styles.secondaryButton,
                      marginTop: 10,
                    }}
                  >
                    Update Phone Number
                  </button>

                  {driver.is_active && (
                    <button
                      type="button"
                      onClick={() => handleDisableDriver(driver)}
                      disabled={disablingId === driver.id}
                      style={styles.disableButton}
                    >
                      {disablingId === driver.id ? (
                        <Loader2 size={16} />
                      ) : (
                        <UserX size={16} />
                      )}

                      {disablingId === driver.id
                        ? "Disabling..."
                        : "Disable Account"}
                    </button>
                  )}

                  {!driver.is_active && (
                    <div style={styles.disabledNote}>
                      <UserCheck size={15} />
                      This account cannot log in.
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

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
    maxWidth: "760px",
    margin: "0 auto",
  },
  backLink: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    color: "#2563eb",
    textDecoration: "none",
    fontSize: "13px",
    fontWeight: 700,
    marginBottom: "24px",
    padding: 0,
    border: "none",
    background: "transparent",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  header: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    marginBottom: "22px",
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
    margin: "6px 0 0",
  },
  card: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "25px",
    marginBottom: "20px",
    boxShadow: "0 8px 30px rgba(15, 23, 42, 0.04)",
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
    margin: "0 0 17px",
  },
  label: {
    display: "block",
    fontSize: "13px",
    fontWeight: 700,
    color: "#334155",
    marginBottom: "8px",
    marginTop: "16px",
  },
  input: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    padding: "13px",
    border: "1px solid #cbd5e1",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#172033",
    fontSize: "14px",
  },
  hint: {
    color: "#94a3b8",
    fontSize: "11px",
    lineHeight: 1.5,
    marginTop: "7px",
  },
  primaryButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "9px",
    width: "100%",
    padding: "14px",
    marginTop: "22px",
    border: "none",
    borderRadius: "9px",
    background: "#2563eb",
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondaryButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "9px",
    width: "100%",
    padding: "12px",
    marginTop: "17px",
    border: "1px solid #bfdbfe",
    borderRadius: "9px",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
  },
  selectedAmbulance: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "14px",
    marginTop: "16px",
    border: "1px solid #bfdbfe",
    borderRadius: "10px",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: "13px",
  },
  selectedAmbulanceText: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "11px",
  },
  qrResult: {
    marginTop: "22px",
    padding: "20px",
    border: "1px solid #bbf7d0",
    borderRadius: "12px",
    background: "#f0fdf4",
    textAlign: "center",
  },
  qrHeading: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    color: "#166534",
    fontSize: "15px",
    fontWeight: 800,
  },
  qrVehicle: {
    color: "#334155",
    fontSize: "13px",
    fontWeight: 700,
    margin: "10px 0",
  },
  qrImageContainer: {
    display: "flex",
    justifyContent: "center",
    padding: "12px",
    margin: "14px auto",
    width: "fit-content",
    maxWidth: "100%",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
  },
  qrImage: {
    display: "block",
    width: "min(280px, 65vw)",
    height: "auto",
  },
  qrInstruction: {
    color: "#64748b",
    fontSize: "12px",
    lineHeight: 1.6,
    margin: "12px 0",
  },
  downloadButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    width: "100%",
    padding: "12px",
    marginTop: "14px",
    border: "none",
    borderRadius: "9px",
    background: "#16a34a",
    color: "#ffffff",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
  },
  revokeButton: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    width: "100%",
    padding: "11px",
    marginTop: "10px",
    border: "1px solid #fecaca",
    borderRadius: "9px",
    background: "#fff7f7",
    color: "#b91c1c",
    fontSize: "13px",
    fontWeight: 700,
    cursor: "pointer",
  },
  qrDisclaimer: {
    display: "flex",
    alignItems: "flex-start",
    gap: "9px",
    padding: "13px",
    marginTop: "18px",
    border: "1px solid #fde68a",
    borderRadius: "9px",
    background: "#fffbeb",
    color: "#92400e",
    fontSize: "11px",
    lineHeight: 1.6,
  },
  listHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
  },
  refreshButton: {
    display: "grid",
    placeItems: "center",
    width: "40px",
    height: "40px",
    flexShrink: 0,
    border: "1px solid #cbd5e1",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#2563eb",
    cursor: "pointer",
  },
  driverList: {
    display: "grid",
    gap: "13px",
  },
  driverCard: {
    padding: "17px",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    background: "#ffffff",
  },
  driverTop: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    flexWrap: "wrap",
  },
  avatar: {
    display: "grid",
    placeItems: "center",
    width: "42px",
    height: "42px",
    flexShrink: 0,
    borderRadius: "11px",
    background: "#eff6ff",
    color: "#2563eb",
  },
  driverInfo: {
    flex: 1,
    minWidth: "120px",
  },
  driverName: {
    margin: 0,
    fontSize: "14px",
    fontWeight: 800,
    overflowWrap: "anywhere",
  },
  username: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },
  status: {
    display: "inline-flex",
    padding: "6px 10px",
    borderRadius: "20px",
    fontSize: "11px",
    fontWeight: 800,
  },
  activeStatus: {
    background: "#dcfce7",
    color: "#166534",
  },
  disabledStatus: {
    background: "#fee2e2",
    color: "#991b1b",
  },
  date: {
    color: "#94a3b8",
    fontSize: "11px",
    margin: "13px 0",
  },
  disableButton: {
    display: "inline-flex",
    alignItems: "center",
    gap: "7px",
    padding: "9px 12px",
    border: "1px solid #fecaca",
    borderRadius: "8px",
    background: "#fff7f7",
    color: "#b91c1c",
    fontSize: "12px",
    fontWeight: 700,
    cursor: "pointer",
  },
  disabledNote: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
    color: "#64748b",
    fontSize: "12px",
  },
  emptyState: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    minHeight: "100px",
    padding: "15px",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.6,
    textAlign: "center",
  },
  error: {
    display: "flex",
    alignItems: "flex-start",
    gap: "9px",
    padding: "13px",
    borderRadius: "9px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    fontSize: "13px",
    lineHeight: 1.5,
    marginBottom: "16px",
  },
  success: {
    display: "flex",
    alignItems: "flex-start",
    gap: "9px",
    padding: "13px",
    borderRadius: "9px",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    fontSize: "13px",
    lineHeight: 1.5,
    marginBottom: "16px",
  },
  footer: {
    textAlign: "center",
    color: "#94a3b8",
    fontSize: "11px",
    marginTop: "25px",
  },
};
