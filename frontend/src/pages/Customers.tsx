import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Plus, UserPlus, Phone, Mail, Building, Calendar, X, Users, ArrowRight } from "lucide-react";
import { api, getUser } from "../api";
import { HelpTooltip } from "../components/HelpTooltip";

const emptyForm = {
  name: "",
  mobile: "",
  email: "",
  business_name: "",
  gst_number: "",
  customer_type: "Retail",
  address: "",
  status: "Lead",
  follow_up_date: "",
  notes: "",
};

export default function Customers() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const user = getUser();
  const canEdit = user?.role === "Admin" || user?.role === "Sales";

  async function load() {
    setLoading(true);
    try {
      const res = await api.listCustomers({ search });
      setCustomers(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [search]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api.createCustomer(form);
      setForm(emptyForm);
      setShowForm(false);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  const filteredCustomers = customers.filter((c) => {
    if (statusFilter === "ALL") return true;
    return c.status.toUpperCase() === statusFilter;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Customer Relationship Management</h2>
          <div className="page-subtitle">Track leads, business accounts, contacts & follow-ups</div>
        </div>
        {canEdit && (
          <button className="btn" onClick={() => setShowForm(true)}>
            <UserPlus size={16} /> Add Customer
          </button>
        )}
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create New Customer Record</h3>
              <button className="info-banner-close" onClick={() => setShowForm(false)}>
                <X size={20} />
              </button>
            </div>

            {error && <div className="error-box">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <div>
                  <label>Full Name *</label>
                  <input
                    required
                    placeholder="e.g. John Doe"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div>
                  <label>Mobile Number *</label>
                  <input
                    required
                    placeholder="e.g. +91 9876543210"
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  />
                </div>
                <div>
                  <label>Email Address</label>
                  <input
                    type="email"
                    placeholder="john@example.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div>
                  <label>Business Name</label>
                  <input
                    placeholder="e.g. Acme Corp"
                    value={form.business_name}
                    onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                  />
                </div>
                <div>
                  <label>
                    GST Number (Optional)
                    <HelpTooltip text="15-digit Goods & Services Tax Identification Number for B2B billing." title="GSTIN" />
                  </label>
                  <input
                    placeholder="22AAAAA0000A1Z5"
                    value={form.gst_number}
                    onChange={(e) => setForm({ ...form, gst_number: e.target.value })}
                  />
                </div>
                <div>
                  <label>Customer Type</label>
                  <select
                    value={form.customer_type}
                    onChange={(e) => setForm({ ...form, customer_type: e.target.value })}
                  >
                    <option>Retail</option>
                    <option>Wholesale</option>
                    <option>Distributor</option>
                  </select>
                </div>
                <div>
                  <label>Initial Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="Lead">Lead (Prospective)</option>
                    <option value="Active">Active (Buying)</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label>
                    Follow-Up Date
                    <HelpTooltip text="Schedule a date to contact or follow up with this client." title="Follow-up Reminder" />
                  </label>
                  <input
                    type="date"
                    value={form.follow_up_date}
                    onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })}
                  />
                </div>
              </div>
              <label>Full Address</label>
              <input
                placeholder="Street address, city, state, pincode"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
              <label>Initial Notes</label>
              <textarea
                rows={2}
                placeholder="Product preferences, initial interaction summary..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 16 }}>
                <button type="button" className="btn secondary" onClick={() => setShowForm(false)}>
                  Cancel
                </button>
                <button className="btn" type="submit">
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="card">
        <div className="search-filter-bar">
          <div className="search-input-wrapper">
            <Search size={18} />
            <input
              placeholder="Search customers by name, mobile, email or business..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="filter-tabs">
            {["ALL", "LEAD", "ACTIVE", "INACTIVE"].map((st) => (
              <button
                key={st}
                className={`filter-tab ${statusFilter === st ? "active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === "ALL" ? "All Customers" : st.charAt(0) + st.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Customer Name</th>
                <th>Contact</th>
                <th>Type</th>
                <th>Status</th>
                <th>Next Follow-Up</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomers.map((c) => {
                const initials = c.name
                  .split(" ")
                  .map((n: string) => n[0])
                  .join("")
                  .toUpperCase()
                  .slice(0, 2);

                return (
                  <tr key={c.id}>
                    <td>
                      <div className="customer-cell">
                        <div className="avatar-circle">{initials}</div>
                        <div>
                          <Link to={`/customers/${c.id}`} style={{ fontWeight: 700, color: "#0f172a" }}>
                            {c.name}
                          </Link>
                          {c.business_name && (
                            <div style={{ fontSize: 12, color: "#64748b" }}>
                              <Building size={11} style={{ verticalAlign: "middle", marginRight: 4 }} />
                              {c.business_name}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>
                        <Phone size={12} style={{ verticalAlign: "middle", marginRight: 4, color: "#64748b" }} />
                        {c.mobile}
                      </div>
                      {c.email && (
                        <div style={{ fontSize: 12, color: "#64748b" }}>
                          <Mail size={11} style={{ verticalAlign: "middle", marginRight: 4 }} />
                          {c.email}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="badge Info">{c.customer_type}</span>
                    </td>
                    <td>
                      <span className={`badge ${c.status}`}>{c.status}</span>
                    </td>
                    <td>
                      {c.follow_up_date ? (
                        <span style={{ fontSize: 13, display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <Calendar size={13} color="#6366f1" />
                          {new Date(c.follow_up_date).toLocaleDateString()}
                        </span>
                      ) : (
                        <span style={{ color: "#94a3b8", fontSize: 13 }}>-</span>
                      )}
                    </td>
                    <td>
                      <Link to={`/customers/${c.id}`} className="btn sm secondary">
                        Details <ArrowRight size={13} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {filteredCustomers.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      <div className="empty-state-icon">
                        <Users size={24} />
                      </div>
                      <h4>No customers found</h4>
                      <p>
                        {search
                          ? `No customer matched "${search}"`
                          : "Get started by adding your first customer record to CRM."}
                      </p>
                      {canEdit && (
                        <button className="btn sm" onClick={() => setShowForm(true)}>
                          <Plus size={14} /> Add Customer
                        </button>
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
