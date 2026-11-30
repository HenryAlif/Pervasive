import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useData } from "../context/DataContext.jsx";
import "./AppLayout.css";

const asset = (name) => `/assets/${name}`;

const navigation = [
  { label: "Dashboard", icon: "6d895.svg", path: "/dashboard", match: ["/dashboard"] },
  { label: "Equipment", icon: "32ed4.svg", path: "/equipment", match: ["/equipment"] },
  { label: "Alarms", icon: "314a5.svg", path: "/alarms", match: ["/alarms"] },
  { label: "Trends", icon: "32ed4.svg", path: "/trends", match: ["/trends"] },
  { label: "Functional Test", icon: "bccf7.svg", path: "/functional-test", match: ["/functional-test"], permission: "functional_test" },
  { label: "Device Link", icon: "bccf7.svg", path: "/device-link", match: ["/device-link"], permission: "device_link" },
  { label: "Settings", icon: "5d4e2.svg", path: "/settings", match: ["/settings"] },
];

export default function AppLayout({ children, onCreateWorkOrder }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, can } = useAuth();
  const { settings } = useData();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const goTo = (path) => {
    setMenuOpen(false);
    if (path) navigate(path);
  };

  function handleLogout() {
    setMenuOpen(false);
    logout();
    navigate("/login");
  }

  return (
    <div className="app-shell">
      <button
        className="mobile-menu"
        type="button"
        aria-label="Open navigation"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span />
        <span />
        <span />
      </button>

      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">{settings.companyName}</div>
        <div className="profile">
          <span className="profile-photo">
            <img src={asset("8e305.png")} alt={user?.name ?? "User"} />
          </span>
          <span>
            <strong>{user?.name ?? "Guest"}</strong>
            <small>{user ? `${user.role} - ${user.zone}` : "Not signed in"}</small>
          </span>
        </div>

        <nav aria-label="Main navigation">
          {navigation.filter((item) => !item.permission || can(item.permission)).map((item) => (
            <button
              className={item.match.some((prefix) => location.pathname.startsWith(prefix)) ? "active" : ""}
              key={item.label}
              onClick={() => goTo(item.path)}
              type="button"
            >
              <img src={asset(item.icon)} alt="" />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {onCreateWorkOrder && (
          <button className="work-order-button" type="button" onClick={onCreateWorkOrder}>
            <img src={asset("bccf7.svg")} alt="" />
            Create Work Order
          </button>
        )}

        <button className="logout-button" type="button" onClick={handleLogout}>
          <span aria-hidden="true">⎋</span>
          Log Out
        </button>
      </aside>

      <div
        className={`sidebar-backdrop ${menuOpen ? "is-visible" : ""}`}
        role="presentation"
        onClick={() => setMenuOpen(false)}
      />

      <main className="app-main">
        <div className="app-main-inner">{children}</div>
      </main>
    </div>
  );
}
