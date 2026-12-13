
"use client";

import { useState } from "react";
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
} from "lucide-react";
import { useRouter } from "next/navigation";

import {
  adminCreateDriver,
  getAdminDrivers,
  adminDisableDriver,
  type AdminDriver,
} from "../../../lib/api";

export default function AdminDriverRegistrationPage() {
  const router = useRouter();

  const [adminPassword, setAdminPassword] = useState("");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");

  const [drivers, setDrivers] = useState<AdminDriver[]>([]);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [disablingId, setDisablingId] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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

    if (!adminPassword || !username.trim() || !fullName.trim()) {
      setError("Please complete all fields.");
      return;
    }

    setLoading(true);

    try {
      const result = await adminCreateDriver(
        adminPassword,
        username,
        fullName
      );

      setSuccess(
        `Account created successfully for ${result.driver.full_name}. Username: ${result.driver.username}`
      );

      setUsername("");
      setFullName("");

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
              Manage demonstration driver accounts.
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

        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>
            <ShieldCheck size={19} />
            Administrator Authorization
          </h2>

          <p style={styles.description}>
            Enter your administrator panel password to load or manage
            driver accounts. The password is not saved in browser storage.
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
              {loading ? "Creating Account..." : "Create Driver Account"}
            </button>
          </form>
        </section>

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

                  <p style={styles.date}>
                    Registered:{" "}
                    {driver.created_at
                      ? new Date(driver.created_at).toLocaleString()
                      : "Not available"}
                  </p>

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
