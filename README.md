# Mini ERP + CRM Operations Portal

A small ERP/CRM for a wholesale/distribution business: customers, products
& stock, and sales challans, with role-based access for Admin, Sales,
Warehouse and Accounts users.

## Tech stack

- **Backend:** Node.js, TypeScript, Express, PostgreSQL (`pg`), JWT auth, `zod` validation
- **Frontend:** React + TypeScript (Vite), React Router, plain CSS
- **DB:** PostgreSQL (schema in `backend/schema.sql`, local dev via `docker-compose.yml`)

## Project structure

```
mini-erp-crm/
  backend/         Express API (src/server.ts is the entrypoint)
  frontend/         React admin UI (Vite)
  postman_collection.json
```

## 1. Run the database

Easiest option, local Postgres via Docker:

```bash
cd backend
docker compose up -d
```

This starts Postgres on `localhost:5432` with user `erp_user` / password
`erp_pass` / database `mini_erp` (matches `.env.example`).

No Docker? Point `DATABASE_URL` in `.env` at any Postgres instance instead
(a local install, or a free hosted one — see Deployment below).

Then load the schema:

```bash
psql "postgres://erp_user:erp_pass@localhost:5432/mini_erp" -f schema.sql
```

## 2. Run the backend

```bash
cd backend
cp .env.example .env      # edit values if needed
npm install
npm run seed               # creates demo users + sample products/customer
npm run dev                 # http://localhost:4000
```

Demo logins created by `npm run seed` (passwords come from `.env`, defaults shown):

| Role      | Email                | Password       |
|-----------|-----------------------|----------------|
| Admin     | admin@erp.local       | Admin@123      |
| Sales     | sales@erp.local       | Sales@123      |
| Warehouse | warehouse@erp.local   | Warehouse@123  |
| Accounts  | accounts@erp.local    | Accounts@123   |

## 3. Run the frontend

```bash
cd frontend
cp .env.example .env      # VITE_API_URL, defaults to http://localhost:4000
npm install
npm run dev                 # http://localhost:5173
```

Log in with any of the demo accounts above.

## Environment variables

Both apps keep secrets in `.env` (gitignored), with `.env.example` checked
into the repo as documentation:

- `backend/.env` — `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `PORT`, seed passwords
- `frontend/.env` — `VITE_API_URL`

## API overview

All routes except `/auth/login` require `Authorization: Bearer <token>`.
Import `postman_collection.json` into Postman for ready-made requests.

| Method | Route | Roles | Notes |
|---|---|---|---|
| POST | `/auth/login` | any | returns JWT + user |
| GET | `/customers` | any | search, status/type filters, pagination |
| GET | `/customers/:id` | any | includes follow-ups |
| POST | `/customers` | Admin, Sales | |
| PUT | `/customers/:id` | Admin, Sales | |
| POST | `/customers/:id/followups` | Admin, Sales | |
| GET | `/products` | any | search, category, `lowStock=true`, pagination |
| POST | `/products` | Admin, Warehouse | |
| PUT | `/products/:id` | Admin, Warehouse | |
| POST | `/products/:id/stock-movements` | Admin, Warehouse | IN/OUT, rejects if it would go negative |
| GET | `/products/:id/stock-movements` | any | movement log |
| GET | `/challans` | any | status/customer filters, pagination |
| POST | `/challans` | Admin, Sales | Draft or Confirmed; Confirmed reduces stock atomically |
| PUT | `/challans/:id/confirm` | Admin, Sales | confirms a Draft, reduces stock |
| PUT | `/challans/:id/cancel` | Admin, Sales | only Draft challans |

### Key business rules implemented

- Challans store a **snapshot** of product name/SKU/price at the time of
  sale (`challan_items`), not just a product id reference — so later price
  or name changes never rewrite history.
- Confirming a challan and reducing stock happen **inside one DB
  transaction** with row locks (`FOR UPDATE`); if any line item doesn't
  have enough stock, the whole confirm is rolled back and the API returns
  `400` with a clear message — stock never goes negative and nothing is
  partially applied.
- Every stock change (from a challan or a manual adjustment) is written to
  `stock_movements` with type, quantity, reason, and who made it.
- Challan numbers are generated automatically (`CH-YYYYMMDD-NNNN`).

## Deployment (free tier, no AWS spend required)

AWS deployment is treated as a bonus per the brief; the setup below uses
free hosting so no cost is required to complete the assignment.

1. **Database:** create a free Postgres instance on Neon, Supabase, or
   Render Postgres. Run `schema.sql` against it (their web SQL editor or
   `psql <connection-string> -f backend/schema.sql`).
2. **Backend:** deploy `backend/` to Render or Railway as a Node web
   service. Build command `npm install && npm run build`, start command
   `npm start`. Set `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN` as
   environment variables in the host's dashboard, then run `npm run seed`
   once (Render/Railway both support one-off shell commands) to create
   demo users.
3. **Frontend:** deploy `frontend/` to Vercel or Netlify. Build command
   `npm run build`, output directory `dist`. Set `VITE_API_URL` to the
   deployed backend URL.

### AWS option (bonus)

- Backend: EC2 (or Elastic Beanstalk) running the built `dist/` with
  `pm2`, behind an ALB; RDS for Postgres.
- Frontend: S3 static hosting + CloudFront.
- Secrets via `.env` on the instance or AWS Systems Manager Parameter
  Store — never committed to git.

## Assumptions made

- Roles are fixed to the four listed in the brief; there's no self-service
  registration — an Admin account is seeded and would create further users
  in a real deployment (a `POST /users` admin-only endpoint is the natural
  next addition).
- "Accounts" role has read access across all modules for now (invoicing
  is out of scope for this case study; challans serve as the source
  document accounts would reconcile against).
- A confirmed challan cannot be edited or auto-reversed — cancelling a
  confirmed challan is intentionally blocked; reversing stock for a
  confirmed challan is meant to go through a manual stock-in movement
  with a reason, so there's always an audit trail.
- SKU and challan number are unique; customer mobile numbers are not
  enforced unique (a customer can call from multiple numbers over time).

## Bonus items not included

Docker Compose is provided for local Postgres only (not a full app
Dockerfile), and there's no CI/CD pipeline, PDF export, or S3 image
upload in this pass — flagged here rather than left silently missing.
