import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, CheckCircle2, Save, AlertCircle, ShoppingCart } from "lucide-react";
import { api } from "../api";
import { HelpTooltip } from "../components/HelpTooltip";

interface Line {
  product_id: string;
  quantity: string;
}

export default function NewChallan() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [lines, setLines] = useState<Line[]>([{ product_id: "", quantity: "1" }]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      try {
        const [c, p] = await Promise.all([
          api.listCustomers({ pageSize: "100" }),
          api.listProducts({ pageSize: "100" }),
        ]);
        setCustomers(c.data);
        setProducts(p.data);
      } catch (err) {
        console.error(err);
      }
    })();
  }, []);

  function updateLine(index: number, field: keyof Line, value: string) {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, [field]: value } : l)));
  }

  function addLine() {
    setLines((prev) => [...prev, { product_id: "", quantity: "1" }]);
  }

  function removeLine(index: number) {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }

  let totalQty = 0;
  let estimatedTotal = 0;
  let hasStockOverflow = false;

  const resolvedLines = lines.map((line) => {
    const prd = products.find((p) => p.id === Number(line.product_id));
    const qty = Number(line.quantity) || 0;
    const price = prd ? Number(prd.unit_price) : 0;
    const itemSubtotal = qty * price;
    const stockAvailable = prd ? prd.current_stock : 0;
    const isOverflow = Boolean(prd && qty > stockAvailable);

    if (isOverflow) hasStockOverflow = true;
    totalQty += qty;
    estimatedTotal += itemSubtotal;

    return { ...line, prd, itemSubtotal, isOverflow, stockAvailable };
  });

  async function submit(status: "Draft" | "Confirmed") {
    setError("");
    if (!customerId) return setError("Please select a customer for this delivery challan.");
    const items = lines
      .filter((l) => l.product_id)
      .map((l) => ({ product_id: Number(l.product_id), quantity: Number(l.quantity) }));
    if (items.length === 0) return setError("Add at least one product item to the challan.");

    if (status === "Confirmed" && hasStockOverflow) {
      return setError("Cannot confirm: One or more selected items exceed available warehouse stock.");
    }

    setSubmitting(true);
    try {
      await api.createChallan({ customer_id: Number(customerId), status, items });
      navigate("/challans");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const selectedCustomerObj = customers.find((c) => c.id === Number(customerId));

  return (
    <div>
      <div className="page-header">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Link to="/challans" className="btn secondary sm">
            <ArrowLeft size={16} /> Back
          </Link>
          <div>
            <h2 style={{ margin: 0 }}>New Sales Delivery Challan</h2>
            <div className="page-subtitle">Dispatch items to customer & update inventory stock</div>
          </div>
        </div>
      </div>

      {error && (
        <div className="error-box">
          <AlertCircle size={18} /> {error}
        </div>
      )}

      <div className="card">
        <div className="form-grid" style={{ marginBottom: 20 }}>
          <div>
            <label>
              Select Customer Account *
              <HelpTooltip text="Choose the recipient customer or business for this delivery shipment." title="Customer" />
            </label>
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
              <option value="">Choose a customer from list...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.business_name ? `(${c.business_name})` : ""} - {c.mobile}
                </option>
              ))}
            </select>
          </div>

          {selectedCustomerObj && (
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: 10,
                padding: "10px 14px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
              }}
            >
              <div style={{ fontSize: 12, color: "#64748b" }}>Selected Customer:</div>
              <div style={{ fontWeight: 700, fontSize: 14, color: "#0f172a" }}>{selectedCustomerObj.name}</div>
              <div style={{ fontSize: 12, color: "#475569" }}>
                Phone: {selectedCustomerObj.mobile} | Type: {selectedCustomerObj.customer_type}
              </div>
            </div>
          )}
        </div>

        <div className="card-title" style={{ marginTop: 16 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ShoppingCart size={18} color="#4f46e5" />
            Line Items & Products
          </span>
        </div>

        {resolvedLines.map((line, i) => (
          <div key={i} style={{ marginBottom: 14 }}>
            <div className="item-row">
              <select
                value={line.product_id}
                onChange={(e) => updateLine(i, "product_id", e.target.value)}
              >
                <option value="">Select product item...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku}) - ₹{Number(p.unit_price).toFixed(2)} [In Stock: {p.current_stock}]
                  </option>
                ))}
              </select>

              <input
                type="number"
                min={1}
                value={line.quantity}
                onChange={(e) => updateLine(i, "quantity", e.target.value)}
                placeholder="Qty"
              />

              <button
                type="button"
                className="btn secondary sm"
                onClick={() => removeLine(i)}
                disabled={lines.length === 1}
                title="Remove line"
              >
                <Trash2 size={15} color="#ef4444" />
              </button>
            </div>

            {line.prd && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, paddingLeft: 4, marginTop: 4 }}>
                <span style={{ color: line.isOverflow ? "#dc2626" : "#64748b" }}>
                  {line.isOverflow ? (
                    <strong>Requested quantity ({line.quantity}) exceeds available stock ({line.stockAvailable})</strong>
                  ) : (
                    `Available Stock: ${line.stockAvailable} units`
                  )}
                </span>
                <span style={{ fontWeight: 600, color: "#0f172a" }}>
                  Subtotal: ₹{line.itemSubtotal.toFixed(2)}
                </span>
              </div>
            )}
          </div>
        ))}

        <button
          type="button"
          className="btn secondary sm"
          onClick={addLine}
          style={{ marginBottom: 24, marginTop: 8 }}
        >
          <Plus size={14} /> Add Product Line
        </button>

        <div
          style={{
            background: "linear-gradient(135deg, #f8fafc 0%, #e0e7ff 100%)",
            border: "1px solid #c7d2fe",
            borderRadius: 12,
            padding: 16,
            marginBottom: 24,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <div style={{ fontSize: 13, color: "#3730a3", fontWeight: 600 }}>Order Summary</div>
            <div style={{ fontSize: 12, color: "#4338ca", marginTop: 2 }}>
              Total Line Items: {lines.filter((l) => l.product_id).length} | Total Units: {totalQty}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 12, color: "#64748b" }}>Est. Valuation</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#0f172a" }}>
              ₹{estimatedTotal.toFixed(2)}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
          <button
            type="button"
            className="btn secondary"
            onClick={() => submit("Draft")}
            disabled={submitting}
          >
            <Save size={16} /> Save as Draft
          </button>

          <button
            type="button"
            className="btn success"
            onClick={() => submit("Confirmed")}
            disabled={submitting || hasStockOverflow}
          >
            <CheckCircle2 size={16} /> Save & Confirm (Deducts Stock)
          </button>
        </div>
      </div>
    </div>
  );
}
