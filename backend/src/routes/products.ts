import { Router } from "express";
import { z } from "zod";
import { query, withTransaction } from "../db";
import { asyncHandler, authenticate, requireRole } from "../middleware";
import { ApiError } from "../types";

const router = Router();
router.use(authenticate);

const productSchema = z.object({
  name: z.string().min(1),
  sku: z.string().min(1),
  category: z.string().optional(),
  unit_price: z.number().nonnegative(),
  min_stock_alert: z.number().int().nonnegative().optional(),
  location: z.string().optional(),
});

// GET /products?search=&category=&lowStock=true&page=&pageSize=
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Number(req.query.pageSize) || 20);
    const offset = (page - 1) * pageSize;

    const conditions: string[] = [];
    const params: any[] = [];

    if (req.query.search) {
      params.push(`%${req.query.search}%`);
      conditions.push(`(name ILIKE $${params.length} OR sku ILIKE $${params.length})`);
    }
    if (req.query.category) {
      params.push(req.query.category);
      conditions.push(`category = $${params.length}`);
    }
    if (req.query.lowStock === "true") {
      conditions.push(`current_stock <= min_stock_alert`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const countResult = await query(`SELECT COUNT(*)::int AS count FROM products ${whereClause}`, params);
    const rowsResult = await query(
      `SELECT * FROM products ${whereClause} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${
        params.length + 2
      }`,
      [...params, pageSize, offset]
    );

    res.json({
      data: rowsResult.rows,
      pagination: { page, pageSize, total: countResult.rows[0].count },
    });
  })
);

// GET /products/:id
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const result = await query("SELECT * FROM products WHERE id = $1", [req.params.id]);
    if (!result.rows[0]) throw new ApiError(404, "Product not found");
    res.json(result.rows[0]);
  })
);

// GET /products/:id/stock-movements
router.get(
  "/:id/stock-movements",
  asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT sm.*, u.name AS created_by_name FROM stock_movements sm
       LEFT JOIN users u ON u.id = sm.created_by
       WHERE product_id = $1 ORDER BY created_at DESC`,
      [req.params.id]
    );
    res.json(result.rows);
  })
);

// POST /products  (Admin, Warehouse)
router.post(
  "/",
  requireRole("Admin", "Warehouse"),
  asyncHandler(async (req, res) => {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
    const p = parsed.data;

    const result = await query(
      `INSERT INTO products (name, sku, category, unit_price, min_stock_alert, location)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [p.name, p.sku, p.category || null, p.unit_price, p.min_stock_alert || 0, p.location || null]
    );
    res.status(201).json(result.rows[0]);
  })
);

// PUT /products/:id  (Admin, Warehouse)
router.put(
  "/:id",
  requireRole("Admin", "Warehouse"),
  asyncHandler(async (req, res) => {
    const parsed = productSchema.partial().safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
    const p = parsed.data;

    const existing = await query("SELECT * FROM products WHERE id = $1", [req.params.id]);
    if (!existing.rows[0]) throw new ApiError(404, "Product not found");
    const current = existing.rows[0];

    const result = await query(
      `UPDATE products SET name=$1, sku=$2, category=$3, unit_price=$4, min_stock_alert=$5, location=$6, updated_at=now()
       WHERE id=$7 RETURNING *`,
      [
        p.name ?? current.name,
        p.sku ?? current.sku,
        p.category ?? current.category,
        p.unit_price ?? current.unit_price,
        p.min_stock_alert ?? current.min_stock_alert,
        p.location ?? current.location,
        req.params.id,
      ]
    );
    res.json(result.rows[0]);
  })
);

const movementSchema = z.object({
  quantity: z.number().int().positive(),
  movement_type: z.enum(["IN", "OUT"]),
  reason: z.string().min(1),
});

// POST /products/:id/stock-movements  (Admin, Warehouse)
router.post(
  "/:id/stock-movements",
  requireRole("Admin", "Warehouse"),
  asyncHandler(async (req, res) => {
    const parsed = movementSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
    const { quantity, movement_type, reason } = parsed.data;

    const result = await withTransaction(async (client) => {
      const productResult = await client.query("SELECT * FROM products WHERE id = $1 FOR UPDATE", [
        req.params.id,
      ]);
      const product = productResult.rows[0];
      if (!product) throw new ApiError(404, "Product not found");

      const delta = movement_type === "IN" ? quantity : -quantity;
      const newStock = product.current_stock + delta;
      if (newStock < 0) {
        throw new ApiError(400, `Insufficient stock: only ${product.current_stock} available`);
      }

      await client.query("UPDATE products SET current_stock = $1, updated_at = now() WHERE id = $2", [
        newStock,
        req.params.id,
      ]);

      const movement = await client.query(
        `INSERT INTO stock_movements (product_id, quantity_changed, movement_type, reason, created_by)
         VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [req.params.id, quantity, movement_type, reason, req.user!.id]
      );
      return movement.rows[0];
    });

    res.status(201).json(result);
  })
);

export default router;
