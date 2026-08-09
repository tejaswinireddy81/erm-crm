import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, Users, Package, FileCheck, LogOut, Layers, ShieldCheck } from "lucide-react";
import { clearSession, getUser } from "../api";

export default function Navbar() {
  const navigate = useNavigate();
  const user = getUser();

  function logout() {
    clearSession();
    navigate("/login");
  }

  const userInitials = user?.name
    ? user.name
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "U";

  return (
    <aside className="sidebar">
      <div>
        <div className="sidebar-header">
          <div className="sidebar-logo-icon">
            <Layers size={22} />
          </div>
          <div>
            <h1 className="sidebar-brand">Mini ERP</h1>
            <div className="sidebar-subbrand">CRM & Inventory</div>
          </div>
        </div>

        <nav>
          <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </NavLink>

          <NavLink to="/customers" className={({ isActive }) => (isActive ? "active" : "")}>
            <Users size={18} />
            <span>Customers</span>
          </NavLink>

          <NavLink to="/products" className={({ isActive }) => (isActive ? "active" : "")}>
            <Package size={18} />
            <span>Products & Stock</span>
          </NavLink>

          <NavLink to="/challans" className={({ isActive }) => (isActive ? "active" : "")}>
            <FileCheck size={18} />
            <span>Sales Challans</span>
          </NavLink>
        </nav>
      </div>

      {user && (
        <div className="user-card">
          <div className="user-avatar">{userInitials}</div>
          <div className="user-info">
            <div className="user-name" title={user.name}>{user.name}</div>
            <div className="user-role-badge">
              <ShieldCheck size={10} style={{ marginRight: 3, verticalAlign: "middle" }} />
              {user.role}
            </div>
          </div>
          <button className="logout-btn" onClick={logout} title="Sign out">
            <LogOut size={16} />
          </button>
        </div>
      )}
    </aside>
  );
}
