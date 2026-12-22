
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Home,
  MapPinned,
  Truck,
  UserRound,
  ShieldCheck,
  ChevronRight,
  HeartPulse,
  Save,
  Activity,
} from "lucide-react";

import NearestFinder from "./NearestFinder";
import DriverDashboard from "./DriverDashboard";
import {
  requestPhoneOtp,
  verifyPhoneOtp,
  getUserProfile,
  updateUserProfile,
  logoutUser,
  isUserLoggedIn,
} from "../lib/api";

type AppTab = "home" | "nearest" | "driver" | "profile";

type UserProfile = {
  fullName: string;
  phone: string;
  emergencyContact: string;
  homeAddress: string;
  bloodGroup: string;
  medicalNotes: string;
};

const emptyProfile: UserProfile = {
  fullName: "",
  phone: "",
  emergencyContact: "",
  homeAddress: "",
  bloodGroup: "",
  medicalNotes: "",
};

export default function MobileAppShell() {
  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const [profile, setProfile] = useState<UserProfile>(emptyProfile);
  const [saved, setSaved] = useState(false);

  const [loggedIn, setLoggedIn] = useState(false);

  const [authPhone, setAuthPhone] = useState("");
  const [authOtp, setAuthOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtp, setDemoOtp] = useState("");

  const [authLoading, setAuthLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);

  const [profileError, setProfileError] = useState("");
  const [authError, setAuthError] = useState("");

  // Load the logged-in user's profile from the backend.
  const loadProfile = async () => {
    setProfileLoading(true);
    setProfileError("");

    try {
      const data = await getUserProfile();

      setProfile({
        fullName: data.full_name || "",
        phone: data.phone || "",
        emergencyContact: data.emergency_contact || "",
        homeAddress: data.home_address || "",
        bloodGroup: data.blood_group || "",
        medicalNotes: data.medical_notes || "",
      });

      setLoggedIn(true);
    } catch (error) {
      setLoggedIn(false);

      setProfileError(
        error instanceof Error
          ? error.message
          : "Unable to load your profile."
      );
    } finally {
      setProfileLoading(false);
    }
  };

  // Check whether a user session already exists.
  useEffect(() => {
    if (isUserLoggedIn()) {
      void loadProfile();
    } else {
      setLoggedIn(false);
      setProfileLoading(false);
    }
  }, []);

  // Update an individual profile field.
  const updateProfile = (
    field: keyof UserProfile,
    value: string
  ) => {
    setProfile((previous) => ({
      ...previous,
      [field]: value,
    }));

    setSaved(false);
    setProfileError("");
  };

  // Generate a free demo OTP for the entered Indian phone number.
  // This demo code is returned by the backend and is not sent by SMS.
  const handleRequestOtp = async () => {
    setAuthError("");
    setProfileError("");

    const normalizedPhone = authPhone.replace(/[\s-]/g, "");

    if (!/^(?:\+91)?[6-9]\d{9}$/.test(normalizedPhone)) {
      setAuthError("Please enter a valid Indian mobile number.");
      return;
    }

    setAuthLoading(true);

    try {
      const result = await requestPhoneOtp(normalizedPhone);

      setAuthPhone(result.phone || normalizedPhone);
      setDemoOtp(result.demo_otp);
      setOtpSent(true);
      setAuthOtp("");
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : "Unable to generate demo OTP."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  // Verify the demo OTP and open the user's saved profile.
  const handleVerifyOtp = async () => {
    setAuthError("");

    if (!/^\d{6}$/.test(authOtp.trim())) {
      setAuthError("Enter the six-digit OTP.");
      return;
    }

    setAuthLoading(true);

    try {
      await verifyPhoneOtp(authPhone.trim(), authOtp.trim());

      setAuthOtp("");
      setDemoOtp("");
      setOtpSent(false);

      await loadProfile();
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : "OTP verification failed. Please try again."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  // Save the profile directly to the backend database.
  const saveProfile = async () => {
    setSaved(false);
    setProfileError("");
    setProfileSaving(true);

    try {
      const updated = await updateUserProfile({
        full_name: profile.fullName,
        phone: profile.phone || null,
        emergency_contact:
          profile.emergencyContact || null,
        home_address: profile.homeAddress || null,
        blood_group: profile.bloodGroup || null,
        medical_notes: profile.medicalNotes || null,
      });

      setProfile({
        fullName: updated.full_name || "",
        phone: updated.phone || "",
        emergencyContact:
          updated.emergency_contact || "",
        homeAddress: updated.home_address || "",
        bloodGroup: updated.blood_group || "",
        medicalNotes: updated.medical_notes || "",
      });

      setSaved(true);
    } catch (error) {
      setProfileError(
        error instanceof Error
          ? error.message
          : "Unable to save your profile."
      );
    } finally {
      setProfileSaving(false);
    }
  };

  // Sign out and clear the local user session.
  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {
      // Clear the local session even if the server is unavailable.
    }

    setLoggedIn(false);
    setProfile(emptyProfile);
    setSaved(false);
    setAuthPhone("");
    setAuthOtp("");
    setDemoOtp("");
    setOtpSent(false);
    setAuthError("");
    setProfileError("");
  };

  const navigation = [
    {
      id: "home" as AppTab,
      label: "Home",
      icon: Home,
    },
    {
      id: "nearest" as AppTab,
      label: "Find Nearest",
      icon: MapPinned,
    },
    {
      id: "driver" as AppTab,
      label: "Driver",
      icon: Truck,
    },
    {
      id: "profile" as AppTab,
      label: "My Profile",
      icon: UserRound,
    },
  ];

  // HOME SCREEN
  const renderHome = () => (
    <div className="mobile-home">
      <div className="welcome-section">
        <div className="welcome-label">
          <span className="status-dot" />
          RESQROUTE AI MOBILE
        </div>

        <h1>
          Emergency coordination,
          <span> made simpler.</span>
        </h1>

        <p>
          Explore ambulance availability, nearby hospitals and
          driver coordination through this simulation platform.
        </p>

        <div className="demo-notice">
          <ShieldCheck size={17} />
          <span>
            Simulation prototype only. Not for real emergency
            dispatch.
          </span>
        </div>
      </div>

      <div className="section-heading">
        <div>
          <h2>Quick actions</h2>
          <p>Choose where you want to go.</p>
        </div>

        <Activity size={21} />
      </div>

      <button
        className="action-card nearest-card"
        onClick={() => setActiveTab("nearest")}
      >
        <div className="action-icon">
          <MapPinned size={24} />
        </div>

        <div className="action-content">
          <h3>Find Nearest</h3>
          <p>
            Explore nearby demo ambulances and hospitals.
          </p>
        </div>

        <ChevronRight size={21} />
      </button>

      <button
        className="action-card driver-card"
        onClick={() => setActiveTab("driver")}
      >
        <div className="action-icon">
          <Truck size={24} />
        </div>

        <div className="action-content">
          <h3>Driver Dashboard</h3>
          <p>
            Access driver login, assignments and tracking.
          </p>
        </div>

        <ChevronRight size={21} />
      </button>

      <button
        className="action-card profile-card"
        onClick={() => setActiveTab("profile")}
      >
        <div className="action-icon">
          <UserRound size={24} />
        </div>

        <div className="action-content">
          <h3>My Profile</h3>
          <p>
            Manage your account and saved profile details.
          </p>
        </div>

        <ChevronRight size={21} />
      </button>

      <div className="info-card">
        <div className="info-icon">
          <HeartPulse size={21} />
        </div>

        <div>
          <h3>Your profile, saved to your account</h3>
          <p>
            Sign in to save and retrieve your profile from
            the ResQRoute database across your sessions.
            Use demo information only.
          </p>
        </div>
      </div>

      <div className="home-footer">
        <span>RESQROUTE AI</span>
        <span>
          Smart ambulance coordination prototype
        </span>
      </div>
    </div>
  );

  // PROFILE SCREEN
  const renderProfile = () => (
    <div className="profile-screen">
      <div className="page-heading">
        <span className="eyebrow">PERSONAL ACCOUNT</span>

        <h1>My Profile</h1>

        <p>
          Manage your account and save your profile details
          to the ResQRoute database.
        </p>
      </div>

      {profileLoading ? (
        <div className="profile-state-card">
          <div className="loading-spinner" />

          <strong>Loading your profile...</strong>

          <p>
            Please wait while we check your account.
          </p>
        </div>
      ) : !loggedIn ? (
        <>
          <div className="privacy-notice">
            <ShieldCheck size={19} />
            <div>
              <strong>Free Demo Phone Login</strong>
              <p>
                Enter your mobile number to access your demo account.
                No name or email is required. No SMS is sent. The demo
                OTP is displayed in this app and this authentication
                is not suitable for real emergency use.
              </p>
            </div>
          </div>

          <div className="auth-card">
            <div className="auth-card-heading">
              <div className="auth-icon">
                <UserRound size={22} />
              </div>
              <div>
                <h2>
                  {otpSent ? "Verify your phone number" : "Continue with phone"}
                </h2>
                <p>
                  {otpSent
                    ? "Enter the six-digit demo code shown below."
                    : "Use your phone number to access your ResQRoute profile."}
                </p>
              </div>
            </div>

            <div className="auth-form">
              {!otpSent ? (
                <label>
                  Mobile number
                  <input
                    type="tel"
                    inputMode="tel"
                    value={authPhone}
                    onChange={(event) => setAuthPhone(event.target.value)}
                    placeholder="+91 98765 43210"
                    autoComplete="tel"
                    maxLength={16}
                  />
                </label>
              ) : (
                <>
                  <div className="demo-otp-box" role="status">
                    <strong>Your Demo OTP</strong>
                    <span>{demoOtp}</span>
                    <small>
                      This code is displayed for demonstration. No SMS was sent.
                    </small>
                  </div>

                  <label>
                    Six-digit OTP
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={authOtp}
                      onChange={(event) =>
                        setAuthOtp(
                          event.target.value.replace(/\D/g, "").slice(0, 6)
                        )
                      }
                      placeholder="Enter 6-digit OTP"
                    />
                  </label>
                </>
              )}

              {authError && (
                <div className="form-error" role="alert">
                  {authError}
                </div>
              )}

              {!otpSent ? (
                <button
                  className="save-profile-button"
                  onClick={handleRequestOtp}
                  disabled={authLoading}
                >
                  {authLoading ? "Generating..." : "Generate Demo OTP"}
                </button>
              ) : (
                <>
                  <button
                    className="save-profile-button"
                    onClick={handleVerifyOtp}
                    disabled={authLoading || authOtp.length !== 6}
                  >
                    {authLoading ? "Verifying..." : "Verify & Continue"}
                  </button>

                  <button
                    type="button"
                    className="logout-button"
                    onClick={() => {
                      setOtpSent(false);
                      setDemoOtp("");
                      setAuthOtp("");
                      setAuthError("");
                    }}
                    disabled={authLoading}
                  >
                    Change phone number
                  </button>
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="privacy-notice">
            <ShieldCheck size={19} />

            <div>
              <strong>Account connected</strong>

              <p>
                Your changes are saved to your account in
                the ResQRoute database when you select
                Save My Profile. This prototype is not for
                real emergency dispatch.
              </p>
            </div>
          </div>

          {profileError && (
            <div
              className="form-error profile-error"
              role="alert"
            >
              {profileError}
            </div>
          )}

          <div className="profile-form">
            <div className="profile-section-heading">
              <div>
                <h2>Personal details</h2>
                <p>
                  Keep your demo profile up to date.
                </p>
              </div>

              <span className="account-status">
                <span className="status-dot" />
                CONNECTED
              </span>
            </div>

            <label>
              Full name

              <input
                type="text"
                value={profile.fullName}
                onChange={(event) =>
                  updateProfile(
                    "fullName",
                    event.target.value
                  )
                }
                placeholder="Enter your full name"
              />
            </label>

            <label>
              Phone number

              <input
                type="tel"
                value={profile.phone}
                onChange={(event) =>
                  updateProfile(
                    "phone",
                    event.target.value
                  )
                }
                placeholder="Enter your phone number"
              />
            </label>

            <label>
              Emergency contact

              <input
                type="tel"
                value={profile.emergencyContact}
                onChange={(event) =>
                  updateProfile(
                    "emergencyContact",
                    event.target.value
                  )
                }
                placeholder="Optional demo contact number"
              />
            </label>

            <label>
              Home address

              <textarea
                value={profile.homeAddress}
                onChange={(event) =>
                  updateProfile(
                    "homeAddress",
                    event.target.value
                  )
                }
                placeholder="Enter a demo address only"
                rows={3}
              />
            </label>

            <label>
              Blood group

              <select
                value={profile.bloodGroup}
                onChange={(event) =>
                  updateProfile(
                    "bloodGroup",
                    event.target.value
                  )
                }
              >
                <option value="">
                  Select blood group
                </option>

                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="Unknown">Unknown</option>
              </select>
            </label>

            <label>
              Medical notes

              <textarea
                value={profile.medicalNotes}
                onChange={(event) =>
                  updateProfile(
                    "medicalNotes",
                    event.target.value
                  )
                }
                placeholder="Demo notes only — do not enter real medical information"
                rows={3}
              />
            </label>

            <button
              className="save-profile-button"
              onClick={saveProfile}
              disabled={
                profileSaving ||
                !profile.fullName.trim()
              }
            >
              <Save size={18} />

              {profileSaving
                ? "Saving to database..."
                : "Save My Profile"}
            </button>

            {saved && (
              <div
                className="saved-message"
                role="status"
              >
                <ShieldCheck size={17} />

                Profile saved successfully to your account.
              </div>
            )}

            <button
              className="logout-button"
              onClick={handleLogout}
            >
              Sign Out
            </button>
          </div>
        </>
      )}
    </div>
  );

  return (
    <main className="mobile-app-shell">
      <header className="mobile-topbar">
        <div className="brand">
          <div className="brand-mark">
            <Activity size={23} />
          </div>

          <div>
            <strong>
              RESQROUTE<span> AI</span>
            </strong>

            <small>SMART AMBULANCE SYSTEM</small>
          </div>
        </div>

        <div className="topbar-status">
          <span className="status-dot" />
          DEMO
        </div>
      </header>

      <div className="mobile-app-content">
        {activeTab === "home" && renderHome()}

        {activeTab === "nearest" && (
          <section className="embedded-screen">
            <div className="embedded-heading">
              <span className="eyebrow">
                LOCATION SERVICES
              </span>

              <h1>Find Nearest</h1>

              <p>
                Explore the existing ambulance and hospital
                discovery features.
              </p>
            </div>

            <NearestFinder />
          </section>
        )}

        {activeTab === "driver" && (
          <section className="embedded-screen">
            <div className="embedded-heading">
              <span className="eyebrow">
                DRIVER OPERATIONS
              </span>

              <h1>Driver Dashboard</h1>

              <p>
                Driver login, assignments, vehicle presence
                and GPS tracking.
              </p>
            </div>

            <DriverDashboard />

            <div className="management-link-card">
              <div className="management-icon">
                <ShieldCheck size={22} />
              </div>

              <div>
                <h3>Driver Management</h3>

                <p>
                  Manage driver accounts and ambulance QR codes.
                </p>

                <Link href="/admin/drivers">
                  Open Driver Management
                  <ChevronRight size={16} />
                </Link>
              </div>
            </div>
          </section>
        )}

        {activeTab === "profile" && renderProfile()}
      </div>

      <nav
        className="mobile-bottom-nav"
        aria-label="Main navigation"
      >
        {navigation.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              className={`nav-item ${
                isActive ? "active" : ""
              }`}
              onClick={() => setActiveTab(item.id)}
              aria-current={
                isActive ? "page" : undefined
              }
            >
              <Icon
                size={21}
                strokeWidth={isActive ? 2.5 : 1.8}
              />

              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <style jsx>{`
        .mobile-app-shell,
        .mobile-app-shell * {
          box-sizing: border-box;
        }

        .mobile-app-shell {
          position: relative;
          isolation: isolate;
          width: 100%;
          max-width: 100vw;
          min-width: 0;
          overflow-x: clip;
          zoom: 1;
        }

        .mobile-app-shell .nav-item {
          width: auto;
          margin: 0;
          padding: 0;
          text-align: center;
          border: 0;
          font-family: Arial, Helvetica, sans-serif;
        }

        .mobile-app-shell {
          --app-bg: #f5f8f6;
          --app-panel: #ffffff;
          --app-panel-light: #edf5ef;
          --app-border: #e1e9e3;
          --app-green: #168653;
          --app-text: #17251c;
          --app-muted: #68796e;

          min-height: 100dvh;
          background: var(--app-bg);
          color: var(--app-text);
          font-family: Arial, Helvetica, sans-serif;
          padding-bottom: calc(
            82px + env(safe-area-inset-bottom)
          );
          overflow-x: hidden;
        }

        .mobile-topbar {
          position: sticky;
          top: 0;
          z-index: 50;
          min-height: 67px;
          padding: 12px 17px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: rgba(255, 255, 255, 0.97);
          border-bottom: 1px solid var(--app-border);
          backdrop-filter: blur(16px);
        }

        .brand {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .brand-mark {
          width: 39px;
          height: 39px;
          border-radius: 12px;
          display: grid;
          place-items: center;
          color: var(--app-green);
          background: rgba(85, 223, 120, 0.12);
          border: 1px solid rgba(85, 223, 120, 0.25);
        }

        .brand strong {
          display: block;
          font-size: 15px;
          letter-spacing: 1px;
        }

        .brand strong span {
          color: var(--app-green);
        }

        .brand small {
          display: block;
          margin-top: 3px;
          color: var(--app-muted);
          font-size: 8px;
          letter-spacing: 1.1px;
        }

        .topbar-status {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 7px 10px;
          border-radius: 20px;
          color: var(--app-green);
          background: rgba(85, 223, 120, 0.08);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .status-dot {
          width: 7px;
          height: 7px;
          display: inline-block;
          flex: 0 0 auto;
          border-radius: 50%;
          background: var(--app-green);
          box-shadow: 0 0 10px rgba(85, 223, 120, 0.65);
        }

        .mobile-app-content {
          width: 100%;
          max-width: 760px;
          min-height: calc(100dvh - 150px);
          margin: 0 auto;
          padding: 19px 15px 28px;
        }

        .welcome-section {
          padding: 23px 19px;
          border: 1px solid var(--app-border);
          border-radius: 21px;
          background:
            radial-gradient(
              circle at 90% 10%,
              rgba(85, 223, 120, 0.15),
              transparent 40%
            ),
            linear-gradient(
              145deg,
              #ffffff,
              #edf6ef 70%
            );
        }

        .welcome-label {
          display: flex;
          align-items: center;
          gap: 8px;
          color: var(--app-green);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.5px;
        }

        .welcome-section h1 {
          max-width: 420px;
          margin: 23px 0 12px;
          font-size: clamp(29px, 8vw, 39px);
          line-height: 1.13;
          letter-spacing: -1.5px;
        }

        .welcome-section h1 span {
          color: var(--app-green);
        }

        .welcome-section > p {
          margin: 0;
          color: #68796e;
          font-size: 13px;
          line-height: 1.7;
        }

        .demo-notice {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          margin-top: 21px;
          padding: 12px;
          border: 1px solid rgba(255, 190, 90, 0.2);
          border-radius: 12px;
          color: #e9c58e;
          background: rgba(255, 190, 90, 0.06);
          font-size: 11px;
          line-height: 1.5;
        }

        .demo-notice svg {
          flex-shrink: 0;
        }

        .section-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin: 28px 2px 14px;
          color: var(--app-green);
        }

        .section-heading h2 {
          margin: 0;
          color: var(--app-text);
          font-size: 19px;
        }

        .section-heading p {
          margin: 5px 0 0;
          color: var(--app-muted);
          font-size: 12px;
        }

        .action-card {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 13px;
          margin-bottom: 11px;
          padding: 16px 13px;
          text-align: left;
          color: var(--app-text);
          background: var(--app-panel);
          border: 1px solid var(--app-border);
          border-radius: 16px;
          cursor: pointer;
          transition:
            border-color 0.2s,
            background 0.2s;
        }

        .action-card:active {
          background: var(--app-panel-light);
          border-color: rgba(85, 223, 120, 0.45);
        }

        .action-icon {
          width: 45px;
          height: 45px;
          flex: 0 0 45px;
          display: grid;
          place-items: center;
          border-radius: 13px;
          color: var(--app-green);
          background: rgba(85, 223, 120, 0.1);
        }

        .action-content {
          flex: 1;
          min-width: 0;
        }

        .action-content h3 {
          margin: 0 0 5px;
          font-size: 14px;
        }

        .action-content p {
          margin: 0;
          color: var(--app-muted);
          font-size: 11px;
          line-height: 1.5;
        }

        .action-card > svg {
          flex-shrink: 0;
          color: #718477;
        }

        .info-card {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          margin-top: 21px;
          padding: 16px;
          border: 1px solid rgba(85, 223, 120, 0.17);
          border-radius: 15px;
          background: rgba(85, 223, 120, 0.055);
        }

        .info-icon {
          color: var(--app-green);
        }

        .info-card h3 {
          margin: 0 0 6px;
          font-size: 13px;
        }

        .info-card p {
          margin: 0;
          color: var(--app-muted);
          font-size: 11px;
          line-height: 1.6;
        }

        .home-footer {
          display: flex;
          flex-direction: column;
          gap: 5px;
          margin-top: 29px;
          color: #65766a;
          font-size: 10px;
          text-align: center;
        }

        .home-footer span:first-child {
          color: var(--app-green);
          font-weight: 800;
          letter-spacing: 1.5px;
        }

        .embedded-heading {
          margin: 2px 2px 20px;
        }

        .eyebrow {
          color: var(--app-green);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.5px;
        }

        .embedded-heading h1,
        .page-heading h1 {
          margin: 9px 0 7px;
          font-size: 27px;
          letter-spacing: -0.7px;
        }

        .embedded-heading p,
        .page-heading p {
          margin: 0;
          color: var(--app-muted);
          font-size: 12px;
          line-height: 1.65;
        }

        .embedded-screen {
          min-width: 0;
          width: 100%;
          overflow-wrap: anywhere;
        }

        .embedded-screen :global(*) {
          max-width: 100%;
        }

        .profile-screen {
          padding-bottom: 15px;
        }

        .page-heading {
          margin: 2px 2px 20px;
        }

        .profile-state-card,
        .auth-card {
          padding: 19px;
          border: 1px solid var(--app-border);
          border-radius: 18px;
          background: var(--app-panel);
          box-shadow: 0 8px 25px rgba(24, 55, 35, 0.045);
        }

        .profile-state-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 9px;
          padding: 35px 18px;
          text-align: center;
        }

        .profile-state-card p,
        .auth-card-heading p,
        .profile-section-heading p {
          margin: 5px 0 0;
          color: var(--app-muted);
          font-size: 11px;
          line-height: 1.6;
        }

        .loading-spinner {
          width: 27px;
          height: 27px;
          border: 3px solid #dce9df;
          border-top-color: var(--app-green);
          border-radius: 50%;
          animation: profile-spin 0.8s linear infinite;
        }

        @keyframes profile-spin {
          to {
            transform: rotate(360deg);
          }
        }

        .auth-card-heading {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 20px;
        }

        .auth-icon {
          width: 45px;
          height: 45px;
          display: grid;
          flex: 0 0 45px;
          place-items: center;
          border-radius: 13px;
          color: var(--app-green);
          background: rgba(22, 134, 83, 0.09);
        }

        .auth-card-heading h2,
        .profile-section-heading h2 {
          margin: 0;
          font-size: 16px;
        }

        .auth-form {
          display: flex;
          flex-direction: column;
          gap: 15px;
        }

        .auth-form label {
          display: flex;
          flex-direction: column;
          gap: 8px;
          color: #26382c;
          font-size: 12px;
          font-weight: 700;
        }

        .auth-form input {
          width: 100%;
          min-height: 46px;
          padding: 12px;
          border: 1px solid rgba(145, 163, 151, 0.3);
          border-radius: 10px;
          outline: none;
          color: var(--app-text);
          background: #f7faf8;
          font: inherit;
          font-size: 13px;
        }

        .auth-form input:focus {
          border-color: var(--app-green);
        }

        .demo-otp-box {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          padding: 17px;
          border: 1px dashed rgba(22, 134, 83, 0.45);
          border-radius: 12px;
          background: rgba(22, 134, 83, 0.06);
          text-align: center;
        }

        .demo-otp-box strong {
          color: var(--app-text);
          font-size: 12px;
        }

        .demo-otp-box span {
          color: var(--app-green);
          font-size: 30px;
          font-weight: 900;
          letter-spacing: 8px;
        }

        .demo-otp-box small {
          color: var(--app-muted);
          font-size: 10px;
          line-height: 1.5;
        }

        .form-error {
          margin: 0 0 14px;
          padding: 11px 12px;
          border: 1px solid #f0caca;
          border-radius: 10px;
          color: #a32d2d;
          background: #fff4f4;
          font-size: 11px;
          line-height: 1.5;
        }

        .profile-error {
          margin-top: 0;
        }

        .profile-section-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 3px;
        }

        .account-status {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 7px 9px;
          border-radius: 20px;
          color: var(--app-green);
          background: rgba(22, 134, 83, 0.08);
          font-size: 8px;
          font-weight: 800;
          letter-spacing: 0.6px;
          white-space: nowrap;
        }

        .account-status .status-dot {
          width: 6px;
          height: 6px;
        }

        .privacy-notice {
          display: flex;
          align-items: flex-start;
          gap: 11px;
          margin-bottom: 19px;
          padding: 14px;
          border: 1px solid rgba(85, 223, 120, 0.2);
          border-radius: 14px;
          background: rgba(85, 223, 120, 0.06);
          color: var(--app-green);
        }

        .privacy-notice svg {
          flex-shrink: 0;
        }

        .privacy-notice strong {
          display: block;
          color: var(--app-text);
          font-size: 12px;
        }

        .privacy-notice p {
          margin: 5px 0 0;
          color: var(--app-muted);
          font-size: 11px;
          line-height: 1.6;
        }

        .profile-form {
          display: flex;
          flex-direction: column;
          gap: 15px;
          padding: 17px;
          border: 1px solid var(--app-border);
          border-radius: 17px;
          background: var(--app-panel);
        }

        .profile-form label {
          display: flex;
          flex-direction: column;
          gap: 8px;
          color: #26382c;
          font-size: 12px;
          font-weight: 700;
        }

        .profile-form input,
        .profile-form textarea,
        .profile-form select {
          width: 100%;
          min-height: 45px;
          box-sizing: border-box;
          padding: 12px;
          border: 1px solid rgba(145, 163, 151, 0.2);
          border-radius: 10px;
          outline: none;
          color: var(--app-text);
          background: #f7faf8;
          font: inherit;
          font-size: 13px;
        }

        .profile-form textarea {
          resize: vertical;
          min-height: 85px;
        }

        .profile-form input:focus,
        .profile-form textarea:focus,
        .profile-form select:focus {
          border-color: var(--app-green);
        }

        .profile-form input::placeholder,
        .profile-form textarea::placeholder {
          color: #627368;
        }

        .save-profile-button {
          min-height: 48px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          margin-top: 3px;
          border: 0;
          border-radius: 12px;
          color: #07100a;
          background: var(--app-green);
          font-size: 13px;
          font-weight: 800;
          cursor: pointer;
        }

        .save-profile-button:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .saved-message {
          display: flex;
          align-items: center;
          gap: 8px;
          color: var(--app-green);
          font-size: 12px;
        }

        .logout-button {
          min-height: 43px;
          border: 1px solid #e4eae5;
          border-radius: 11px;
          color: #a33b3b;
          background: #fff;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .management-link-card {
          display: flex;
          gap: 13px;
          margin-top: 22px;
          padding: 16px;
          border: 1px solid var(--app-border);
          border-radius: 15px;
          background: var(--app-panel);
        }

        .management-icon {
          color: var(--app-green);
        }

        .management-link-card h3 {
          margin: 0 0 6px;
          font-size: 14px;
        }

        .management-link-card p {
          margin: 0 0 11px;
          color: var(--app-muted);
          font-size: 11px;
          line-height: 1.5;
        }

        .management-link-card a {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          color: var(--app-green);
          font-size: 12px;
          font-weight: 700;
          text-decoration: none;
        }

        .mobile-bottom-nav {
          position: fixed;
          z-index: 100;
          right: 0;
          bottom: 0;
          left: 0;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          padding: 9px 5px calc(
            9px + env(safe-area-inset-bottom)
          );
          border-top: 1px solid var(--app-border);
          background: rgba(255, 255, 255, 0.98);
          backdrop-filter: blur(18px);
        }

        .mobile-app-shell :global(.leaflet-container) {
          position: relative;
          z-index: 0;
        }

        .nav-item {
          min-width: 0;
          min-height: 48px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 5px;
          border: 0;
          border-radius: 10px;
          color: #829387;
          background: transparent;
          font-size: 9px;
          font-weight: 600;
          cursor: pointer;
        }

        .nav-item.active {
          color: var(--app-green);
          background: rgba(85, 223, 120, 0.08);
        }

        @media (min-width: 700px) {
          .mobile-app-content {
            padding: 25px 22px 35px;
          }

          .mobile-bottom-nav {
            left: 50%;
            right: auto;
            width: min(100%, 760px);
            transform: translateX(-50%);
            border-right: 1px solid var(--app-border);
            border-left: 1px solid var(--app-border);
            border-radius: 15px 15px 0 0;
          }
        }
      `}</style>
    </main>
  );
}
