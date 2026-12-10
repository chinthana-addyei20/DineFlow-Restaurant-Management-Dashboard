# DineFlow – Restaurant Management Dashboard

A full-stack web app for restaurant staff to sign up, log in and manage customers and their orders.

## Live Demo

**Deployed Application:** https://dine-flow-restaurant-management-dashboard-qhzf80a8c.vercel.app/

**Demo Login:**
- Email: `demo@dineflow.test`
- Password: `Demo@1234`



**Tech stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS · Next.js API routes · PostgreSQL · Prisma 7 · bcrypt (native `bcrypt` package) · JWT in HTTP-only cookies (`jose`) · Zod validation · Vitest

## Features

| Area | What it does |
|---|---|
| Authentication | Signup and login with validation, bcrypt password hashing, duplicate-email detection, JWT in an HTTP-only cookie, logout |
| Protected dashboard | `/dashboard` is blocked without a valid login (middleware + server check + API checks) |
| Summary cards | Total Orders, Pending Orders, Delivered Orders, Total Customers. All counted live from PostgreSQL |
| Search | Search customers by name (case-insensitive) or phone number (spaces and `+91` allowed) |
| Status filters | All / Pending / Delivered / Cancelled buttons |
| Date filter | "From" and "To" order dates with a "Clear dates" button; works together with search and status (see [Date filter](#date-filter)) |
| Customer list | Name, contact, order count, last order, pagination (10 per page) |
| Customer details | Profile, order statistics and full order history |
| Responsive | Desktop sidebar, mobile drawer (keyboard accessible), table → card layout on phones |
| Home button | A **Home** button in the dashboard header (sidebar top on desktop, top bar on tablet/phone) signs the user out through the existing logout flow and returns to the login page |
| Seed data | 18 dummy customers (3 with zero orders) and 42 dummy orders |

## Project structure

```
dineflow/
├─ prisma/
│  ├─ schema.prisma            Database models (User, Customer, Order)
│  ├─ migrations/              SQL that creates the tables
│  └─ seed.ts                  Dummy data script
├─ prisma.config.ts            Prisma 7 configuration (reads DATABASE_URL)
├─ src/
│  ├─ middleware.ts            Blocks /dashboard when logged out
│  ├─ app/
│  │  ├─ login/ signup/        Auth pages
│  │  ├─ dashboard/            Dashboard + customer detail pages
│  │  └─ api/                  Backend routes (see "API reference")
│  ├─ components/              UI components (incl. DateRangeFilter)
│  ├─ hooks/                   useDebounce
│  └─ lib/                     validation, search, dates, auth (JWT), password, prisma client, formatting
├─ tests/                      Vitest tests
├─ docs/ASSESSMENT.md          Assessment documentation (Parts A–E, with two Mermaid flow diagrams)
├─ .env.example                Template for your .env
└─ package.json
```

## Prerequisites (Windows)

1. **Node.js 20.19 or newer** (LTS recommended): https://nodejs.org . Check with `node -v` in a terminal.
2. **PostgreSQL 15 or 16**: https://www.postgresql.org/download/windows/ . During install, **remember the password** you set for the `postgres` user. Keep the default port `5432`.
3. **VS Code** (optional) and **Git** (optional).

> Run all commands below in the **VS Code terminal** (Terminal → New Terminal) opened in the project folder, or in PowerShell / Command Prompt after `cd`-ing into the `dineflow` folder.

## Setup (step by step)

### 1. Open the project folder
```powershell
cd path\to\dineflow
```

### 2. Create the database
Open **SQL Shell (psql)** from the Start menu (press Enter for the defaults, then type your `postgres` password) and run:
```sql
CREATE DATABASE dineflow;
\q
```
(Alternatively, in pgAdmin: right-click *Databases* → *Create* → *Database…* → name it `dineflow`.)

### 3. Configure environment variables
Copy the example file to `.env`:

- **PowerShell / VS Code terminal:** `Copy-Item .env.example .env`
- **Command Prompt:** `copy .env.example .env`

Open `.env` and edit:

```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/dineflow?schema=public"
JWT_SECRET="a-long-random-string-of-at-least-32-characters"
```

- Replace `YOUR_PASSWORD` with your PostgreSQL password. If it contains special characters, URL-encode them (`@` → `%40`, `#` → `%23`, `/` → `%2F`).
- Generate a strong `JWT_SECRET` by running:
  ```powershell
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```
  and pasting the output.

> `.env` is in `.gitignore`. Never commit it.

### 4. Install dependencies
```powershell
npm install
```
This also runs `prisma generate` automatically (creates the database client).

### 5. Run the migration (creates the tables)
```powershell
npm run db:migrate
```

### 6. Seed the dummy data
```powershell
npm run db:seed
```
Expected output: `Seeded 18 customers (3 with no orders) and 42 orders.`
You can run this again at any time to reset customers and orders to the original dummy data.

### 7. Start the app
```powershell
npm run dev
```
Open **http://localhost:3000**.

- Log in with the demo account: **demo@dineflow.test** / **Demo@1234**
- or create your own account on the Signup page.

## Running the tests
```powershell
npm test
```
There are two kinds of tests:

1. **Unit tests (no database needed):** signup/login validation, password rules (including the bcrypt 72-byte limit), search-term handling, the database filter that is built from search + status + dates, date validation (invalid dates, start after end, IST day boundaries), query-parameter validation, JWT signing/verification (tampered, expired, wrong secret, wrong algorithm), password hashing, redirect safety, formatting helpers and the date filter component.
2. **API tests against PostgreSQL (`tests/customers-api.test.ts`):** they call the real `GET /api/customers` handler with real Prisma queries to check start date, end date, date ranges, search + status + date combinations, customers with no orders, empty results and invalid dates. They use the database in your `.env`, but only create and delete their own clearly marked fixture rows (emails ending in `@datefilter-test.invalid`, all dated 2020), so your seed data is never changed. **If the database is not reachable, these tests are skipped** and a warning is printed. Vitest shows them as "skipped", so make sure PostgreSQL is running and migrated if you want them to run.

Other checks:
```powershell
npm run typecheck     # TypeScript check
npm run build         # production build
npm start             # run the production build (after npm run build)
```
> If you run `npm start` over plain `http://` on a non-localhost address, add `COOKIE_SECURE="false"` to `.env`, otherwise the browser will not keep the login cookie (cookies are `Secure` in production).

## Useful scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server (http://localhost:3000) |
| `npm run build` / `npm start` | Production build / run it |
| `npm test` | Run Vitest tests once |
| `npm run test:watch` | Re-run tests on file changes |
| `npm run typecheck` | TypeScript check |
| `npm run db:migrate` | Apply migrations (create tables) |
| `npm run db:migrate:dev` | Use this after you change `schema.prisma` (creates a new migration) |
| `npm run db:seed` | Load dummy data |
| `npm run db:studio` | Browse the database in the browser |

## API reference

All routes return JSON. Routes marked 🔒 need the login cookie (otherwise `401`).

| Method & path | Purpose | Notes |
|---|---|---|
| `POST /api/auth/signup` | Create account and log in | Body `{name, email, password}` → `201`; `400` validation; `409` email already used |
| `POST /api/auth/login` | Log in | Body `{email, password}` → `200` + cookie; `401` for wrong email **or** password |
| `POST /api/auth/logout` | Log out | Clears the cookie |
| `GET /api/auth/me` 🔒 | Current user | |
| `GET /api/dashboard/summary` 🔒 | `{totalOrders, pendingOrders, deliveredOrders, totalCustomers}` | Live DB counts |
| `GET /api/customers` 🔒 | Customer list | Query: `q` (name/phone), `status` (`ALL`/`PENDING`/`DELIVERED`/`CANCELLED`), `startDate`, `endDate` (`YYYY-MM-DD`, inclusive, order creation date), `page`, `pageSize` (max 50). `400` with a `fields` object for invalid values |
| `GET /api/customers/:id` 🔒 | Profile, stats, order history | `400` bad id, `404` not found |

## Date filter

On the dashboard, under the status buttons, there is an **Order date** filter with a **From** date, a **To** date and a **Clear dates** button. You can use just one of the two dates, or both.

**How it works**

| Rule | Behaviour |
|---|---|
| Which date is used | The **order creation date** (`createdAt` of each order) |
| Inclusive | `From` includes the whole start day and `To` includes the whole end day (up to 23:59:59) |
| Time zone | A "day" is a calendar day in **India time (IST, UTC+05:30)**, the same time zone the dashboard uses to show dates |
| Who is listed | A customer is listed if **at least one** of their orders matches the date range. They are listed once, however many orders match |
| With search | Search (name or phone) and dates must both match |
| With status | The status and the dates must match the **same order**. Example: *Pending* + *1 Jan to 31 Jan* means "has a pending order placed in January" |
| Order count / last order | Always the customer's **overall** totals. The date filter only decides who is listed. A note above the table says so |
| Summary cards | The four cards always show overall totals (they are not affected by search, status or dates) |
| Customers with no orders | Never match a date filter (they have no orders to match) |
| Invalid input | The browser shows a message and does not call the API when the date range is invalid. The API itself returns `400` for a malformed or non-existent date (for example `2026-02-30`), dates outside 1970–2100, or a start date later than the end date. Empty values mean "no filter". A single-day range (`From` = `To`) is valid |

**Try it in the browser:** pick a *From* date a few days ago, leave *To* empty, and the list shrinks to customers with a recent order. Then click *Pending* to narrow it further, type part of a name, and use *Clear dates* to remove only the date filter.

**Try it on the API** (while logged in, the browser sends the cookie automatically; with a tool such as `curl` you need the cookie from `/api/auth/login`):
```
GET /api/customers?startDate=2026-12-01&endDate=2026-12-09
GET /api/customers?status=PENDING&q=priya&startDate=2026-12-01
GET /api/customers?startDate=2026-12-09&endDate=2026-12-01   ->  400 "End date must be on or after the start date."
```
(The seed data creates orders over the 60 days before you run `npm run db:seed`, so pick dates within that period.)

## Design decisions 

- **Status filter meaning:** a status button shows customers who have **at least one order** with that status. The "Orders" and "Last order" columns always show the customer's overall totals.
- **Date + status are checked on the same order:** the database query is one `orders: { some: { status, createdAt: { gte, lt } } }` condition (a single `EXISTS` in SQL), so a pending order in March does not accidentally match a January filter.
- **Inclusive end date with an exclusive upper bound:** the query uses `createdAt < start of the day after the end date`, which includes every moment of the end day without rounding problems at 23:59:59.
- **Native `bcrypt` package:** bcrypt hashing with cost factor 12 and a random salt per password, using the native `bcrypt` npm package with `@types/bcrypt` for TypeScript types. It ships prebuilt binaries for Windows (x64 and ARM64), macOS and Linux, so `npm install` normally needs no C++ build tools. If your Node.js version has no matching prebuilt binary, see Troubleshooting.
- **JWT in an HTTP-only cookie:** JavaScript in the browser cannot read the cookie, which protects the token from XSS theft. `SameSite=Lax` protects against CSRF. The token lasts 7 days.
- **Same login error for wrong email and wrong password:** prevents attackers from discovering which emails are registered.
- **Prisma 7:** uses the `@prisma/adapter-pg` driver adapter and a `prisma.config.ts` file (this is how Prisma 7 works; older tutorials show Prisma 5/6).
- **Validation in two places:** the same Zod schemas run in the browser (fast feedback) and on the server (real security).
- **Currency** is shown in INR (₹). No payment features exist, and the seed data is entirely fictional.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Authentication failed` / `P1000` | The password in `DATABASE_URL` is wrong. Fix `.env`. |
| `Can't reach database server` / `P1001` | PostgreSQL is not running. Press Win+R → `services.msc` → start **postgresql-x64-16** (or similar). |
| `database "dineflow" does not exist` | Do step 2 again. |
| `JWT_SECRET is missing or shorter than 32 characters` | Set `JWT_SECRET` in `.env`, then restart `npm run dev`. |
| `DATABASE_URL is not set` | `.env` is missing. Do step 3 (the file must be named exactly `.env`). |
| `npm run db:migrate` fails for any reason | Run `npx prisma db push` instead. It creates the same tables directly from `schema.prisma`. Then continue with step 6. |
| PowerShell says "running scripts is disabled" | Run once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or use Command Prompt. |
| `EPERM` error during `prisma generate` | Stop the dev server (Ctrl+C) and run the command again. |
| `npm install` fails while installing `bcrypt` (no prebuilt binary for your Node.js version) | Use an LTS Node.js release (20.19+ or 22), delete `node_modules`, and run `npm install` again. Only if it still fails, install the "Desktop development with C++" workload from Visual Studio Build Tools and Python 3, then retry. |
| Port 3000 already in use | `npm run dev -- -p 3001` and open http://localhost:3001 |
| Changed `.env` but nothing changed | Stop the dev server (Ctrl+C) and run `npm run dev` again. |
| Date filter shows "No customers found" | No customer has an order in that range. Click *Clear dates*, or choose dates within the 60 days before you ran `npm run db:seed`. |
| The `customers-api` tests show as "skipped" | PostgreSQL is not reachable with the `DATABASE_URL` in `.env` (or `npm run db:migrate` was not run). Fix that and run `npm test` again. |

## Security notes

- Passwords are hashed with bcrypt and never stored or returned in plain text.
- All database access goes through Prisma (parameterised queries), so search text cannot inject SQL.
- Protected routes are checked in three places: middleware, the dashboard layout, and every API route.
- Not included (listed as future work in `docs/ASSESSMENT.md`): login rate limiting, email verification, password reset, role-based access.
