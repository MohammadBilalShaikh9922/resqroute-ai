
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

  const scrollToSection = (heading: string) => {
    closeMenu();

    window.setTimeout(() => {
      const sections = Array.from(
        document.querySelectorAll("main section")
      );

      const target = sections.find((section) =>
        section.textContent?.includes(heading)
      );

      target?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 150);
  };

  const handleLogout = async () => {
    if (logoutLoading) return;

    setLogoutLoading(true);

    try {
      await logoutDriver();
    } catch {
      // The page will still reload and check the session.
    } finally {
      window.location.reload();
    }
  };

  return (
    <>
      {/* Existing desktop management link */}
      <div className="driver-desktop-topbar">
        <Link href="/admin/drivers" className="driver-management-link">
          <Settings size={16} />
          Driver Management
        </Link>
      </div>

      {/* Mobile menu bar */}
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

      {/* Mobile sidebar overlay */}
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
          <button
            type="button"
            onClick={() => {
              closeMenu();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => scrollToSection("Active Assignments")}
          >
            <ClipboardList size={19} />
            <span>Active Assignments</span>
          </button>

          <button
            type="button"
            onClick={() => scrollToSection("Pending Emergency Requests")}
          >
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
        .driver-desktop-topbar {
          display: flex;
          justify-content: flex-end;
          padding: 12px 32px;
          background: #f5f7fb;
        }

        .driver-management-link {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 15px;
          border-radius: 9px;
          background: #172033;
          color: #ffffff;
          text-decoration: none;
          font-size: 13px;
          font-weight: 700;
        }

        .driver-mobile-topbar {
          display: none;
        }

        .driver-sidebar-overlay {
          display: none;
        }

        .driver-mobile-sidebar {
          display: none;
        }

        @media (max-width: 768px) {
          .driver-desktop-topbar {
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
            color: #2563eb;
          }

          .driver-mobile-label {
            color: #2563eb;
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
            background: #eff6ff;
            color: #2563eb;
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
            background: #eff6ff;
            color: #1d4ed8;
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
            from {
              opacity: 0;
            }
            to {
              opacity: 1;
            }
          }
        }
      `}</style>
    </>
  );
}
