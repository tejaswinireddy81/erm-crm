import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Edit2, Phone, Mail, Building, FileText, Calendar, MapPin, Send, MessageSquare, ShieldCheck, User } from "lucide-react";
import { api, getUser } from "../api";

export default function CustomerDetail() {
  const { id } = useParams();
  const [customer, setCustomer] = useState<any>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<any>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const user = getUser();
  const canEdit = user?.role === "Admin" || user?.role === "Sales";

  async function load() {
    try {
      const data = await api.getCustomer(id!);
      setCustomer(data);
      setForm(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api.updateCustomer(id!, form);
      setEditing(false);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function submitFollowup(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    try {
      await api.addFollowup(id!, note);
      setNote("");
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  if (loading) {
    return <div style={{ padding: 40, textAlign: "center", color: "#64748b" }}>Loading customer profile...</div>;
  }

  if (!customer) {
    return (
      <div className="card" style={{ textAlign: "center", padding: 40 }}>
        <h3>Customer not found</h3>
        <Link to="/customers" className="btn secondary" style={{ marginTop: 16 }}>
          <ArrowLeft size={16} /> Back to Customers
        </Link>
      </div>
    );
  }

  const initials = customer.name
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div>
      <div className="page-header">
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Link to="/customers" className="btn secondary sm" title="Back to customer list">
            <ArrowLeft size={16} /> Back
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="avatar-circle" style={{ width: 44, height: 44, fontSize: 16 }}>
              {initials}
            </div>
            <div>
              <h2 style={{ margin: 0 }}>{customer.name}</h2>
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <span className={`badge ${customer.status}`}>{customer.status}</span>
                <span className="badge Info">{customer.customer_type}</span>
              </div>
            </div>
          </div>
        </div>

        {canEdit && (
          <button className="btn secondary" onClick={() => setEditing((v) => !v)}>
            <Edit2 size={16} /> {editing ? "Cancel Edit" : "Edit Profile"}
          </button>
        )}
      </div>

      {error && <div className="error-box">{error}</div>}

      {editing ? (
        <div className="card">
          <h3 className="card-title">Edit Customer Information</h3>
          <form onSubmit={saveEdit}>
            <div className="form-grid">
              <div>
                <label>Name</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <label>Mobile Number</label>
                <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} required />
              </div>
              <div>
                <label>Email</label>
                <input type="email" value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <label>Business Name</label>
                <input value={form.business_name || ""} onChange={(e) => setForm({ ...form, business_name: e.target.value })} />
              </div>
              <div>
                <label>Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="Lead">Lead</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div>
                <label>Follow-up Date</label>
                <input
                  type="date"
                  value={form.follow_up_date ? form.follow_up_date.slice(0, 10) : ""}
                  onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })}
                />
              </div>
            </div>
            <label>Address</label>
            <input value={form.address || ""} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <button className="btn" type="submit" style={{ marginTop: 8 }}>
              Save Changes
            </button>
          </form>
        </div>
      ) : (
        <div className="card">
          <h3 className="card-title">Contact & Account Overview</h3>
          <div className="form-grid" style={{ rowGap: 16 }}>
            <div>
              <label style={{ color: "#64748b" }}>Mobile Phone</label>
              <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                <Phone size={15} color="#4f46e5" />
                {customer.mobile}
              </div>
            </div>
            <div>
              <label style={{ color: "#64748b" }}>Email Address</label>
              <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                <Mail size={15} color="#4f46e5" />
                {customer.email || "Not specified"}
              </div>
            </div>
            <div>
              <label style={{ color: "#64748b" }}>Business / Organization</label>
              <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                <Building size={15} color="#4f46e5" />
                {customer.business_name || "N/A (Individual)"}
              </div>
            </div>
            <div>
              <label style={{ color: "#64748b" }}>GSTIN Tax Number</label>
              <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                <FileText size={15} color="#4f46e5" />
                {customer.gst_number || "Not provided"}
              </div>
            </div>
            <div>
              <label style={{ color: "#64748b" }}>Next Scheduled Follow-up</label>
              <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                <Calendar size={15} color="#4f46e5" />
                {customer.follow_up_date ? new Date(customer.follow_up_date).toLocaleDateString() : "No reminder set"}
              </div>
            </div>
            <div>
              <label style={{ color: "#64748b" }}>Billing & Shipping Address</label>
              <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                <MapPin size={15} color="#4f46e5" />
                {customer.address || "No address saved"}
              </div>
            </div>
          </div>

          {customer.notes && (
            <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid #e2e8f0" }}>
              <label style={{ color: "#64748b" }}>Initial Notes</label>
              <p style={{ margin: "4px 0 0 0", fontSize: 14, color: "#334155" }}>{customer.notes}</p>
            </div>
          )}
        </div>
      )}

      <div className="card">
        <div className="card-title">
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <MessageSquare size={18} color="#4f46e5" />
            CRM Interaction & Follow-Up History ({customer.followups?.length || 0})
          </span>
        </div>

        {canEdit && (
          <form onSubmit={submitFollowup} style={{ marginBottom: 24 }}>
            <label>Log New Interaction Note</label>
            <div style={{ display: "flex", gap: 10 }}>
              <input
                placeholder="e.g. Called client regarding requirement. Requested product catalog pricing..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                style={{ marginBottom: 0 }}
                required
              />
              <button className="btn" type="submit" style={{ flexShrink: 0 }}>
                <Send size={15} /> Log Note
              </button>
            </div>
          </form>
        )}

        {(!customer.followups || customer.followups.length === 0) ? (
          <div className="empty-state" style={{ padding: "20px 0" }}>
            <div className="empty-state-icon">
              <MessageSquare size={20} />
            </div>
            <h4>No follow-up records yet</h4>
            <p>Log phone calls, meetings, or email updates to build interaction history.</p>
          </div>
        ) : (
          <div className="timeline">
            {customer.followups.map((f: any) => (
              <div key={f.id} className="timeline-item">
                <div className="timeline-avatar">
                  <User size={16} />
                </div>
                <div className="timeline-content">
                  <div className="timeline-note">{f.note}</div>
                  <div className="timeline-meta">
                    Logged by <strong>{f.created_by_name || "Sales Rep"}</strong> •{" "}
                    {new Date(f.created_at).toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
