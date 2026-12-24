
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
          <span className="quick-card-link">
            Explore services <ChevronRight size={14} />
          </span>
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
          <span className="quick-card-link">
            Open dashboard <ChevronRight size={14} />
          </span>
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
          <span className="quick-card-link">
            View profile <ChevronRight size={14} />
          </span>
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
            <NearestFinder
              showRoutePlanner={false}
              mobileMapStyle={true}
            />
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
    </main>
  );
}
