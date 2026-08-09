import { Router } from "express";
import { z } from "zod";
import { query, withTransaction } from "../db";
import { asyncHandler, authenticate, requireRole } from "../middleware";
import { ApiError } from "../types";

const router = Router();
router.use(authenticate);

const challanSchema = z.object({
  customer_id: z.number().int().positive(),
  status: z.enum(["Draft", "Confirmed"]).default("Draft"),
  items: z
    .array(
      z.object({
        product_id: z.number().int().positive(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1, "At least one product line is required"),
});

async function generateChallanNumber(client: import("pg").PoolClient) {
  // Simple date-based sequential number, e.g. CH-20260807-0001
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const countResult = await client.query(
    `SELECT COUNT(*)::int AS count FROM challans WHERE challan_number LIKE $1`,
    [`CH-${datePart}-%`]
  );
  const seq = String(countResult.rows[0].count + 1).padStart(4, "0");
  return `CH-${datePart}-${seq}`;
}

// Deduct stock for every confirmed line item, inside the same transaction
// as the challan write. Throws (and the whole transaction rolls back) if
// any product doesn't have enough stock - so nothing is partially applied.
async function reduceStockForItems(
  client: import("pg").PoolClient,
  items: { product_id: number; quantity: number }[],
  challanNumber: string,
  userId: number
) {
  for (const item of items) {
    const productResult = await client.query("SELECT * FROM products WHERE id = $1 FOR UPDATE", [
      item.product_id,
    ]);
    const product = productResult.rows[0];
    if (!product) throw new ApiError(400, `Product ${item.product_id} not found`);

    const newStock = product.current_stock - item.quantity;
    if (newStock < 0) {
      throw new ApiError(
        400,
        `Insufficient stock for "${product.name}": only ${product.current_stock} available, ${item.quantity} requested`
      );
    }

    await client.query("UPDATE products SET current_stock = $1, updated_at = now() WHERE id = $2", [
      newStock,
      item.product_id,
    ]);

    await client.query(
      `INSERT INTO stock_movements (product_id, quantity_changed, movement_type, reason, created_by)
       VALUES ($1,$2,'OUT',$3,$4)`,
      [item.product_id, item.quantity, `Sales Challan ${challanNumber}`, userId]
    );
  }
}

// GET /challans?status=&customerId=&page=&pageSize=
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Number(req.query.pageSize) || 20);
    const offset = (page - 1) * pageSize;

    const conditions: string[] = [];
    const params: any[] = [];

    if (req.query.status) {
      params.push(req.query.status);
      conditions.push(`c.status = $${params.length}`);
    }
    if (req.query.customerId) {
      params.push(req.query.customerId);
      conditions.push(`c.customer_id = $${params.length}`);
    }
    const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const countResult = await query(`SELECT COUNT(*)::int AS count FROM challans c ${whereClause}`, params);
    const rowsResult = await query(
      `SELECT c.*, cu.name AS customer_name FROM challans c
       JOIN customers cu ON cu.id = c.customer_id
       ${whereClause} ORDER BY c.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pageSize, offset]
    );

    res.json({ data: rowsResult.rows, pagination: { page, pageSize, total: countResult.rows[0].count } });
  })
);

// GET /challans/:id
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const challanResult = await query(
      `SELECT c.*, cu.name AS customer_name, cu.mobile AS customer_mobile
       FROM challans c JOIN customers cu ON cu.id = c.customer_id WHERE c.id = $1`,
      [req.params.id]
    );
    const challan = challanResult.rows[0];
    if (!challan) throw new ApiError(404, "Challan not found");

    const items = await query("SELECT * FROM challan_items WHERE challan_id = $1", [req.params.id]);
    res.json({ ...challan, items: items.rows });
  })
);

// POST /challans  (Admin, Sales)
router.post(
  "/",
  requireRole("Admin", "Sales"),
  asyncHandler(async (req, res) => {
    const parsed = challanSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
    const { customer_id, status, items } = parsed.data;

    const challan = await withTransaction(async (client) => {
      const customerResult = await client.query("SELECT id FROM customers WHERE id = $1", [customer_id]);
      if (!customerResult.rows[0]) throw new ApiError(400, "Customer not found");

      // Snapshot product data as it exists right now, and validate every
      // product id up front so we fail before writing anything.
      const snapshots: {
        product_id: number;
        name: string;
        sku: string;
        unit_price: number;
        quantity: number;
      }[] = [];
      let totalQuantity = 0;
      for (const item of items) {
        const productResult = await client.query("SELECT * FROM products WHERE id = $1", [item.product_id]);
        const product = productResult.rows[0];
        if (!product) throw new ApiError(400, `Product ${item.product_id} not found`);
        snapshots.push({
          product_id: product.id,
          name: product.name,
          sku: product.sku,
          unit_price: product.unit_price,
          quantity: item.quantity,
        });
        totalQuantity += item.quantity;
      }

      const challanNumber = await generateChallanNumber(client);

      const challanResult = await client.query(
        `INSERT INTO challans (challan_number, customer_id, status, total_quantity, created_by)
         VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [challanNumber, customer_id, status, totalQuantity, req.user!.id]
      );
      const newChallan = challanResult.rows[0];

      for (const s of snapshots) {
        await client.query(
          `INSERT INTO challan_items (challan_id, product_id, product_name_snapshot, sku_snapshot, unit_price_snapshot, quantity)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [newChallan.id, s.product_id, s.name, s.sku, s.unit_price, s.quantity]
        );
      }

      // Stock is only reduced once the challan is Confirmed - a Draft is
      // just a saved worksheet and shouldn't touch inventory.
      if (status === "Confirmed") {
        await reduceStockForItems(client, items, challanNumber, req.user!.id);
      }

      return newChallan;
    });

    res.status(201).json(challan);
  })
);

// PUT /challans/:id/confirm  (Admin, Sales) - confirms a Draft, reduces stock
router.put(
  "/:id/confirm",
  requireRole("Admin", "Sales"),
  asyncHandler(async (req, res) => {
    const updated = await withTransaction(async (client) => {
      const challanResult = await client.query("SELECT * FROM challans WHERE id = $1 FOR UPDATE", [
        req.params.id,
      ]);
      const challan = challanResult.rows[0];
      if (!challan) throw new ApiError(404, "Challan not found");
      if (challan.status !== "Draft") throw new ApiError(400, `Only Draft challans can be confirmed (current status: ${challan.status})`);

      const itemsResult = await client.query("SELECT * FROM challan_items WHERE challan_id = $1", [
        req.params.id,
      ]);
      const items = itemsResult.rows.map((r) => ({ product_id: r.product_id, quantity: r.quantity }));

      await reduceStockForItems(client, items, challan.challan_number, req.user!.id);

      const result = await client.query(
        "UPDATE challans SET status = 'Confirmed' WHERE id = $1 RETURNING *",
        [req.params.id]
      );
      return result.rows[0];
    });

    res.json(updated);
  })
);

// PUT /challans/:id/cancel  (Admin, Sales) - only Drafts can be cancelled directly
router.put(
  "/:id/cancel",
  requireRole("Admin", "Sales"),
  asyncHandler(async (req, res) => {
    const challanResult = await query("SELECT * FROM challans WHERE id = $1", [req.params.id]);
    const challan = challanResult.rows[0];
    if (!challan) throw new ApiError(404, "Challan not found");
    if (challan.status === "Confirmed") {
      throw new ApiError(400, "Confirmed challans reduce stock and cannot be cancelled here - create a return/stock-in movement instead");
    }
    const result = await query("UPDATE challans SET status = 'Cancelled' WHERE id = $1 RETURNING *", [
      req.params.id,
    ]);
    res.json(result.rows[0]);
  })
);

export default router;
