import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FileCheck, Plus, Check, X, FileText, Calendar, ArrowRight, HelpCircle } from "lucide-react";
import { api, getUser } from "../api";
import { InfoBanner } from "../components/HelpTooltip";

export default function Challans() {
  const [challans, setChallans] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const user = getUser();
  const canCreate = user?.role === "Admin" || user?.role === "Sales";

  async function load() {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (statusFilter) params.status = statusFilter;
      const res = await api.listChallans(params);
      setChallans(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [statusFilter]);

  async function confirm(id: number) {
    setError("");
    try {
      await api.confirmChallan(id);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function cancel(id: number) {
    setError("");
    try {
      await api.cancelChallan(id);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Sales Delivery Challans</h2>
          <div className="page-subtitle">Track goods dispatches, draft vouchers, and confirmed shipments</div>
        </div>
        {canCreate && (
          <Link to="/challans/new" className="btn">
            <Plus size={16} /> Create Delivery Challan
          </Link>
        )}
      </div>

      <InfoBanner
        title="What is a Sales Delivery Challan?"
        description="A delivery challan is an official document accompanying goods in transit. Saving as Draft allows review; Confirming a challan immediately deducts item quantities from warehouse inventory."
        badge="Beginner Tip"
        icon={<FileText size={20} />}
      />

      {error && <div className="error-box">{error}</div>}

      <div className="card">
        <div className="search-filter-bar">
          <div className="filter-tabs">
            {[
              { label: "All Statuses", val: "" },
              { label: "Draft Vouchers", val: "Draft" },
              { label: "Confirmed Deliveries", val: "Confirmed" },
              { label: "Cancelled", val: "Cancelled" },
            ].map((tab) => (
              <button
                key={tab.val}
                className={`filter-tab ${statusFilter === tab.val ? "active" : ""}`}
                onClick={() => setStatusFilter(tab.val)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Challan #</th>
                <th>Customer</th>
                <th>Total Quantity</th>
                <th>Status</th>
                <th>Issue Date</th>
                {canCreate && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {challans.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong style={{ fontFamily: "monospace", fontSize: 13, color: "#4f46e5" }}>
                      {c.challan_number}
                    </strong>
                  </td>
                  <td>
                    <strong style={{ color: "#0f172a" }}>{c.customer_name}</strong>
                  </td>
                  <td>
                    <span style={{ fontWeight: 700 }}>{c.total_quantity} items</span>
                  </td>
                  <td>
                    <span className={`badge ${c.status}`}>{c.status}</span>
                  </td>
                  <td>
                    <span style={{ fontSize: 13, color: "#64748b" }}>
                      <Calendar size={13} style={{ verticalAlign: "middle", marginRight: 4 }} />
                      {new Date(c.created_at).toLocaleDateString()}
                    </span>
                  </td>
                  {canCreate && (
                    <td>
                      {c.status === "Draft" ? (
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            className="btn sm success"
                            onClick={() => confirm(c.id)}
                            title="Confirm challan and deduct inventory stock"
                          >
                            <Check size={13} /> Confirm
                          </button>
                          <button
                            className="btn sm danger"
                            onClick={() => cancel(c.id)}
                            title="Cancel challan voucher"
                          >
                            <X size={13} /> Cancel
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: "#94a3b8" }}>No actions</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}

              {challans.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      <div className="empty-state-icon">
                        <FileCheck size={24} />
                      </div>
                      <h4>No delivery challans found</h4>
                      <p>
                        {statusFilter
                          ? `No challans with status "${statusFilter}"`
                          : "Create your first sales delivery challan voucher."}
                      </p>
                      {canCreate && (
                        <Link to="/challans/new" className="btn sm">
                          <Plus size={14} /> Create Delivery Challan
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
