
import Link from "next/link";

type AdminModuleNavigationProps = {
  active: "drivers" | "requests";
};

export default function AdminModuleNavigation({
  active,
}: AdminModuleNavigationProps) {
  const linkStyle = (selected: boolean): React.CSSProperties => ({
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "11px 16px",
    borderRadius: "9px",
    border: selected ? "1px solid #2563eb" : "1px solid #e2e8f0",
    background: selected ? "#eff6ff" : "#ffffff",
    color: selected ? "#1d4ed8" : "#475569",
    fontSize: "13px",
    fontWeight: 700,
    textDecoration: "none",
  });

  return (
    <nav
      aria-label="Administrator modules"
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "10px",
        marginBottom: "22px",
      }}
    >
      <Link href="/admin/drivers" style={linkStyle(active === "drivers")}>
        Driver Management
      </Link>

      <Link
        href="/admin/requests"
        style={linkStyle(active === "requests")}
      >
        Emergency Requests
      </Link>
    </nav>
  );
}
