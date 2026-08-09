import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { pool } from "./db";

dotenv.config();

async function upsertUser(name: string, email: string, password: string, role: string) {
  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1,$2,$3,$4)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role`,
    [name, email, hash, role]
  );
  console.log(`Seeded ${role} user: ${email} / ${password}`);
}

async function main() {
  await upsertUser("Admin User", "admin@erp.local", process.env.SEED_ADMIN_PASSWORD || "Admin@123", "Admin");
  await upsertUser("Sales User", "sales@erp.local", process.env.SEED_SALES_PASSWORD || "Sales@123", "Sales");
  await upsertUser(
    "Warehouse User",
    "warehouse@erp.local",
    process.env.SEED_WAREHOUSE_PASSWORD || "Warehouse@123",
    "Warehouse"
  );
  await upsertUser(
    "Accounts User",
    "accounts@erp.local",
    process.env.SEED_ACCOUNTS_PASSWORD || "Accounts@123",
    "Accounts"
  );

  const productCount = await pool.query("SELECT COUNT(*)::int AS count FROM products");
  if (productCount.rows[0].count === 0) {
    await pool.query(
      `INSERT INTO products (name, sku, category, unit_price, current_stock, min_stock_alert, location) VALUES
       ('Steel Pipe 1 inch', 'SKU-001', 'Pipes', 250.00, 500, 50, 'Warehouse A'),
       ('Cement Bag 50kg', 'SKU-002', 'Cement', 380.00, 200, 30, 'Warehouse A'),
       ('PVC Elbow Joint', 'SKU-003', 'Fittings', 15.00, 1000, 100, 'Warehouse B')`
    );
    console.log("Seeded sample products");
  }

  const customerCount = await pool.query("SELECT COUNT(*)::int AS count FROM customers");
  if (customerCount.rows[0].count === 0) {
    await pool.query(
      `INSERT INTO customers (name, mobile, email, business_name, customer_type, address, status) VALUES
       ('Ramesh Traders', '9876543210', 'ramesh@example.com', 'Ramesh Traders Pvt Ltd', 'Wholesale', 'MG Road, Bengaluru', 'Active')`
    );
    console.log("Seeded sample customer");
  }

  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
