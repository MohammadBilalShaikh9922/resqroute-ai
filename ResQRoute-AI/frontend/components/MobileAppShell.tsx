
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
  ArrowUpRight,
  Navigation,
  Building2,
  Sparkles,
  Ambulance,
} from "lucide-react";

import NearestFinder from "./NearestFinder";
import DriverDashboard from "./DriverDashboard";
import MobileRecentRequests from "./MobileRecentRequests";
import {
  getOrCreateMobileProfileId,
  getMobileGuestProfile,
  saveMobileGuestProfile,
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
  const [profileId, setProfileId] = useState("");
  const [saved, setSaved] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      setProfileLoading(true);
      setProfileError("");

      try {
        const id = getOrCreateMobileProfileId();

        if (cancelled) return;

        setProfileId(id);

        const data = await getMobileGuestProfile(id);

        if (cancelled) return;

        setProfile({
          fullName: data.full_name || "",
          phone: data.phone || "",
          emergencyContact: data.emergency_contact || "",
          homeAddress: data.home_address || "",
          bloodGroup: data.blood_group || "",
          medicalNotes: data.medical_notes || "",
        });
      } catch (error) {
        if (cancelled) return;

        setProfileError(
          error instanceof Error
            ? error.message
            : "Unable to load your profile. Please try again."
        );
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    };

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, []);

  const updateProfile = (field: keyof UserProfile, value: string) => {
    setProfile((previous) => ({ ...previous, [field]: value }));
    setSaved(false);
    setProfileError("");
  };

  const saveProfile = async () => {
    if (!profileId) {
      setProfileError(
        "Your local profile could not be identified. Please refresh the app."
      );
      return;
    }

    setSaved(false);
    setProfileError("");
    setProfileSaving(true);

    try {
      const updated = await saveMobileGuestProfile(profileId, {
        full_name: profile.fullName,
        phone: profile.phone || null,
        emergency_contact: profile.emergencyContact || null,
        home_address: profile.homeAddress || null,
        blood_group: profile.bloodGroup || null,
        medical_notes: profile.medicalNotes || null,
      });

      setProfile({
        fullName: updated.full_name || "",
        phone: updated.phone || "",
        emergencyContact: updated.emergency_contact || "",
        homeAddress: updated.home_address || "",
        bloodGroup: updated.blood_group || "",
        medicalNotes: updated.medical_notes || "",
      });

      setSaved(true);
    } catch (error) {
      setProfileError(
        error instanceof Error
          ? error.message
          : "Unable to save your profile. Please try again."
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const navigation = [
    { id: "home" as AppTab, label: "Home", icon: Home },
    { id: "nearest" as AppTab, label: "Find Nearest", icon: MapPinned },
    { id: "driver" as AppTab, label: "Driver", icon: Truck },
    { id: "profile" as AppTab, label: "My Profile", icon: UserRound },
  ];

  // PREMIUM HOME SCREEN
  const renderHome = () => (
    <div className="mobile-home">
      <section className="hero-card">
        <div className="hero-decoration hero-decoration-one" />
        <div className="hero-decoration hero-decoration-two" />

        <div className="hero-topline">
          <span className="hero-brand">
            <span className="hero-brand-icon">
              <Activity size={16} />
            </span>
            RESQROUTE AI
          </span>

          <span className="hero-demo">
            <span className="status-dot" />
            DEMO MODE
          </span>
        </div>

        <div className="hero-content">
          <span className="hero-eyebrow">
            <Sparkles size={13} />
            SMART EMERGENCY COORDINATION
          </span>

          <h1>
            Every second
            <br />
            <span>matters.</span>
          </h1>

          <p>
            Explore a smarter way to discover nearby emergency
            resources and coordinate ambulance operations.
          </p>

          <button
            className="hero-primary-button"
            onClick={() => setActiveTab("nearest")}
          >
            <Navigation size={17} />
            Find Nearby Resources
            <ArrowUpRight size={17} />
          </button>
        </div>

        <div className="hero-map-preview">
          <div className="map-preview-grid" />
          <div className="map-road map-road-one" />
          <div className="map-road map-road-two" />
          <div className="map-road map-road-three" />
        
          <div className="map-preview-label">
            <span className="map-preview-dot" />
            ILLUSTRATIVE DEMO MAP
          </div>
        
          <div className="map-marker map-marker-one">+</div>
          <div className="map-marker map-marker-two">+</div>
          <div className="map-marker map-marker-three">+</div>
        
          <div className="map-preview-caption">
            <strong>Resource discovery</strong>
            <span>Explore nearby locations</span>
          </div>
        </div>

        <div className="hero-bottom">
          <span>AMBULANCE DISCOVERY</span>
          <span className="hero-bottom-line" />
          <span>HOSPITAL DISCOVERY</span>
        </div>
      </section>

      <div className="home-intro">
        <div>
          <span className="section-kicker">YOUR CONTROL CENTRE</span>
          <h2>What would you like to do?</h2>
          <p>Choose a service to explore.</p>
        </div>
        <div className="intro-icon">
          <Activity size={21} />
        </div>
      </div>

      <div className="quick-grid">
        <button
          className="quick-card quick-card-primary"
          onClick={() => setActiveTab("nearest")}
        >
          <div className="quick-card-top">
            <span className="quick-icon">
              <MapPinned size={23} />
            </span>
            <ArrowUpRight size={19} className="quick-arrow" />
          </div>
          <h3>Find Nearest</h3>
          <p>Explore nearby demo ambulances and hospitals.</p>
          <span className="quick-card-link">Explore services <ChevronRight size={14} /></span>
        </button>

        <button
          className="quick-card"
          onClick={() => setActiveTab("driver")}
        >
          <div className="quick-card-top">
            <span className="quick-icon quick-icon-blue">
              <Truck size={23} />
            </span>
            <ArrowUpRight size={19} className="quick-arrow" />
          </div>
          <h3>Driver Dashboard</h3>
          <p>Access driver tools, assignments and tracking.</p>
          <span className="quick-card-link">Open dashboard <ChevronRight size={14} /></span>
        </button>

        <button
          className="quick-card"
          onClick={() => setActiveTab("profile")}
        >
          <div className="quick-card-top">
            <span className="quick-icon quick-icon-purple">
              <UserRound size={23} />
            </span>
            <ArrowUpRight size={19} className="quick-arrow" />
          </div>
          <h3>My Profile</h3>
          <p>Manage your browser-linked demo profile.</p>
          <span className="quick-card-link">View profile <ChevronRight size={14} /></span>
        </button>
      </div>

      <MobileRecentRequests />

      <section className="capabilities-section">
        <div className="section-title-row">
          <div>
            <span className="section-kicker">PLATFORM OVERVIEW</span>
            <h2>Built around coordination</h2>
          </div>
          <span className="overview-symbol">
            <HeartPulse size={20} />
          </span>
        </div>

        <div className="capability-row">
          <span className="capability-icon capability-green">
            <Ambulance size={20} />
          </span>
          <div className="capability-copy">
            <h3>Ambulance discovery</h3>
            <p>Explore ambulance records and available location information.</p>
          </div>
          <ChevronRight size={18} className="capability-arrow" />
        </div>

        <div className="capability-row">
          <span className="capability-icon capability-orange">
            <Building2 size={20} />
          </span>
          <div className="capability-copy">
            <h3>Hospital discovery</h3>
            <p>Explore hospital locations around a selected pickup point.</p>
          </div>
          <ChevronRight size={18} className="capability-arrow" />
        </div>

        <div className="capability-row">
          <span className="capability-icon capability-blue">
            <Navigation size={20} />
          </span>
          <div className="capability-copy">
            <h3>Driver coordination</h3>
            <p>Explore driver tools and simulated GPS tracking.</p>
          </div>
          <ChevronRight size={18} className="capability-arrow" />
        </div>
      </section>

      <section className="profile-reminder">
        <div className="reminder-icon">
          <ShieldCheck size={22} />
        </div>
        <div>
          <h3>Your profile, your browser</h3>
          <p>
            Your demo profile is stored in the ResQRoute database
            and linked to this browser. Use demo information only.
          </p>
          <button onClick={() => setActiveTab("profile")}>
            Manage profile <ArrowUpRight size={14} />
          </button>
        </div>
      </section>

      <div className="prototype-notice">
        <ShieldCheck size={17} />
        <p>
          <strong>Simulation prototype only.</strong> ResQRoute AI is
          not connected to a verified emergency dispatch service.
          Do not use it for real emergencies.
        </p>
      </div>

      <footer className="home-footer">
        <strong>RESQROUTE <span>AI</span></strong>
        <span>Smart ambulance coordination prototype</span>
      </footer>
    </div>
  );

  // PROFILE SCREEN
  const renderProfile = () => (
    <div className="profile-screen">
      <div className="page-heading">
        <span className="eyebrow">PERSONAL PROFILE</span>
        <h1>My Profile</h1>
        <p>
          Manage your profile details. No account, login or OTP is required.
        </p>
      </div>

      {profileLoading ? (
        <div className="profile-state-card">
          <div className="loading-spinner" />
          <strong>Loading your profile...</strong>
          <p>Connecting to the ResQRoute database.</p>
        </div>
      ) : (
        <>
          <div className="privacy-notice">
            <ShieldCheck size={19} />
            <div>
              <strong>Anonymous device profile</strong>
              <p>
                Your profile is saved in the ResQRoute database using
                an anonymous ID stored in this browser. No phone
                verification or login is needed. Clearing this
                browser's site data may permanently remove your
                access to this profile.
              </p>
            </div>
          </div>

          {profileError && (
            <div className="form-error profile-error" role="alert">
              {profileError}
            </div>
          )}

          <div className="profile-form">
            <div className="profile-section-heading">
              <div>
                <h2>Personal details</h2>
                <p>Update your profile information below.</p>
              </div>
              <span className="account-status">
                <span className="status-dot" />
                DEVICE LINKED
              </span>
            </div>

            <label>
              Full name
              <input
                type="text"
                value={profile.fullName}
                onChange={(event) => updateProfile("fullName", event.target.value)}
                placeholder="Enter your full name"
                maxLength={120}
              />
            </label>

            <label>
              Phone number
              <input
                type="tel"
                value={profile.phone}
                onChange={(event) => updateProfile("phone", event.target.value)}
                placeholder="Enter your phone number"
                maxLength={30}
              />
            </label>

            <label>
              Emergency contact
              <input
                type="tel"
                value={profile.emergencyContact}
                onChange={(event) => updateProfile("emergencyContact", event.target.value)}
                placeholder="Optional demo contact number"
                maxLength={30}
              />
            </label>

            <label>
              Home address
              <textarea
                value={profile.homeAddress}
                onChange={(event) => updateProfile("homeAddress", event.target.value)}
                placeholder="Enter a demo address only"
                rows={3}
                maxLength={1000}
              />
            </label>

            <label>
              Blood group
              <select
                value={profile.bloodGroup}
                onChange={(event) => updateProfile("bloodGroup", event.target.value)}
              >
                <option value="">Select blood group</option>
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
                onChange={(event) => updateProfile("medicalNotes", event.target.value)}
                placeholder="Demo notes only — do not enter real medical information"
                rows={3}
                maxLength={2000}
              />
            </label>

            <button
              className="save-profile-button"
              onClick={saveProfile}
              disabled={profileSaving || profileLoading || !profileId}
            >
              <Save size={18} />
              {profileSaving ? "Saving to database..." : "Save My Profile"}
            </button>

            {saved && (
              <div className="saved-message" role="status">
                <ShieldCheck size={17} />
                Profile saved successfully to the ResQRoute database.
              </div>
            )}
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
            <strong>RESQROUTE<span> AI</span></strong>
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
              <span className="eyebrow">LOCATION SERVICES</span>
              <h1>Find Nearest</h1>
              <p>
                Explore the existing ambulance and hospital discovery features.
              </p>
            </div>
            <NearestFinder />
          </section>
        )}

        {activeTab === "driver" && (
          <section className="embedded-screen">
            <div className="embedded-heading">
              <span className="eyebrow">DRIVER OPERATIONS</span>
              <h1>Driver Dashboard</h1>
              <p>
                Driver login, assignments, vehicle presence and GPS tracking.
              </p>
            </div>

            <DriverDashboard />

            <div className="management-link-card">
              <div className="management-icon">
                <ShieldCheck size={22} />
              </div>
              <div>
                <h3>Driver Management</h3>
                <p>Manage driver accounts and ambulance QR codes.</p>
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

      <nav className="mobile-bottom-nav" aria-label="Main navigation">
        {navigation.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              className={`nav-item ${isActive ? "active" : ""}`}
              onClick={() => setActiveTab(item.id)}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon size={21} strokeWidth={isActive ? 2.5 : 1.8} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <style jsx global>{`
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
          min-height: 100dvh;
          overflow-x: hidden;
          background: #f5f8f6;
          color: #17251c;
          font-family: Arial, Helvetica, sans-serif;
          padding-bottom: calc(82px + env(safe-area-inset-bottom));
          --app-bg: #f5f8f6;
          --app-panel: #ffffff;
          --app-panel-light: #edf5ef;
          --app-border: #e1e9e3;
          --app-green: #168653;
          --app-text: #17251c;
          --app-muted: #68796e;
        }

        .mobile-app-shell .nav-item {
          width: auto;
          margin: 0;
          padding: 0;
          text-align: center;
          border: 0;
          font-family: Arial, Helvetica, sans-serif;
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
          background: #e8f6ed;
          border: 1px solid #d3eadb;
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
          background: #edf7f0;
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
          background: #20a45e;
          box-shadow: 0 0 9px rgba(32, 164, 94, 0.35);
        }

        .mobile-app-content {
          width: 100%;
          max-width: 760px;
          min-height: calc(100dvh - 150px);
          margin: 0 auto;
          padding: 19px 15px 28px;
        }

        /* HOME HERO */
        .hero-card {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          min-height: 365px;
          padding: 20px;
          border-radius: 25px;
          color: #ffffff;
          background: linear-gradient(135deg, #0c7045 0%, #168653 48%, #25a568 100%);
          box-shadow: 0 16px 35px rgba(19, 111, 68, 0.16);
        }

        .hero-decoration {
          position: absolute;
          z-index: -1;
          pointer-events: none;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 50%;
        }

        .hero-decoration-one {
          width: 270px;
          height: 270px;
          top: 65px;
          right: -125px;
        }

        .hero-decoration-two {
          width: 190px;
          height: 190px;
          top: 105px;
          right: -85px;
        }

        .hero-topline {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
        }

        .hero-brand {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.3px;
        }

        .hero-brand-icon {
          width: 27px;
          height: 27px;
          display: grid;
          place-items: center;
          border: 1px solid rgba(255, 255, 255, 0.25);
          border-radius: 9px;
          background: rgba(255, 255, 255, 0.12);
        }

        .hero-demo {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 7px 9px;
          border: 1px solid rgba(255, 255, 255, 0.22);
          border-radius: 20px;
          color: #ffffff;
          background: rgba(255, 255, 255, 0.1);
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 0.8px;
        }

        .hero-demo .status-dot {
          width: 6px;
          height: 6px;
          background: #b7f5ca;
          box-shadow: none;
        }

        .hero-content {
          max-width: 390px;
          margin-top: 35px;
        }

        .hero-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          color: #d8f7e3;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.2px;
        }

        .hero-content h1 {
          margin: 17px 0 12px;
          font-size: clamp(39px, 10vw, 49px);
          line-height: 1.03;
          letter-spacing: -2px;
        }

        .hero-content h1 span {
          color: #bdf2ce;
        }

        .hero-content > p {
          max-width: 330px;
          margin: 0;
          color: rgba(255, 255, 255, 0.82);
          font-size: 12px;
          line-height: 1.75;
        }

        .hero-primary-button {
          min-height: 46px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          margin-top: 22px;
          padding: 0 15px;
          border: 0;
          border-radius: 12px;
          color: #12633e;
          background: #ffffff;
          font-size: 11px;
          font-weight: 800;
          cursor: pointer;
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .hero-primary-button:active {
          transform: scale(0.97);
        }

        .hero-bottom {
          display: flex;
          align-items: center;
          gap: 9px;
          margin-top: 27px;
          color: rgba(255, 255, 255, 0.7);
          font-size: 8px;
          font-weight: 700;
          letter-spacing: 0.8px;
        }

        .hero-bottom-line {
          width: 25px;
          height: 1px;
          background: rgba(255, 255, 255, 0.45);
        }

        /* HOME SECTIONS */
        .home-intro {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin: 29px 2px 15px;
        }

        .section-kicker {
          color: var(--app-green);
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.3px;
        }

        .home-intro h2,
        .section-title-row h2 {
          margin: 6px 0 5px;
          color: #17251c;
          font-size: 19px;
          letter-spacing: -0.5px;
        }

        .home-intro p {
          margin: 0;
          color: #758379;
          font-size: 11px;
        }

        .intro-icon,
        .overview-symbol {
          width: 42px;
          height: 42px;
          flex: 0 0 42px;
          display: grid;
          place-items: center;
          border-radius: 13px;
          color: var(--app-green);
          background: #e8f5ec;
        }

        .quick-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 11px;
        }

        .quick-card {
          min-width: 0;
          min-height: 174px;
          display: flex;
          flex-direction: column;
          align-items: stretch;
          padding: 14px;
          border: 1px solid #e2ebe4;
          border-radius: 17px;
          color: #17251c;
          background: #ffffff;
          text-align: left;
          cursor: pointer;
          box-shadow: 0 5px 17px rgba(30, 65, 43, 0.035);
          transition: transform 0.2s, border-color 0.2s, box-shadow 0.2s;
        }

        .quick-card:active {
          transform: translateY(2px);
          border-color: #9ed5b1;
        }

        .quick-card-primary {
          border-color: #cfe8d7;
          background: linear-gradient(145deg, #ffffff, #f0f8f2);
        }

        .quick-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .quick-icon {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          border-radius: 13px;
          color: #168653;
          background: #e8f5ec;
        }

        .quick-icon-blue {
          color: #2875b8;
          background: #eaf3fb;
        }

        .quick-icon-purple {
          color: #7956b5;
          background: #f1ecfa;
        }

        .quick-arrow {
          color: #8b9b90;
        }

        .quick-card h3 {
          margin: 17px 0 6px;
          font-size: 13px;
          font-weight: 800;
        }

        .quick-card p {
          min-height: 34px;
          margin: 0;
          color: #748278;
          font-size: 10px;
          line-height: 1.6;
        }

        .quick-card-link {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          margin-top: auto;
          padding-top: 13px;
          color: #168653;
          font-size: 10px;
          font-weight: 800;
        }

        .capabilities-section {
          margin-top: 29px;
          padding: 17px;
          border: 1px solid #e2ebe4;
          border-radius: 18px;
          background: #ffffff;
          box-shadow: 0 5px 18px rgba(30, 65, 43, 0.03);
        }

        .section-title-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 12px;
        }

        .section-title-row h2 {
          font-size: 17px;
        }

        .overview-symbol {
          width: 38px;
          height: 38px;
          flex-basis: 38px;
        }

        .capability-row {
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 13px 0;
          border-top: 1px solid #edf1ee;
        }

        .capability-icon {
          width: 39px;
          height: 39px;
          flex: 0 0 39px;
          display: grid;
          place-items: center;
          border-radius: 12px;
        }

        .capability-green {
          color: #168653;
          background: #eaf6ee;
        }

        .capability-orange {
          color: #bd7a2e;
          background: #fbf2e7;
        }

        .capability-blue {
          color: #2875b8;
          background: #eaf3fb;
        }

        .capability-copy {
          flex: 1;
          min-width: 0;
        }

        .capability-copy h3 {
          margin: 0 0 4px;
          font-size: 12px;
        }

        .capability-copy p {
          margin: 0;
          color: #758379;
          font-size: 10px;
          line-height: 1.5;
        }

        .capability-arrow {
          flex: 0 0 auto;
          color: #9aa89e;
        }

        .profile-reminder {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          margin-top: 17px;
          padding: 16px;
          border: 1px solid #dcebe0;
          border-radius: 16px;
          background: #eef7f0;
        }

        .reminder-icon {
          color: #168653;
        }

        .profile-reminder h3 {
          margin: 0 0 6px;
          font-size: 12px;
        }

        .profile-reminder p {
          margin: 0;
          color: #68796e;
          font-size: 10px;
          line-height: 1.6;
        }

        .profile-reminder button {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          margin-top: 10px;
          padding: 0;
          border: 0;
          color: #168653;
          background: transparent;
          font-size: 10px;
          font-weight: 800;
          cursor: pointer;
        }

        .prototype-notice {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          margin-top: 16px;
          padding: 13px;
          border: 1px solid #f0e1c8;
          border-radius: 13px;
          color: #ad7837;
          background: #fff9ef;
        }

        .prototype-notice svg {
          flex: 0 0 auto;
        }

        .prototype-notice p {
          margin: 0;
          font-size: 10px;
          line-height: 1.6;
        }

        .home-footer {
          display: flex;
          flex-direction: column;
          gap: 5px;
          margin-top: 27px;
          color: #819087;
          font-size: 9px;
          text-align: center;
        }

        .home-footer strong {
          color: #168653;
          font-size: 11px;
          letter-spacing: 1.5px;
        }

        .home-footer strong span {
          color: #7a9b84;
        }

        /* EMBEDDED SCREENS */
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

        /* PROFILE */
        .profile-screen {
          padding-bottom: 15px;
        }

        .page-heading {
          margin: 2px 2px 20px;
        }

        .profile-state-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 9px;
          padding: 35px 18px;
          text-align: center;
          border: 1px solid var(--app-border);
          border-radius: 18px;
          background: var(--app-panel);
          box-shadow: 0 8px 25px rgba(24, 55, 35, 0.045);
        }

        .profile-state-card p,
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
          to { transform: rotate(360deg); }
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

        .profile-section-heading h2 {
          margin: 0;
          font-size: 16px;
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
          color: #829187;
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
          color: #ffffff;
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

        /* BOTTOM NAVIGATION */
        .mobile-bottom-nav {
          position: fixed;
          z-index: 100;
          right: 0;
          bottom: 0;
          left: 0;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          padding: 9px 5px calc(9px + env(safe-area-inset-bottom));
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
          background: #edf7f0;
        }

        /* PROFILE MOBILE LAYOUT */
        :global(.mobile-app-shell .profile-screen) {
          width: 100% !important;
          min-width: 0 !important;
          font-size: 14px !important;
        }

        :global(.mobile-app-shell .profile-screen *) {
          box-sizing: border-box !important;
        }

        :global(.mobile-app-shell .profile-screen .page-heading h1) {
          font-size: 29px !important;
          line-height: 1.2 !important;
        }

        :global(.mobile-app-shell .profile-screen .page-heading p) {
          font-size: 13px !important;
          line-height: 1.6 !important;
        }

        :global(.mobile-app-shell .profile-screen .privacy-notice) {
          display: flex !important;
          width: 100% !important;
          align-items: flex-start !important;
          gap: 12px !important;
          padding: 15px !important;
          border-radius: 14px !important;
        }

        :global(.mobile-app-shell .profile-screen .privacy-notice strong) {
          font-size: 13px !important;
          line-height: 1.4 !important;
        }

        :global(.mobile-app-shell .profile-screen .privacy-notice p) {
          font-size: 12px !important;
          line-height: 1.6 !important;
        }

        :global(.mobile-app-shell .profile-screen .profile-form) {
          display: flex !important;
          flex-direction: column !important;
          align-items: stretch !important;
          width: 100% !important;
          gap: 17px !important;
          padding: 18px !important;
          border-radius: 17px !important;
        }

        :global(.mobile-app-shell .profile-screen .profile-form label) {
          display: flex !important;
          flex-direction: column !important;
          align-items: stretch !important;
          width: 100% !important;
          gap: 8px !important;
          font-size: 13px !important;
          line-height: 1.4 !important;
        }

        :global(.mobile-app-shell .profile-screen .profile-form input),
        :global(.mobile-app-shell .profile-screen .profile-form textarea),
        :global(.mobile-app-shell .profile-screen .profile-form select) {
          display: block !important;
          width: 100% !important;
          max-width: 100% !important;
          min-width: 0 !important;
          min-height: 47px !important;
          margin: 0 !important;
          padding: 12px 13px !important;
          border: 1px solid #dce7df !important;
          border-radius: 11px !important;
          background: #f8fbf9 !important;
          color: #17251c !important;
          font-family: Arial, Helvetica, sans-serif !important;
          font-size: 14px !important;
          line-height: 1.5 !important;
        }

        :global(.mobile-app-shell .profile-screen .profile-form textarea) {
          min-height: 95px !important;
          resize: vertical !important;
        }

        :global(.mobile-app-shell .profile-screen .save-profile-button) {
          display: flex !important;
          width: 100% !important;
          min-height: 50px !important;
          align-items: center !important;
          justify-content: center !important;
          border: 0 !important;
          border-radius: 12px !important;
          background: #168653 !important;
          color: #ffffff !important;
          font-size: 14px !important;
          font-weight: 700 !important;
        }

        :global(.mobile-app-shell .profile-screen .profile-section-heading h2) {
          font-size: 19px !important;
          line-height: 1.3 !important;
        }

        @media (max-width: 480px) {
          .hero-card {
            min-height: 355px;
            padding: 17px;
          }

          .hero-content {
            margin-top: 31px;
          }

          .quick-grid {
            gap: 9px;
          }

          .quick-card {
            min-height: 180px;
            padding: 12px;
          }

          :global(.mobile-app-shell .profile-screen .profile-form) {
            padding: 15px !important;
          }

          :global(.mobile-app-shell .profile-screen .profile-section-heading) {
            align-items: flex-start !important;
            flex-direction: column !important;
            gap: 9px !important;
          }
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

          .hero-card {
            min-height: 385px;
            padding: 27px;
          }

          .quick-card {
            min-height: 185px;
            padding: 17px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .quick-card,
          .hero-primary-button {
            transition: none;
          }
        }
        
        /* PREMIUM MINIMAL WHITE HOME REDESIGN */
        .mobile-home {
          color: #171717;
        }

        .mobile-home .hero-card {
          position: relative;
          overflow: hidden;
          min-height: 340px;
          padding: 22px;
          border: 1px solid #e8e8e8;
          border-radius: 22px;
          color: #171717;
          background: #ffffff;
          box-shadow: 0 12px 35px rgba(0, 0, 0, 0.045);
        }

        .mobile-home .hero-decoration {
          display: none;
        }

        .mobile-home .hero-brand {
          color: #171717;
        }

        .mobile-home .hero-brand-icon {
          color: #171717;
          background: #f3f3f3;
          border: 1px solid #e8e8e8;
        }

        .mobile-home .hero-demo {
          color: #555555;
          background: #f5f5f5;
          border: 1px solid #e9e9e9;
        }

        .mobile-home .hero-demo .status-dot {
          background: #777777;
        }

        .mobile-home .hero-eyebrow,
        .mobile-home .section-kicker {
          color: #777777;
        }

        .mobile-home .hero-content h1 {
          color: #151515;
          letter-spacing: -1.8px;
        }

        .mobile-home .hero-content h1 span {
          color: #777777;
        }

        .mobile-home .hero-content p {
          color: #686868;
        }

        .mobile-home .hero-primary-button {
          min-height: 49px;
          color: #ffffff;
          background: #171717;
          border: 1px solid #171717;
          border-radius: 12px;
          box-shadow: none;
        }

        .mobile-home .hero-primary-button:active {
          background: #333333;
        }

        .mobile-home .hero-bottom {
          color: #888888;
        }

        .mobile-home .hero-bottom-line {
          background: #d5d5d5;
        }

        .mobile-home .home-intro h2,
        .mobile-home .section-title-row h2 {
          color: #171717;
        }

        .mobile-home .home-intro p {
          color: #777777;
        }

        .mobile-home .intro-icon,
        .mobile-home .overview-symbol {
          color: #333333;
          background: #f3f3f3;
          border: 1px solid #e9e9e9;
        }

        .mobile-home .quick-card {
          border: 1px solid #e8e8e8;
          border-radius: 17px;
          color: #171717;
          background: #ffffff;
          box-shadow: 0 6px 22px rgba(0, 0, 0, 0.035);
        }

        .mobile-home .quick-card:active {
          border-color: #bdbdbd;
          transform: translateY(1px);
        }

        .mobile-home .quick-card-primary {
          border-color: #dcdcdc;
          background: #fafafa;
        }

        .mobile-home .quick-icon,
        .mobile-home .quick-icon-blue,
        .mobile-home .quick-icon-purple {
          color: #333333;
          background: #f0f0f0;
        }

        .mobile-home .quick-arrow {
          color: #888888;
        }

        .mobile-home .quick-card h3 {
          color: #171717;
        }

        .mobile-home .quick-card p {
          color: #777777;
        }

        .mobile-home .quick-card-link {
          color: #333333;
        }

        .mobile-home .capabilities-section {
          border: 1px solid #e8e8e8;
          border-radius: 18px;
          background: #ffffff;
          box-shadow: 0 6px 22px rgba(0, 0, 0, 0.025);
        }

        .mobile-home .capability-row {
          border-color: #eeeeee;
        }

        .mobile-home .capability-icon,
        .mobile-home .capability-green,
        .mobile-home .capability-orange,
        .mobile-home .capability-blue {
          color: #333333;
          background: #f1f1f1;
        }

        .mobile-home .capability-copy h3 {
          color: #222222;
        }

        .mobile-home .capability-copy p {
          color: #777777;
        }

        .mobile-home .capability-arrow {
          color: #999999;
        }

        .mobile-home .profile-reminder {
          border: 1px solid #e7e7e7;
          border-radius: 16px;
          background: #f8f8f8;
        }

        .mobile-home .reminder-icon {
          color: #333333;
        }

        .mobile-home .profile-reminder h3 {
          color: #222222;
        }

        .mobile-home .profile-reminder p {
          color: #707070;
        }

        .mobile-home .profile-reminder button {
          color: #222222;
        }

        .mobile-home .prototype-notice {
          border: 1px solid #e8e8e8;
          border-radius: 13px;
          color: #555555;
          background: #f7f7f7;
        }

        .mobile-home .prototype-notice p {
          color: #555555;
        }

        .mobile-home .home-footer strong,
        .mobile-home .home-footer strong span {
          color: #333333;
        }

        .mobile-home .home-footer {
          color: #888888;
        }

        @media (max-width: 480px) {
          .mobile-home .hero-card {
            min-height: 340px;
            padding: 18px;
          }
        }
        /* Premium illustrative map preview */
        .mobile-home .hero-map-preview {
          position: relative;
          width: 100%;
          height: 230px;
          margin: 26px 0;
          overflow: hidden;
          border: 1px solid #dedede;
          border-radius: 20px;
          background: #f1f2f2;
          isolation: isolate;
        }
        
        .mobile-home .map-preview-grid {
          position: absolute;
          inset: 0;
          opacity: 0.45;
          background-image:
            linear-gradient(#d3d5d5 1px, transparent 1px),
            linear-gradient(90deg, #d3d5d5 1px, transparent 1px);
          background-size: 32px 32px;
        }
        
        .mobile-home .map-road {
          position: absolute;
          height: 15px;
          width: 150%;
          left: -20%;
          background: #fff;
          border: 1px solid #dedede;
          border-left: 0;
          border-right: 0;
        }
        
        .mobile-home .map-road-one {
          top: 38%;
          transform: rotate(-15deg);
        }
        
        .mobile-home .map-road-two {
          top: 68%;
          transform: rotate(22deg);
        }
        
        .mobile-home .map-road-three {
          top: 12%;
          left: 35%;
          width: 100%;
          transform: rotate(72deg);
        }
        
        .mobile-home .map-preview-label {
          position: absolute;
          top: 15px;
          left: 15px;
          z-index: 2;
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 11px;
          border: 1px solid #e5e5e5;
          border-radius: 30px;
          background: #fff;
          color: #555;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.8px;
        }
        
        .mobile-home .map-preview-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #222;
        }
        
        .mobile-home .map-marker {
          position: absolute;
          z-index: 2;
          display: grid;
          width: 29px;
          height: 29px;
          place-items: center;
          border: 3px solid #fff;
          border-radius: 50%;
          background: #222;
          color: #fff;
          font-size: 16px;
          font-weight: 700;
          box-shadow: 0 3px 12px #0002;
        }
        
        .mobile-home .map-marker-one {
          top: 37%;
          left: 27%;
        }
        
        .mobile-home .map-marker-two {
          top: 57%;
          left: 66%;
        }
        
        .mobile-home .map-marker-three {
          top: 22%;
          left: 78%;
        }
        
        .mobile-home .map-preview-caption {
          position: absolute;
          z-index: 2;
          right: 14px;
          bottom: 14px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding: 12px 15px;
          border: 1px solid #e5e5e5;
          border-radius: 13px;
          background: #fff;
          color: #222;
          box-shadow: 0 4px 16px #0000000d;
        }
        
        .mobile-home .map-preview-caption strong {
          font-size: 13px;
        }
        
        .mobile-home .map-preview-caption span {
          color: #777;
          font-size: 11px;
        }
        
        @media (max-width: 600px) {
          .mobile-home .hero-map-preview {
            height: 190px;
            margin: 20px 0;
          }
        }
      `}</style>
    </main>
  );
}
