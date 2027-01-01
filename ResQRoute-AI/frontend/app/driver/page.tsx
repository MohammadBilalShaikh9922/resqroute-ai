
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { logoutDriver } from "../../lib/api";
import DriverDashboard from "../../components/DriverDashboard";
import {
  Menu,
  X,
  LayoutDashboard,
  ClipboardList,
  FileText,
  Settings,
  LogOut,
  Truck,
} from "lucide-react";

export default function DriverDashboardPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  const scrollToSection = (section: string) => {
    closeMenu();

    window.setTimeout(() => {
      let target: Element | null = null;

      if (section === "dashboard") {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      if (section === "ambulance") {
        target = document.querySelector(".driver-ambulance-selector");
      }

      if (section === "journey") {
        target = Array.from(
          document.querySelectorAll(".driver-section")
        ).find(
          (element) =>
            !element.classList.contains("driver-ambulance-selector") &&
            !element.classList.contains("driver-pending-section")
        ) || null;
      }

      if (section === "requests") {
        target = document.querySelector(".driver-pending-section");
      }

      target?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 120);
  };

  const handleLogout = async () => {
    if (logoutLoading) return;

    setLogoutLoading(true);

    try {
      await logoutDriver();
    } catch {
      // The page will reload and check the driver session.
    } finally {
      window.location.reload();
    }
  };

  return (
    <>
      {/* Desktop navigation */}
      <header className="driver-desktop-navigation">
        <div className="driver-desktop-navigation-inner">
          <button
            type="button"
            className="driver-desktop-brand"
            onClick={() => scrollToSection("dashboard")}
          >
            <span className="driver-desktop-brand-icon">
              <Truck size={21} />
            </span>
            <span className="driver-desktop-brand-text">
              <strong>ResQRoute AI</strong>
              <small>DRIVER PORTAL</small>
            </span>
          </button>

          <nav className="driver-desktop-nav-links" aria-label="Driver navigation">
            <button
              type="button"
              className="driver-desktop-nav-item"
              onClick={() => scrollToSection("dashboard")}
            >
              <LayoutDashboard size={17} />
              Dashboard
            </button>

            <button
              type="button"
              className="driver-desktop-nav-item"
              onClick={() => scrollToSection("ambulance")}
            >
              <Truck size={17} />
              My Ambulance
            </button>

            <button
              type="button"
              className="driver-desktop-nav-item"
              onClick={() => scrollToSection("journey")}
            >
              <ClipboardList size={17} />
              Active Journey
            </button>

            <button
              type="button"
              className="driver-desktop-nav-item"
              onClick={() => scrollToSection("requests")}
            >
              <FileText size={17} />
              Pending Requests
            </button>
          </nav>

          <Link
            href="/admin/drivers"
            className="driver-desktop-management-link"
          >
            <Settings size={17} />
            Driver Management
          </Link>
        </div>
      </header>

      {/* Mobile top navigation */}
      <div className="driver-mobile-topbar">
        <button
          type="button"
          className="driver-menu-button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open driver menu"
          aria-expanded={menuOpen}
        >
          <Menu size={23} />
        </button>

        <div className="driver-mobile-brand">
          <Truck size={19} />
          <strong>ResQRoute AI</strong>
        </div>

        <span className="driver-mobile-label">DRIVER</span>
      </div>

      {/* Mobile overlay */}
      {menuOpen && (
        <div
          className="driver-sidebar-overlay"
          onClick={closeMenu}
          aria-hidden="true"
        />
      )}

      {/* Mobile slide-out sidebar */}
      <aside
        className={`driver-mobile-sidebar ${
          menuOpen ? "driver-sidebar-open" : ""
        }`}
        aria-label="Driver navigation"
        aria-hidden={!menuOpen}
      >
        <div className="driver-sidebar-header">
          <div className="driver-sidebar-brand">
            <div className="driver-sidebar-logo">
              <Truck size={22} />
            </div>

            <div>
              <strong>ResQRoute AI</strong>
              <span>Driver Module</span>
            </div>
          </div>

          <button
            type="button"
            className="driver-sidebar-close"
            onClick={closeMenu}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>
        </div>

        <div className="driver-sidebar-caption">
          DRIVER NAVIGATION
        </div>

        <nav className="driver-sidebar-nav">
          <button type="button" onClick={() => scrollToSection("dashboard")}>
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </button>

          <button type="button" onClick={() => scrollToSection("ambulance")}>
            <Truck size={19} />
            <span>My Ambulance</span>
          </button>

          <button type="button" onClick={() => scrollToSection("journey")}>
            <ClipboardList size={19} />
            <span>Active Journey</span>
          </button>

          <button type="button" onClick={() => scrollToSection("requests")}>
            <FileText size={19} />
            <span>Pending Requests</span>
          </button>

          <Link href="/admin/drivers" onClick={closeMenu}>
            <Settings size={19} />
            <span>Driver Management</span>
          </Link>
        </nav>

        <div className="driver-sidebar-bottom">
          <div className="driver-sidebar-divider" />

          <button
            type="button"
            className="driver-sidebar-logout"
            onClick={() => void handleLogout()}
            disabled={logoutLoading}
          >
            <LogOut size={19} />
            <span>
              {logoutLoading ? "Logging out..." : "Logout"}
            </span>
          </button>

          <p>Demonstration environment only</p>
        </div>
      </aside>

      <DriverDashboard />

      <style jsx global>{`
        /* Desktop navigation frame */
        .driver-desktop-navigation {
          position: relative;
          z-index: 900;
          width: 100%;
          padding: 12px 28px;
          background: #080d0a;
          border-bottom: 1px solid #23342a;
        }

        .driver-desktop-navigation-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 22px;
          width: 100%;
          max-width: 1180px;
          min-height: 54px;
          margin: 0 auto;
        }

        .driver-desktop-brand {
          display: flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 10px;
          padding: 0;
          border: 0;
          background: transparent;
          color: #f1f8f2;
          text-align: left;
          cursor: pointer;
        }

        .driver-desktop-brand-icon {
          display: grid;
          place-items: center;
          width: 42px;
          height: 42px;
          border: 1px solid #315b3d;
          border-radius: 11px;
          background: #12251a;
          color: #65df8a;
        }

        .driver-desktop-brand-text {
          display: grid;
          gap: 3px;
        }

        .driver-desktop-brand-text strong {
          color: #f1f8f2;
          font-size: 14px;
          font-weight: 800;
          white-space: nowrap;
        }

        .driver-desktop-brand-text small {
          color: #79a88a;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.2px;
        }

        .driver-desktop-nav-links {
          display: flex;
          align-items: center;
          justify-content: center;
          flex: 1 1 auto;
          gap: 5px;
          min-width: 0;
        }

        .driver-desktop-nav-item {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          min-height: 40px;
          padding: 9px 11px;
          border: 1px solid transparent;
          border-radius: 9px;
          background: transparent;
          color: #a9b9ad;
          font-family: inherit;
          font-size: 12px;
          font-weight: 650;
          white-space: nowrap;
          cursor: pointer;
          transition: background 0.18s ease, color 0.18s ease,
            border-color 0.18s ease;
        }

        .driver-desktop-nav-item svg {
          flex: 0 0 auto;
          color: #79c990;
        }

        .driver-desktop-nav-item:hover {
          border-color: #294633;
          background: #122019;
          color: #e7f5e9;
        }

        .driver-desktop-management-link {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 40px;
          padding: 9px 13px;
          border: 1px solid #315b3d;
          border-radius: 9px;
          background: #14271a;
          color: #a8edb8;
          text-decoration: none;
          font-size: 12px;
          font-weight: 750;
          white-space: nowrap;
          transition: background 0.18s ease;
        }

        .driver-desktop-management-link:hover {
          background: #1b3824;
        }

        /* Mobile navigation */
        .driver-mobile-topbar {
          display: none;
        }

        .driver-sidebar-overlay {
          display: none;
        }

        .driver-mobile-sidebar {
          display: none;
        }

        .driver-sidebar-overlay,
        .driver-mobile-sidebar {
          font-family: inherit;
        }

        @media (max-width: 1050px) and (min-width: 769px) {
          .driver-desktop-navigation {
            padding-right: 18px;
            padding-left: 18px;
          }

          .driver-desktop-navigation-inner {
            gap: 12px;
          }

          .driver-desktop-nav-links {
            gap: 2px;
          }

          .driver-desktop-nav-item {
            gap: 5px;
            padding-right: 7px;
            padding-left: 7px;
            font-size: 11px;
          }

          .driver-desktop-management-link {
            padding-right: 9px;
            padding-left: 9px;
            font-size: 11px;
          }
        }

        @media (max-width: 768px) {
          .driver-desktop-navigation {
            display: none;
          }

          .driver-mobile-topbar {
            display: flex;
            position: sticky;
            top: 0;
            z-index: 1000;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            min-height: 58px;
            padding: 8px 14px;
            background: #ffffff;
            border-bottom: 1px solid #e2e8f0;
            box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
          }

          .driver-menu-button {
            display: grid;
            place-items: center;
            width: 42px;
            height: 42px;
            flex-shrink: 0;
            border: 1px solid #e2e8f0;
            border-radius: 9px;
            background: #ffffff;
            color: #172033;
            cursor: pointer;
          }

          .driver-mobile-brand {
            display: flex;
            align-items: center;
            gap: 8px;
            color: #172033;
            font-size: 14px;
          }

          .driver-mobile-brand svg {
            color: #168653;
          }

          .driver-mobile-label {
            color: #168653;
            font-size: 10px;
            font-weight: 800;
            letter-spacing: 0.8px;
          }

          .driver-sidebar-overlay {
            display: block;
            position: fixed;
            inset: 0;
            z-index: 1100;
            background: rgba(15, 23, 42, 0.52);
            animation: driverOverlayIn 0.2s ease;
          }

          .driver-mobile-sidebar {
            display: flex;
            position: fixed;
            top: 0;
            bottom: 0;
            left: 0;
            z-index: 1101;
            width: min(290px, 84vw);
            flex-direction: column;
            padding: 20px 16px;
            background: #ffffff;
            box-shadow: 12px 0 35px rgba(15, 23, 42, 0.16);
            transform: translateX(-105%);
            transition: transform 0.25s ease;
            visibility: hidden;
          }

          .driver-mobile-sidebar.driver-sidebar-open {
            transform: translateX(0);
            visibility: visible;
          }

          .driver-sidebar-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding-bottom: 22px;
            border-bottom: 1px solid #e2e8f0;
          }

          .driver-sidebar-brand {
            display: flex;
            align-items: center;
            gap: 11px;
            min-width: 0;
          }

          .driver-sidebar-logo {
            display: grid;
            place-items: center;
            width: 43px;
            height: 43px;
            flex-shrink: 0;
            border-radius: 11px;
            background: #eaf7ef;
            color: #168653;
          }

          .driver-sidebar-brand strong,
          .driver-sidebar-brand span {
            display: block;
          }

          .driver-sidebar-brand strong {
            color: #172033;
            font-size: 14px;
          }

          .driver-sidebar-brand span {
            margin-top: 4px;
            color: #64748b;
            font-size: 11px;
          }

          .driver-sidebar-close {
            display: grid;
            place-items: center;
            width: 36px;
            height: 36px;
            flex-shrink: 0;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            background: #ffffff;
            color: #475569;
            cursor: pointer;
          }

          .driver-sidebar-caption {
            margin: 25px 0 12px;
            color: #94a3b8;
            font-size: 10px;
            font-weight: 800;
            letter-spacing: 1px;
          }

          .driver-sidebar-nav {
            display: grid;
            gap: 7px;
          }

          .driver-sidebar-nav button,
          .driver-sidebar-nav a {
            display: flex;
            align-items: center;
            gap: 13px;
            width: 100%;
            min-height: 47px;
            padding: 11px 12px;
            border: none;
            border-radius: 9px;
            background: transparent;
            color: #334155;
            text-align: left;
            text-decoration: none;
            font-family: inherit;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
          }

          .driver-sidebar-nav button:active,
          .driver-sidebar-nav a:active {
            background: #eaf7ef;
            color: #168653;
          }

          .driver-sidebar-nav svg {
            flex-shrink: 0;
            color: #64748b;
          }

          .driver-sidebar-bottom {
            margin-top: auto;
          }

          .driver-sidebar-divider {
            height: 1px;
            margin-bottom: 14px;
            background: #e2e8f0;
          }

          .driver-sidebar-logout {
            display: flex;
            align-items: center;
            gap: 12px;
            width: 100%;
            min-height: 46px;
            padding: 11px 12px;
            border: 1px solid #fecaca;
            border-radius: 9px;
            background: #fff1f2;
            color: #b91c1c;
            font-size: 13px;
            font-weight: 700;
            cursor: pointer;
          }

          .driver-sidebar-logout:disabled {
            opacity: 0.6;
            cursor: wait;
          }

          .driver-sidebar-bottom p {
            margin: 14px 0 0;
            color: #94a3b8;
            font-size: 10px;
            text-align: center;
          }

          @keyframes driverOverlayIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .driver-desktop-nav-item,
          .driver-desktop-management-link {
            transition: none;
          }
        }
      `}</style>
    </>
  );
}
