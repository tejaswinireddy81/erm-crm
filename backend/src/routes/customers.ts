import { Router } from "express";
import { z } from "zod";
import { query } from "../db";
import { asyncHandler, authenticate, requireRole } from "../middleware";
import { ApiError } from "../types";

const router = Router();
router.use(authenticate);

const customerSchema = z.object({
  name: z.string().min(1),
  mobile: z.string().min(5),
  email: z.string().email().optional().or(z.literal("")).optional(),
  business_name: z.string().optional(),
  gst_number: z.string().optional(),
  customer_type: z.enum(["Retail", "Wholesale", "Distributor"]),
  address: z.string().optional(),
  status: z.enum(["Lead", "Active", "Inactive"]).optional(),
  follow_up_date: z.string().optional().nullable(),
  notes: z.string().optional(),
});

// GET /customers?search=&status=&type=&page=&pageSize=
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
      conditions.push(
        `(name ILIKE $${params.length} OR mobile ILIKE $${params.length} OR email ILIKE $${params.length})`
      );
    }
    if (req.query.status) {
      params.push(req.query.status);
      conditions.push(`status = $${params.length}`);
    }
    if (req.query.type) {
      params.push(req.query.type);
      conditions.push(`customer_type = $${params.length}`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const countResult = await query(`SELECT COUNT(*)::int AS count FROM customers ${whereClause}`, params);
    const rowsResult = await query(
      `SELECT * FROM customers ${whereClause} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${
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

// GET /customers/:id
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const customerResult = await query("SELECT * FROM customers WHERE id = $1", [req.params.id]);
    const customer = customerResult.rows[0];
    if (!customer) throw new ApiError(404, "Customer not found");

    const followups = await query(
      "SELECT cf.*, u.name AS created_by_name FROM customer_followups cf LEFT JOIN users u ON u.id = cf.created_by WHERE customer_id = $1 ORDER BY created_at DESC",
      [req.params.id]
    );

    res.json({ ...customer, followups: followups.rows });
  })
);

// POST /customers  (Admin, Sales)
router.post(
  "/",
  requireRole("Admin", "Sales"),
  asyncHandler(async (req, res) => {
    const parsed = customerSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
    const c = parsed.data;

    const result = await query(
      `INSERT INTO customers
        (name, mobile, email, business_name, gst_number, customer_type, address, status, follow_up_date, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        c.name,
        c.mobile,
        c.email || null,
        c.business_name || null,
        c.gst_number || null,
        c.customer_type,
        c.address || null,
        c.status || "Lead",
        c.follow_up_date || null,
        c.notes || null,
      ]
    );
    res.status(201).json(result.rows[0]);
  })
);

// PUT /customers/:id  (Admin, Sales)
router.put(
  "/:id",
  requireRole("Admin", "Sales"),
  asyncHandler(async (req, res) => {
    const parsed = customerSchema.partial().safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
    const c = parsed.data;

    const existing = await query("SELECT * FROM customers WHERE id = $1", [req.params.id]);
    if (!existing.rows[0]) throw new ApiError(404, "Customer not found");
    const current = existing.rows[0];

    const result = await query(
      `UPDATE customers SET
        name=$1, mobile=$2, email=$3, business_name=$4, gst_number=$5,
        customer_type=$6, address=$7, status=$8, follow_up_date=$9, notes=$10, updated_at=now()
       WHERE id=$11 RETURNING *`,
      [
        c.name ?? current.name,
        c.mobile ?? current.mobile,
        c.email ?? current.email,
        c.business_name ?? current.business_name,
        c.gst_number ?? current.gst_number,
        c.customer_type ?? current.customer_type,
        c.address ?? current.address,
        c.status ?? current.status,
        c.follow_up_date ?? current.follow_up_date,
        c.notes ?? current.notes,
        req.params.id,
      ]
    );
    res.json(result.rows[0]);
  })
);

// POST /customers/:id/followups  (Admin, Sales)
router.post(
  "/:id/followups",
  requireRole("Admin", "Sales"),
  asyncHandler(async (req, res) => {
    const note = (req.body.note || "").trim();
    if (!note) throw new ApiError(400, "note is required");

    const customer = await query("SELECT id FROM customers WHERE id = $1", [req.params.id]);
    if (!customer.rows[0]) throw new ApiError(404, "Customer not found");

    const result = await query(
      `INSERT INTO customer_followups (customer_id, note, created_by) VALUES ($1,$2,$3) RETURNING *`,
      [req.params.id, note, req.user!.id]
    );
    res.status(201).json(result.rows[0]);
  })
);

export default router;
