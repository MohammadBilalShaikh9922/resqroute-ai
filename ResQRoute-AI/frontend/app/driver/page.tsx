
"use client";

import Link from "next/link";
import DriverDashboard from "../../components/DriverDashboard";
import { Settings } from "lucide-react";

export default function DriverDashboardPage() {
  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          padding: "12px 32px",
          background: "#f5f7fb",
        }}
      >
        <Link
          href="/admin/drivers"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "10px 15px",
            borderRadius: "9px",
            background: "#172033",
            color: "#ffffff",
            textDecoration: "none",
            fontSize: "13px",
            fontWeight: 700,
          }}
        >
          <Settings size={16} />
          Driver Management
        </Link>
      </div>

      <DriverDashboard />
    </>
  );
}
