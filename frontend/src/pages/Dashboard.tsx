import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Users, Package, AlertTriangle, FileText, Plus, ArrowRight, TrendingUp, Sparkles, ShieldCheck } from "lucide-react";
import { api, getUser } from "../api";
import { InfoBanner } from "../components/HelpTooltip";

export default function Dashboard() {
  const [stats, setStats] = useState({ customers: 0, products: 0, lowStock: 0, draftChallans: 0 });
  const [lowStockProducts, setLowStockProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const user = getUser();
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      try {
        const [customers, products, lowStock, drafts] = await Promise.all([
          api.listCustomers({ pageSize: "1" }),
          api.listProducts({ pageSize: "1" }),
          api.listProducts({ lowStock: "true", pageSize: "5" }),
          api.listChallans({ status: "Draft", pageSize: "1" }),
        ]);
        setStats({
          customers: customers.pagination.total,
          products: products.pagination.total,
          lowStock: lowStock.pagination.total,
          draftChallans: drafts.pagination.total,
        });
        setLowStockProducts(lowStock.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Dashboard Overview</h2>
          <div className="page-subtitle">
            Welcome back, <strong>{user?.name || "User"}</strong>! You are logged in as{" "}
            <span className="badge Info" style={{ fontSize: 11 }}>
              <ShieldCheck size={12} /> {user?.role}
            </span>
          </div>
        </div>
        <div className="header-actions">
          <Link to="/challans/new" className="btn">
            <Plus size={16} /> New Sales Challan
          </Link>
        </div>
      </div>

      <InfoBanner
        title="Welcome to Mini ERP + CRM 👋"
        description="Manage your customer relationships, track product inventory with low-stock alerts, and create sales delivery challans seamlessly."
        badge="Quick Start Guide"
        icon={<Sparkles size={20} />}
      />

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-label">Total Customers</span>
            <div className="stat-icon indigo">
              <Users size={20} />
            </div>
          </div>
          <div className="stat-value">{stats.customers}</div>
          <div className="stat-footer">
            <span style={{ color: "#64748b" }}>CRM Database</span>
            <Link to="/customers">
              View all <ArrowRight size={14} style={{ verticalAlign: "middle" }} />
            </Link>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-label">Active Products</span>
            <div className="stat-icon sky">
              <Package size={20} />
            </div>
          </div>
          <div className="stat-value">{stats.products}</div>
          <div className="stat-footer">
            <span style={{ color: "#64748b" }}>Inventory Catalog</span>
            <Link to="/products">
              View catalog <ArrowRight size={14} style={{ verticalAlign: "middle" }} />
            </Link>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-label">Low Stock Alerts</span>
            <div className={`stat-icon ${stats.lowStock > 0 ? "amber" : "emerald"}`}>
              <AlertTriangle size={20} />
            </div>
          </div>
          <div className="stat-value" style={{ color: stats.lowStock > 0 ? "#b45309" : "#0f172a" }}>
            {stats.lowStock}
          </div>
          <div className="stat-footer">
            <span style={{ color: stats.lowStock > 0 ? "#b45309" : "#64748b" }}>
              {stats.lowStock > 0 ? "Needs reordering" : "Stock healthy"}
            </span>
            <Link to="/products">
              Check stock <ArrowRight size={14} style={{ verticalAlign: "middle" }} />
            </Link>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-label">Draft Challans</span>
            <div className="stat-icon emerald">
              <FileText size={20} />
            </div>
          </div>
          <div className="stat-value">{stats.draftChallans}</div>
          <div className="stat-footer">
            <span style={{ color: "#64748b" }}>Pending confirmation</span>
            <Link to="/challans">
              View challans <ArrowRight size={14} style={{ verticalAlign: "middle" }} />
            </Link>
          </div>
        </div>
      </div>

      <div style={{ marginBottom: 28 }}>
        <h3 className="card-title">Quick Actions</h3>
        <div className="quick-actions-grid">
          <div className="quick-action-card" onClick={() => navigate("/challans/new")}>
            <div className="quick-action-icon">
              <FileText size={20} />
            </div>
            <div className="quick-action-text">
              <h4>Create Sales Challan</h4>
              <p>Issue a new delivery challan to a customer</p>
            </div>
          </div>

          <div className="quick-action-card" onClick={() => navigate("/customers")}>
            <div className="quick-action-icon" style={{ background: "#dcfce7", color: "#15803d" }}>
              <Users size={20} />
            </div>
            <div className="quick-action-text">
              <h4>Register New Customer</h4>
              <p>Add new retail or wholesale client</p>
            </div>
          </div>

          <div className="quick-action-card" onClick={() => navigate("/products")}>
            <div className="quick-action-icon" style={{ background: "#fef3c7", color: "#b45309" }}>
              <TrendingUp size={20} />
            </div>
            <div className="quick-action-text">
              <h4>Log Stock Movement</h4>
              <p>Record stock IN receipt or stock OUT issue</p>
            </div>
          </div>
        </div>
      </div>

      {lowStockProducts.length > 0 && (
        <div className="card">
          <div className="card-title">
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <AlertTriangle size={18} color="#b45309" />
              Low Stock Warnings ({lowStockProducts.length})
            </span>
            <Link to="/products" className="btn sm secondary">
              Manage All Products
            </Link>
          </div>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Product Name</th>
                  <th>SKU Code</th>
                  <th>Current Stock</th>
                  <th>Min Alert Threshold</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {lowStockProducts.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.name}</strong>
                    </td>
                    <td><code>{p.sku}</code></td>
                    <td>
                      <span className="badge Danger">{p.current_stock} units</span>
                    </td>
                    <td>{p.min_stock_alert} units</td>
                    <td>
                      <Link to="/products" className="btn sm secondary">
                        Adjust Stock
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
