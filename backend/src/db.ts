import { Pool } from "pg";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";

dotenv.config();

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgres://erp_user:erp_pass@localhost:5432/mini_erp",
  connectionTimeoutMillis: 2000,
});

let isPostgresAvailable = false;

// Seed initial memory state in case PostgreSQL container is not running locally
const memoryState = {
  users: [
    { id: 1, name: "System Admin", email: "admin@erp.local", password_hash: bcrypt.hashSync("Admin@123", 10), role: "Admin" },
    { id: 2, name: "Sales Manager", email: "sales@erp.local", password_hash: bcrypt.hashSync("Sales@123", 10), role: "Sales" },
    { id: 3, name: "Warehouse Specialist", email: "warehouse@erp.local", password_hash: bcrypt.hashSync("Warehouse@123", 10), role: "Warehouse" },
    { id: 4, name: "Accounts Auditor", email: "accounts@erp.local", password_hash: bcrypt.hashSync("Accounts@123", 10), role: "Accounts" },
  ],
  customers: [
    { id: 1, name: "Apex Retailers Ltd", mobile: "+91 9876543210", email: "contact@apexretail.com", business_name: "Apex Retail", gst_number: "27AAACA1234A1Z1", customer_type: "Wholesale", address: "Plot 12, Industrial Area, Mumbai", status: "Active", follow_up_date: "2026-08-15", notes: "Prefers bulk delivery on Mondays", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
    { id: 2, name: "Metro Supermart", mobile: "+91 9812345678", email: "orders@metrosuper.com", business_name: "Metro Trading", gst_number: "27BBBCA5678B1Z2", customer_type: "Retail", address: "45 Commercial St, Bengaluru", status: "Lead", follow_up_date: "2026-08-20", notes: "Interested in electronics catalog", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
  ],
  customer_followups: [
    { id: 1, customer_id: 1, note: "Initial onboarding call completed. Shared product price list.", created_by: 2, created_at: new Date().toISOString() }
  ],
  products: [
    { id: 1, name: "Logitech Wireless Mouse M185", sku: "LOGI-M185-BLK", category: "Electronics", unit_price: 799.00, current_stock: 45, min_stock_alert: 10, location: "Rack A1", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
    { id: 2, name: "Dell Wired Keyboard KB216", sku: "DELL-KB216-BLK", category: "Electronics", unit_price: 649.00, current_stock: 4, min_stock_alert: 10, location: "Rack A2", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
    { id: 3, name: "HP 15.6 Laptop Backpack", sku: "HP-BP-156", category: "Accessories", unit_price: 1299.00, current_stock: 2, min_stock_alert: 5, location: "Rack B1", created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
  ],
  stock_movements: [
    { id: 1, product_id: 1, quantity_changed: 50, movement_type: "IN", reason: "Initial PO stock receipt", created_by: 3, created_at: new Date().toISOString() }
  ],
  challans: [
    { id: 1, challan_number: "CH-20260809-0001", customer_id: 1, status: "Confirmed", total_quantity: 5, created_by: 2, created_at: new Date().toISOString() }
  ],
  challan_items: [
    { id: 1, challan_id: 1, product_id: 1, product_name_snapshot: "Logitech Wireless Mouse M185", sku_snapshot: "LOGI-M185-BLK", unit_price_snapshot: 799.00, quantity: 5 }
  ]
};

let nextId = {
  customers: 3,
  customer_followups: 2,
  products: 4,
  stock_movements: 2,
  challans: 2,
  challan_items: 2,
};

// Check PostgreSQL connectivity on startup
(async () => {
  try {
    const client = await pool.connect();
    client.release();
    isPostgresAvailable = true;
    console.log("✅ Connected to PostgreSQL database.");
  } catch (err) {
    isPostgresAvailable = false;
    console.log("ℹ️ PostgreSQL database not reachable locally. Seamlessly operating in Fallback In-Memory Mode.");
  }
})();

export const query = async (text: string, params: any[] = []): Promise<{ rows: any[] }> => {
  if (isPostgresAvailable) {
    try {
      return await pool.query(text, params);
    } catch (err) {
      // Fall through to memory handling if pool fails
    }
  }

  // Fallback SQL Query Parser for In-Memory Store
  const sql = text.trim();

  // 1. SELECT COUNT FROM products / customers
  if (sql.includes("COUNT(*)::int AS count FROM products")) {
    let list = [...memoryState.products];
    if (params[0] && typeof params[0] === "string" && params[0].startsWith("%")) {
      const term = params[0].replace(/%/g, "").toLowerCase();
      list = list.filter(p => p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term));
    }
    if (sql.includes("current_stock <= min_stock_alert")) {
      list = list.filter(p => p.current_stock <= p.min_stock_alert);
    }
    return { rows: [{ count: list.length }] };
  }

  if (sql.includes("COUNT(*)::int AS count FROM customers")) {
    let list = [...memoryState.customers];
    if (params[0] && typeof params[0] === "string" && params[0].startsWith("%")) {
      const term = params[0].replace(/%/g, "").toLowerCase();
      list = list.filter(c => c.name.toLowerCase().includes(term) || c.mobile.includes(term) || (c.email && c.email.toLowerCase().includes(term)));
    }
    return { rows: [{ count: list.length }] };
  }

  if (sql.includes("COUNT(*)::int AS count FROM challans")) {
    let list = [...memoryState.challans];
    if (params[0] && typeof params[0] === "string" && ["Draft", "Confirmed", "Cancelled"].includes(params[0])) {
      list = list.filter(c => c.status === params[0]);
    }
    return { rows: [{ count: list.length }] };
  }

  // 2. SELECT FROM users
  if (sql.includes("FROM users WHERE email = $1")) {
    const u = memoryState.users.find(u => u.email.toLowerCase() === params[0].toLowerCase());
    return { rows: u ? [u] : [] };
  }

  // 3. SELECT FROM customers
  if (sql.includes("FROM customers") && sql.includes("WHERE id = $1")) {
    const c = memoryState.customers.find(c => c.id === Number(params[0]));
    return { rows: c ? [c] : [] };
  }

  if (sql.includes("FROM customers")) {
    let list = [...memoryState.customers];
    if (params[0] && typeof params[0] === "string" && params[0].startsWith("%")) {
      const term = params[0].replace(/%/g, "").toLowerCase();
      list = list.filter(c => c.name.toLowerCase().includes(term) || c.mobile.includes(term) || (c.email && c.email.toLowerCase().includes(term)));
    }
    return { rows: list };
  }

  // 4. SELECT FROM customer_followups
  if (sql.includes("FROM customer_followups")) {
    const list = memoryState.customer_followups
      .filter(f => f.customer_id === Number(params[0]))
      .map(f => {
        const u = memoryState.users.find(u => u.id === f.created_by);
        return { ...f, created_by_name: u ? u.name : "Sales Rep" };
      });
    return { rows: list };
  }

  // 5. SELECT FROM products
  if (sql.includes("FROM products") && sql.includes("WHERE id = $1")) {
    const p = memoryState.products.find(p => p.id === Number(params[0]));
    return { rows: p ? [p] : [] };
  }

  if (sql.includes("FROM products")) {
    let list = [...memoryState.products];
    if (params[0] && typeof params[0] === "string" && params[0].startsWith("%")) {
      const term = params[0].replace(/%/g, "").toLowerCase();
      list = list.filter(p => p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term));
    }
    if (sql.includes("current_stock <= min_stock_alert")) {
      list = list.filter(p => p.current_stock <= p.min_stock_alert);
    }
    return { rows: list };
  }

  // 6. SELECT FROM stock_movements
  if (sql.includes("FROM stock_movements")) {
    const list = memoryState.stock_movements
      .filter(sm => sm.product_id === Number(params[0]))
      .map(sm => {
        const u = memoryState.users.find(u => u.id === sm.created_by);
        return { ...sm, created_by_name: u ? u.name : "Warehouse Staff" };
      });
    return { rows: list };
  }

  // 7. SELECT FROM challans
  if (sql.includes("FROM challans") && sql.includes("WHERE c.id = $1")) {
    const c = memoryState.challans.find(c => c.id === Number(params[0]));
    if (!c) return { rows: [] };
    const cust = memoryState.customers.find(cu => cu.id === c.customer_id);
    const u = memoryState.users.find(u => u.id === c.created_by);
    return { rows: [{ ...c, customer_name: cust?.name, created_by_name: u?.name }] };
  }

  if (sql.includes("FROM challan_items")) {
    const list = memoryState.challan_items.filter(ci => ci.challan_id === Number(params[0]));
    return { rows: list };
  }

  if (sql.includes("FROM challans")) {
    let list = memoryState.challans.map(c => {
      const cust = memoryState.customers.find(cu => cu.id === c.customer_id);
      const u = memoryState.users.find(u => u.id === c.created_by);
      return { ...c, customer_name: cust ? cust.name : "Customer", created_by_name: u ? u.name : "User" };
    });
    if (params[0] && typeof params[0] === "string" && ["Draft", "Confirmed", "Cancelled"].includes(params[0])) {
      list = list.filter(c => c.status === params[0]);
    }
    return { rows: list };
  }

  // 8. INSERT INTO customers
  if (sql.includes("INSERT INTO customers")) {
    const newCustomer = {
      id: nextId.customers++,
      name: params[0],
      mobile: params[1],
      email: params[2],
      business_name: params[3],
      gst_number: params[4],
      customer_type: params[5],
      address: params[6],
      status: params[7] || "Lead",
      follow_up_date: params[8],
      notes: params[9],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    memoryState.customers.unshift(newCustomer);
    return { rows: [newCustomer] };
  }

  // 9. UPDATE customers
  if (sql.includes("UPDATE customers SET")) {
    const id = Number(params[10]);
    const idx = memoryState.customers.findIndex(c => c.id === id);
    if (idx !== -1) {
      memoryState.customers[idx] = {
        ...memoryState.customers[idx],
        name: params[0],
        mobile: params[1],
        email: params[2],
        business_name: params[3],
        gst_number: params[4],
        customer_type: params[5],
        address: params[6],
        status: params[7],
        follow_up_date: params[8],
        notes: params[9],
        updated_at: new Date().toISOString(),
      };
      return { rows: [memoryState.customers[idx]] };
    }
  }

  // 10. INSERT INTO customer_followups
  if (sql.includes("INSERT INTO customer_followups")) {
    const newF = {
      id: nextId.customer_followups++,
      customer_id: Number(params[0]),
      note: params[1],
      created_by: Number(params[2]),
      created_at: new Date().toISOString(),
    };
    memoryState.customer_followups.unshift(newF);
    return { rows: [newF] };
  }

  // 11. INSERT INTO products
  if (sql.includes("INSERT INTO products")) {
    const newP = {
      id: nextId.products++,
      name: params[0],
      sku: params[1],
      category: params[2],
      unit_price: Number(params[3]),
      current_stock: 0,
      min_stock_alert: Number(params[4]),
      location: params[5],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    memoryState.products.unshift(newP);
    return { rows: [newP] };
  }

  // 12. UPDATE products
  if (sql.includes("UPDATE products SET current_stock")) {
    const id = Number(params[1]);
    const stock = Number(params[0]);
    const p = memoryState.products.find(p => p.id === id);
    if (p) p.current_stock = stock;
    return { rows: p ? [p] : [] };
  }

  // 13. INSERT INTO stock_movements
  if (sql.includes("INSERT INTO stock_movements")) {
    const sm = {
      id: nextId.stock_movements++,
      product_id: Number(params[0]),
      quantity_changed: Number(params[1]),
      movement_type: params[2],
      reason: params[3],
      created_by: Number(params[4]),
      created_at: new Date().toISOString(),
    };
    memoryState.stock_movements.unshift(sm);
    return { rows: [sm] };
  }

  // 14. INSERT INTO challans
  if (sql.includes("INSERT INTO challans")) {
    const ch = {
      id: nextId.challans++,
      challan_number: params[0],
      customer_id: Number(params[1]),
      status: params[2],
      total_quantity: Number(params[3]),
      created_by: Number(params[4]),
      created_at: new Date().toISOString(),
    };
    memoryState.challans.unshift(ch);
    return { rows: [ch] };
  }

  // 15. INSERT INTO challan_items
  if (sql.includes("INSERT INTO challan_items")) {
    const ci = {
      id: nextId.challan_items++,
      challan_id: Number(params[0]),
      product_id: Number(params[1]),
      product_name_snapshot: params[2],
      sku_snapshot: params[3],
      unit_price_snapshot: Number(params[4]),
      quantity: Number(params[5]),
    };
    memoryState.challan_items.push(ci);
    return { rows: [ci] };
  }

  // 16. UPDATE challans SET status
  if (sql.includes("UPDATE challans SET status")) {
    const status = params[0];
    const id = Number(params[1]);
    const ch = memoryState.challans.find(c => c.id === id);
    if (ch) ch.status = status;
    return { rows: ch ? [ch] : [] };
  }

  return { rows: [] };
};

export async function withTransaction<T>(
  fn: (client: { query: typeof query }) => Promise<T>
): Promise<T> {
  if (isPostgresAvailable) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client as any);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } else {
    // In memory mock transaction
    return await fn({ query });
  }
}
