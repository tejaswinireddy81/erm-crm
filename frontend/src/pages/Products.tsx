import { useEffect, useState } from "react";
import { Search, Plus, Package, AlertTriangle, TrendingUp, TrendingDown, MapPin, X, RefreshCw } from "lucide-react";
import { api, getUser } from "../api";
import { HelpTooltip } from "../components/HelpTooltip";

const emptyForm = { name: "", sku: "", category: "", unit_price: "", min_stock_alert: "5", location: "" };

export default function Products() {
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [filterLowStock, setFilterLowStock] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [movementFor, setMovementFor] = useState<any>(null);
  const [movement, setMovement] = useState({ quantity: "1", movement_type: "IN", reason: "" });
  const user = getUser();
  const canEdit = user?.role === "Admin" || user?.role === "Warehouse";

  async function load() {
    try {
      const params: Record<string, string> = { search };
      if (filterLowStock) params.lowStock = "true";
      const res = await api.listProducts(params);
      setProducts(res.data);
    } catch (err) {
      console.error(err);
    }
  }

  useEffect(() => {
    load();
  }, [search, filterLowStock]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api.createProduct({
        ...form,
        unit_price: Number(form.unit_price),
        min_stock_alert: Number(form.min_stock_alert),
      });
      setForm(emptyForm);
      setShowForm(false);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function submitMovement(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api.addStockMovement(movementFor.id, {
        quantity: Number(movement.quantity),
        movement_type: movement.movement_type,
        reason: movement.reason,
      });
      setMovementFor(null);
      setMovement({ quantity: "1", movement_type: "IN", reason: "" });
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  const currentQty = movementFor?.current_stock || 0;
  const changeQty = Number(movement.quantity) || 0;
  const projectedStock =
    movement.movement_type === "IN" ? currentQty + changeQty : currentQty - changeQty;

  const isMovementIn = movement.movement_type === "IN";
  const movementBg = isMovementIn ? "#f0fdf4" : "#fff1f2";
  const movementBorder = isMovementIn ? "1px solid #bbf7d0" : "1px solid #fecdd3";

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Products & Inventory Management</h2>
          <div className="page-subtitle">Track catalog SKUs, stock levels, warehouse locations & receipts</div>
        </div>
        {canEdit && (
          <button className="btn" onClick={() => setShowForm(true)}>
            <Plus size={16} /> Add Product SKU
          </button>
        )}
      </div>

      {error && <div className="error-box">{error}</div>}

      {/* Add Product Modal */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Register New Product SKU</h3>
              <button className="info-banner-close" onClick={() => setShowForm(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <div>
                  <label>Product Name *</label>
                  <input
                    required
                    placeholder="e.g. Wireless Mouse M185"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div>
                  <label>
                    SKU Code *
                    <HelpTooltip text="Stock Keeping Unit: Unique alphanumeric identifier for inventory tracking." title="SKU Code" />
                  </label>
                  <input
                    required
                    placeholder="e.g. LOGI-M185-BLK"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  />
                </div>
                <div>
                  <label>Category</label>
                  <input
                    placeholder="e.g. Electronics, Hardware, Apparel"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  />
                </div>
                <div>
                  <label>Unit Selling Price (₹) *</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={form.unit_price}
                    onChange={(e) => setForm({ ...form, unit_price: e.target.value })}
                  />
                </div>
                <div>
                  <label>
                    Min Stock Alert Threshold
                    <HelpTooltip text="Trigger a low-stock alert when stock falls below or equals this quantity." title="Stock Alert" />
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="5"
                    value={form.min_stock_alert}
                    onChange={(e) => setForm({ ...form, min_stock_alert: e.target.value })}
                  />
                </div>
                <div>
                  <label>Warehouse / Rack Location</label>
                  <input
                    placeholder="e.g. Rack B2, Shelf 4"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 16 }}>
                <button type="button" className="btn secondary" onClick={() => setShowForm(false)}>
                  Cancel
                </button>
                <button className="btn" type="submit">
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Movement Modal */}
      {movementFor && (
        <div className="modal-overlay" onClick={() => setMovementFor(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>Stock Adjustment - {movementFor.name}</h3>
                <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                  SKU: <code>{movementFor.sku}</code> | Current Stock: <strong>{movementFor.current_stock} units</strong>
                </div>
              </div>
              <button className="info-banner-close" onClick={() => setMovementFor(null)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={submitMovement}>
              <div className="form-grid">
                <div>
                  <label>Movement Type</label>
                  <select
                    value={movement.movement_type}
                    onChange={(e) => setMovement({ ...movement, movement_type: e.target.value })}
                  >
                    <option value="IN">IN (Stock Receipt / Purchase)</option>
                    <option value="OUT">OUT (Stock Issue / Correction)</option>
                  </select>
                </div>
                <div>
                  <label>Quantity</label>
                  <input
                    type="number"
                    min={1}
                    value={movement.quantity}
                    onChange={(e) => setMovement({ ...movement, quantity: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div
                style={{
                  background: movementBg,
                  border: movementBorder,
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 16,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}>
                  {isMovementIn ? (
                    <TrendingUp size={18} color="#16a34a" />
                  ) : (
                    <TrendingDown size={18} color="#dc2626" />
                  )}
                  <span>
                    Current: <strong>{currentQty}</strong> {isMovementIn ? "+" : "-"} {changeQty} units
                  </span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: projectedStock < 0 ? "#dc2626" : "#0f172a" }}>
                  Projected Stock: {projectedStock} units
                </div>
              </div>

              <label>Reason / Reference *</label>
              <input
                required
                placeholder="e.g. Received PO #1042 from vendor, Annual stock audit correction..."
                value={movement.reason}
                onChange={(e) => setMovement({ ...movement, reason: e.target.value })}
              />

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 16 }}>
                <button type="button" className="btn secondary" onClick={() => setMovementFor(null)}>
                  Cancel
                </button>
                <button className="btn" type="submit" disabled={projectedStock < 0}>
                  Confirm Movement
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
              placeholder="Search products by name or SKU code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="filter-tabs">
            <button
              className={`filter-tab ${!filterLowStock ? "active" : ""}`}
              onClick={() => setFilterLowStock(false)}
            >
              All Items ({products.length})
            </button>
            <button
              className={`filter-tab ${filterLowStock ? "active" : ""}`}
              onClick={() => setFilterLowStock(true)}
            >
              Low Stock Alerts Only
            </button>
          </div>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Product & SKU</th>
                <th>Category</th>
                <th>Unit Price</th>
                <th>Current Stock</th>
                <th>Location</th>
                {canEdit && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const isLow = p.current_stock <= p.min_stock_alert;

                return (
                  <tr key={p.id}>
                    <td>
                      <div>
                        <strong style={{ fontSize: 14, color: "#0f172a" }}>{p.name}</strong>
                        <div>
                          <code style={{ fontSize: 12, background: "#f1f5f9", padding: "2px 6px", borderRadius: 4 }}>
                            {p.sku}
                          </code>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="badge Info">{p.category || "General"}</span>
                    </td>
                    <td>
                      <strong style={{ color: "#0f172a" }}>₹{Number(p.unit_price).toFixed(2)}</strong>
                    </td>
                    <td>
                      <span className={`badge ${isLow ? "Danger" : "Success"}`}>
                        {isLow && <AlertTriangle size={12} style={{ marginRight: 2 }} />}
                        {p.current_stock} units
                      </span>
                      {isLow && (
                        <div style={{ fontSize: 11, color: "#be123c", marginTop: 2 }}>
                          Min alert threshold: {p.min_stock_alert}
                        </div>
                      )}
                    </td>
                    <td>
                      {p.location ? (
                        <span style={{ fontSize: 13, color: "#475569" }}>
                          <MapPin size={12} style={{ verticalAlign: "middle", marginRight: 4, color: "#6366f1" }} />
                          {p.location}
                        </span>
                      ) : (
                        <span style={{ color: "#94a3b8", fontSize: 13 }}>-</span>
                      )}
                    </td>
                    {canEdit && (
                      <td>
                        <button className="btn sm secondary" onClick={() => setMovementFor(p)}>
                          <RefreshCw size={13} /> Adjust Stock
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}

              {products.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      <div className="empty-state-icon">
                        <Package size={24} />
                      </div>
                      <h4>No products found</h4>
                      <p>
                        {search
                          ? `No items matching "${search}"`
                          : "Start building your catalog by adding product SKUs."}
                      </p>
                      {canEdit && (
                        <button className="btn sm" onClick={() => setShowForm(true)}>
                          <Plus size={14} /> Add Product SKU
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
