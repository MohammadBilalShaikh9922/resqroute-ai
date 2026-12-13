
"use client";

import { useState } from "react";
import {
  ShieldCheck,
  UserPlus,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Loader2,
} from "lucide-react";

import { adminCreateDriver } from "../../../lib/api";

export default function AdminDriverRegistrationPage() {
  const [adminPassword, setAdminPassword] = useState("");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
        `Driver account created successfully for ${result.driver.full_name}. Username: ${result.driver.username}`
      );

      setUsername("");
      setFullName("");
      setAdminPassword("");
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

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <a href="/driver" style={styles.backLink}>
          <ArrowLeft size={16} />
          Back to Driver Dashboard
        </a>

        <section style={styles.card}>
          <div style={styles.icon}>
            <ShieldCheck size={30} />
          </div>

          <div style={styles.eyebrow}>
            RESQROUTE AI / ADMINISTRATION
          </div>

          <h1 style={styles.title}>Create Driver Account</h1>

          <p style={styles.description}>
            Register a new demonstration driver account.
            Only an authorized administrator can create accounts.
          </p>

          <div style={styles.notice}>
            <ShieldCheck size={18} />
            <span>
              Administrator authorization is verified by the server.
              Your backend administrator secret is never entered here.
            </span>
          </div>

          {error && (
            <div role="alert" style={styles.error}>
              <AlertTriangle size={18} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div role="status" style={styles.success}>
              <CheckCircle2 size={19} />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleCreateAccount}>
            <label style={styles.label} htmlFor="admin-password">
              Administrator Password
            </label>

            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={adminPassword}
              onChange={(event) =>
                setAdminPassword(event.target.value)
              }
              placeholder="Enter administrator password"
              style={styles.input}
              required
            />

            <label style={styles.label} htmlFor="driver-name">
              Driver Full Name
            </label>

            <input
              id="driver-name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(event) =>
                setFullName(event.target.value)
              }
              placeholder="Example: Demo Driver 02"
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
              placeholder="Example: driver02"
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
                ...styles.button,
                opacity: loading ? 0.65 : 1,
              }}
            >
              {loading ? (
                <>
                  <Loader2 size={18} />
                  Creating Account...
                </>
              ) : (
                <>
                  <UserPlus size={18} />
                  Create Driver Account
                </>
              )}
            </button>
          </form>

          <p style={styles.footer}>
            ResQRoute AI · Administrator Module · Simulation only
          </p>
        </section>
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
    maxWidth: "520px",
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
    marginBottom: "20px",
  },
  card: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "30px",
    boxShadow: "0 8px 30px rgba(15, 23, 42, 0.05)",
  },
  icon: {
    display: "grid",
    placeItems: "center",
    width: "58px",
    height: "58px",
    borderRadius: "14px",
    background: "#eff6ff",
    color: "#2563eb",
    marginBottom: "20px",
  },
  eyebrow: {
    color: "#2563eb",
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "1px",
    marginBottom: "10px",
  },
  title: {
    margin: "0 0 10px",
    fontSize: "27px",
    fontWeight: 800,
  },
  description: {
    color: "#64748b",
    fontSize: "14px",
    lineHeight: 1.6,
    marginBottom: "20px",
  },
  notice: {
    display: "flex",
    alignItems: "flex-start",
    gap: "10px",
    padding: "13px",
    borderRadius: "9px",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    color: "#1e40af",
    fontSize: "12px",
    lineHeight: 1.6,
    marginBottom: "20px",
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
    lineHeight: 1.6,
    marginBottom: "16px",
  },
  label: {
    display: "block",
    fontSize: "13px",
    fontWeight: 700,
    color: "#334155",
    marginBottom: "8px",
    marginTop: "17px",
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
    outlineColor: "#2563eb",
  },
  hint: {
    color: "#94a3b8",
    fontSize: "11px",
    lineHeight: 1.5,
    marginTop: "7px",
  },
  button: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "9px",
    width: "100%",
    padding: "14px",
    marginTop: "23px",
    border: "none",
    borderRadius: "9px",
    background: "#2563eb",
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
  },
  footer: {
    textAlign: "center",
    color: "#94a3b8",
    fontSize: "11px",
    marginTop: "25px",
  },
};
