# DineFlow – Assessment Documentation

DineFlow is a restaurant management dashboard: staff sign up and log in, see four summary numbers, search and filter customers, and open a customer to read their order history.

**How to read this document.** Statements about behaviour describe the code in this repository (file names are given so you can check them). Statements about testing say whether something was actually executed; anything that was not executed is marked as such in [Part E](#part-e--self-testing).

| Part | Topic |
|---|---|
| [A](#part-a--problem-understanding) | Problem understanding |
| [B](#part-b--system-and-flow-understanding) | System and flow understanding (two Mermaid flow diagrams) |
| [C](#part-c--design-and-architecture) | Design and architecture |
| [D](#part-d--implementation) | Implementation |
| [E](#part-e--self-testing) | Self-testing |

---

## PART A – Problem Understanding

### A1. What is a food delivery application?

A food delivery application connects people who want food with the restaurants that prepare it, and usually with riders who carry it to the customer. A typical order goes through these steps:

1. The customer browses a menu and places an order.
2. The restaurant accepts the order and prepares it.
3. A rider collects the order and delivers it.
4. The order is marked as completed (or cancelled if something goes wrong).

Every order therefore has a **status** that changes over time, and the restaurant needs to keep track of many orders and many customers at once.

**Where DineFlow fits.** DineFlow is the restaurant's internal back-office dashboard, not the customer-facing ordering app. It has no menu, cart, payment, or rider tracking. It shows customers and their orders that already exist in the database. In this project the orders come from the seed script (`prisma/seed.ts`); there is no screen for creating or editing orders or customers, and no screen for changing an order's status.

### A2. Users: customers, restaurant staff, delivery riders and admins

| Role | What they do in a food delivery application | In DineFlow |
|---|---|---|
| **Customers** | Browse, order, pay and wait for delivery | Stored as `Customer` records (name, phone, email, address). They do **not** log in and have no screens. |
| **Restaurant staff** | Manage incoming orders and look up customers | The only people who log in (`User` table). This dashboard is built for them. Every logged-in user sees all customers. |
| **Delivery riders** | Collect and deliver orders | Not modelled: no rider table, login or screen. "Delivered" exists only as an order status value. |
| **Admins** | Manage restaurants, staff accounts and settings | Not implemented. There are no roles, so every logged-in user has the same access. |

### A3. Why restaurants need an internal dashboard

- **One place for the current picture.** Staff can see at a glance how many orders exist, how many are still pending and how many were delivered, instead of counting by hand or in separate spreadsheets.
- **Quick customer lookup.** When a customer phones or arrives, staff can find them by name or phone number in seconds.
- **Order history for follow-up.** Seeing a customer's earlier orders and their statuses helps with questions such as "what did I order last time?" or "why was my order cancelled?".
- **Filtering by status and date.** Staff can narrow the list to, for example, customers who have a cancelled order in a given week.
- **Protected customer data.** Names, phone numbers and addresses sit behind a login instead of being shared in files or chats.
- **Use on any device.** Restaurant staff are often on a phone or tablet rather than at a desk, so the dashboard is responsive (see C3).

### A4. Customer, order, order status and summary metrics

**Customer** (`Customer` table): a person who orders from the restaurant. Fields: name, phone (unique), email (unique), optional address, created date. A customer may have zero orders.

**Order** (`Order` table): one purchase by one customer. Fields: order number (for example `DF-1001`, unique), status, total amount (decimal, INR), items summary (text), created date, and the customer it belongs to.

**Order status** (`OrderStatus` enum). DineFlow keeps three statuses to stay simple:

| Status | Meaning in DineFlow |
|---|---|
| `PENDING` | The order exists and has not been delivered or cancelled yet |
| `DELIVERED` | The order was completed |
| `CANCELLED` | The order was cancelled |

A real delivery platform would have more steps (accepted, preparing, out for delivery, and so on). Those are not modelled here.

**Summary metrics** (the four cards at the top of the dashboard, calculated in C7):

| Card | Meaning |
|---|---|
| Total Orders | All orders in the database, including cancelled ones |
| Pending Orders | Orders with status `PENDING` |
| Delivered Orders | Orders with status `DELIVERED` |
| Total Customers | All customers, including those with no orders |

**Per-customer metrics** shown in the list and on the details page: order count, last order (date and status), and on the details page also the pending, delivered and cancelled counts and *Total spent*. Total spent adds up **delivered orders only**, because pending and cancelled orders have not produced money yet (`src/app/api/customers/[id]/route.ts`).

### A5. What staff should see on the dashboard

| Staff question | Where DineFlow answers it |
|---|---|
| How many orders do we have, and how many are waiting? | The Total Orders, Pending Orders and Delivered Orders cards |
| How many customers do we have? | The Total Customers card |
| Where is this customer's phone number? | Search box (name or phone) → customer list |
| Who has a pending order? Who has a cancelled one? | Status tabs: All, Pending, Delivered, Cancelled |
| Who ordered within a certain period? | "Order date" filter (From, To, Clear dates) |
| When did this customer last order, and was it delivered? | "Last order" column in the customer list |
| What has this customer ordered before, and how much have they spent? | Customer details page: profile, five statistics and the full order history |

The dashboard also tells staff what is happening: loading placeholders while data loads, a "No customers found" message when nothing matches, and an error message with a **Retry** button when a request fails.

---

## PART B – System and Flow Understanding

### B1. Login/signup to dashboard flow

```mermaid
flowchart TD
    A["Visitor opens /dashboard"] --> B{"Valid session cookie? (middleware)"}
    B -- "Yes" --> H["Dashboard loads"]
    B -- "No" --> C["Redirect to /login with a next= path"]
    C --> D{"Has an account?"}
    D -- "No" --> S1["Signup form: name, email, password, confirm password"]
    D -- "Yes" --> L1["Login form: email, password"]

    S1 --> V1{"Browser validation passes?"}
    L1 --> V1
    V1 -- "No" --> E1["Field errors shown, nothing is sent"]
    E1 -. "user corrects the form" .-> D
    V1 -- "Yes" --> P{"Signup or login?"}
    P -- "Signup" --> A1["POST /api/auth/signup"]
    P -- "Login" --> A2["POST /api/auth/login"]
    A1 --> V2{"Server validation passes? (same Zod rules)"}
    A2 --> V2
    V2 -- "No" --> E2["400: field errors shown under the inputs"]
    V2 -- "Yes, signup" --> U1{"Email already registered?"}
    V2 -- "Yes, login" --> U2{"User found and password matches?"}
    U1 -- "Yes" --> E3["409: An account with this email already exists"]
    U1 -- "No" --> U3["Hash password with bcrypt and create the User row"]
    U2 -- "No" --> E4["401: Invalid email or password."]
    U2 -- "Yes" --> T["Sign a JWT and set it in an HTTP-only cookie"]
    U3 --> T
    T --> R["Browser goes to /dashboard (login: to a safe next path if given)"]
    R --> H
    H --> X["Log out: POST /api/auth/logout clears the cookie"]
    X --> C
```

How the flow works, step by step:

1. `/` simply redirects to `/dashboard` (`src/app/page.tsx`). The middleware (`src/middleware.ts`) checks the session cookie before any `/dashboard` page is shown. Without a valid cookie the visitor is sent to `/login?next=<the page they wanted>`.
2. The signup and login forms (`src/app/signup/page.tsx`, `src/app/login/page.tsx`) validate in the browser first. Only valid data is sent to the API.
3. The API validates again, because the browser can be bypassed (B3). Signup checks for a duplicate email, hashes the password and creates the user. Login looks the user up and compares the password hash.
4. On success the API signs a JWT and sets it as an HTTP-only cookie (C6). **Signup also logs the user in**, so after signup the browser goes straight to `/dashboard`. After login it goes to the `next` path if it is a safe in-site path, otherwise to `/dashboard`.
5. A logged-in user who opens `/login` or `/signup` is redirected to the dashboard by the middleware.
6. **Log out** (sidebar button) calls `POST /api/auth/logout`, which clears the cookie, then goes to `/login`.

### B2. Search, filter, tabs and customer details flow

```mermaid
flowchart TD
    A["Dashboard page opens"] --> B["GET /api/dashboard/summary"]
    A --> C["GET /api/customers (page 1, 10 per page)"]
    B --> B1{"Valid cookie?"}
    B1 -- "No" --> U["401: browser goes to /login"]
    B1 -- "Yes" --> B2["Count orders and customers in PostgreSQL"]
    B2 --> B3["Four summary cards shown"]

    C --> C1{"Valid cookie?"}
    C1 -- "No" --> U
    C1 -- "Yes" --> C2{"Query parameters valid?"}
    C2 -- "No" --> C3["400: field message shown with a Retry button"]
    C2 -- "Yes" --> C4["Build filter: name or phone match AND one order matching status and dates"]
    C4 --> C5["Prisma: count plus page of customers with order count and latest order"]
    C5 --> C6{"Any customers returned?"}
    C6 -- "No" --> C7["No customers found panel, with Clear search and filters when a filter is active"]
    C6 -- "Yes" --> C8["Table on tablet and desktop, cards on phones, plus pagination"]

    C8 --> D["Staff types in search, clicks a status tab or picks dates"]
    D --> D1{"Date range valid in the browser?"}
    D1 -- "No" --> D2["Date message shown, request not sent"]
    D1 -- "Yes" --> D3["Search waits 300 ms, dates 400 ms, tabs apply at once; page resets to 1"]
    D3 --> C

    C8 --> F["Staff opens a customer: View link or card"]
    F --> G["GET /api/customers/:id"]
    G --> G0{"Valid cookie?"}
    G0 -- "No" --> U
    G0 -- "Yes" --> G1{"Valid id?"}
    G1 -- "No" --> G2["400: Customer not found page"]
    G1 -- "Yes" --> G3{"Customer exists?"}
    G3 -- "No" --> G4["404: Customer not found page"]
    G3 -- "Yes" --> G5["Profile, five statistics and order history, newest first"]
    G5 --> G6["Back to customers link returns to the dashboard"]
    G6 --> A
```

How the rules combine:

| Control | What it does |
|---|---|
| **Search** | Matches the customer name (case-insensitive, partial match). If the text looks like a phone number (digits, spaces, `+`, `-`, brackets) it also matches the phone column; a leading country code such as `+91` is handled by also trying the last 10 digits. Extra spaces are collapsed and the text is limited to 100 characters (`src/lib/search.ts`). |
| **Tabs (All, Pending, Delivered, Cancelled)** | Show customers who have **at least one order** with that status. |
| **Order date (From, To)** | Show customers who have at least one order created inside the range. Both dates are inclusive and each calendar day is read in IST (UTC+05:30) (`src/lib/dates.ts`). |
| **Combining filters** | Search, status and dates are joined with AND. When a status and dates are both chosen, **one single order** must satisfy both (one `orders: { some: ... }` condition), so a pending order in March does not match a January filter just because the customer has some other January order. |
| **What does not change** | The four summary cards are overall totals and ignore the filters. The "Orders" and "Last order" columns always show each customer's overall figures, not only the matching orders. A note under the filters says so. |
| **Pagination** | 10 customers per page, ordered by name. Changing the search, status or dates returns to page 1. |
| **Request handling** | Search is debounced by 300 ms and dates by 400 ms, so typing does not send a request per key press. A newer request cancels an older one (`AbortController`), so results cannot arrive out of order. An invalid date range is shown as a message and no request is sent. |
| **Customer details** | The *View* link (table) or the whole card (phone) opens `/dashboard/customers/:id`. The page shows the profile, five statistics and the order history, newest first. An invalid or unknown id shows a "Customer not found" page. |

The filter state lives in the page's React state, not in the URL, so using *Back to customers* from the details page shows the list with default filters.

### B3. Validation

The same Zod schemas (`src/lib/validation.ts`) are used in the browser forms and in the API routes. The browser gives quick feedback; the server is the real protection.

| Input | Rules | Example messages |
|---|---|---|
| Signup name | Required, trimmed, 2–60 characters, letters (any language), spaces, dots, apostrophes and hyphens only, must start with a letter | "Name must be at least 2 characters"; "Name can only contain letters, spaces, dots, apostrophes and hyphens" |
| Email (signup and login) | Required, trimmed, converted to lower case, at most 254 characters, valid email format | "Email is required"; "Enter a valid email address" |
| Signup password | At least 8 characters, at least one letter, at least one number, at most 72 **bytes** (the bcrypt limit; emoji and some letters use more than one byte) | "Password must be at least 8 characters"; "Password must include at least one letter"; "Password must include at least one number"; "Password is too long (maximum 72 characters)" |
| Signup confirm password | Must match the password. **Browser only**; the API does not receive it | "Passwords do not match" |
| Login password | Only checks that something was typed (1–200 characters). Strength rules apply at signup | "Password is required" |
| Customer list query | `q` up to 100 characters; `status` must be one of `ALL`, `PENDING`, `DELIVERED`, `CANCELLED` (exact upper case); `page` 1–100000; `pageSize` 1–50; dates described below | "Search text must be 100 characters or fewer" |
| Dates (`startDate`, `endDate`) | `YYYY-MM-DD`, a real calendar date (so `2026-02-30` is rejected), year 1970–2100, start not after end. Empty values mean "no filter" | "Enter a valid start date (YYYY-MM-DD, between 1970 and 2100)."; "End date must be on or after the start date." |
| Customer id | Positive whole number up to 2147483647 | "Customer id must be a positive whole number." |

Invalid input returns HTTP `400` with `{ "error": "...", "fields": { "fieldName": "message" } }`, and the forms show each message under its field. A request body that is not valid JSON returns `400` "Request body must be valid JSON."

### B4. Authentication and sessions

- **Passwords** are never stored in plain text. They are hashed with the native `bcrypt` package (cost factor 12, a random salt per password) in `src/lib/password.ts`.
- **Login** creates a **JWT** and puts it in an **HTTP-only cookie** named `dineflow_session` (details in C6). The cookie is the session: there is no session table in the database.
- **Where the cookie is checked.** Three layers check it independently:
  1. `src/middleware.ts` before any `/dashboard` page is served (and to redirect logged-in users away from `/login` and `/signup`);
  2. `src/app/dashboard/layout.tsx` on the server, as a second line of defence;
  3. `getSession()` at the start of every protected API route, which returns `401` if the cookie is missing, tampered with, expired, signed with another secret or signed with another algorithm.
- **Expiry.** A token lasts 7 days. An expired or invalid cookie counts as "logged out": the middleware removes it and redirects to `/login`; an API call returns `401`, and the browser helper (`src/lib/api.ts`) then sends the user to `/login`.
- **Logout** overwrites the cookie with an empty one that expires immediately.
- **Setup requirement.** `JWT_SECRET` must be at least 32 characters; otherwise signing and verifying throw a clear error (`src/lib/auth.ts`).

### B5. Login error handling

| Situation | Response | What the user sees |
|---|---|---|
| Empty or badly formatted email, or empty password | No request is sent | Message under the field |
| Same checks bypassed (request sent directly to the API) | `400` with `fields` | Message under the field |
| Email that is not registered | `401` "Invalid email or password." | Red alert box above the form |
| Wrong password for a registered email | `401` "Invalid email or password." (the same text) | Red alert box above the form |
| Request body is not valid JSON | `400` "Request body must be valid JSON." | Red alert box |
| Database or other server error | `500` "Something went wrong. Please try again." (details are written only to the server log) | Red alert box |
| Server cannot be reached | Browser helper creates "Cannot reach the server. Check your connection and try again." | Red alert box |
| Session expires while using the dashboard | `401` from an API call | Browser goes to `/login` |
| Expired or tampered cookie when opening a page | Middleware removes the cookie | Redirect to `/login?next=...` |

Two details protect against account guessing: a wrong email and a wrong password give the **same message**, and when the email does not exist the server still compares the password against a dummy bcrypt hash, so the response time does not reveal which emails are registered (`src/lib/password.ts`). Signup shows a duplicate email (`409`) under the email field.

---

## PART C – Design and Architecture

### C1. Technology stack and reasons for choosing it

| Layer | Technology | Why it was chosen |
|---|---|---|
| Web framework | **Next.js 15** (App Router) with **React 19** | One project holds the pages and the backend API routes, so there is a single thing to run and deploy |
| Language | **TypeScript** | Catches mistakes such as a wrong field name before the code runs; Prisma generates matching types |
| Styling | **Tailwind CSS 3** | Fast, consistent styling and simple responsive breakpoints |
| Database | **PostgreSQL** | A relational database fits "a customer has many orders", and gives unique constraints, foreign keys and an enum type |
| Database access | **Prisma 7** with `@prisma/adapter-pg` and `pg` | Type-safe queries, migrations, parameterised queries (protection from SQL injection) |
| Password hashing | **`bcrypt`** (native package, with `@types/bcrypt`) | A slow, salted hash designed for passwords |
| Sessions | **JWT** via **`jose`**, stored in an HTTP-only cookie | Stateless login that browser JavaScript cannot read; `jose` also runs in the Edge runtime used by the middleware |
| Validation | **Zod 3** | One set of rules shared by the browser and the server |
| Tests | **Vitest 3** | Fast, TypeScript-friendly test runner |

Runtime requirement: Node.js 20.19 or newer (`engines` in `package.json`).

### C2. UI/UX design decisions

- **Summary first, details below.** The dashboard opens with four cards, then the customer section, so the most common question ("how are we doing?") is answered without scrolling or clicking.
- **One control for each job.** One search box, one row of status tabs, one date range with a **Clear dates** button. Tabs are real buttons with `aria-pressed`, and the active one is filled.
- **The page explains itself.** A sentence under the filters states which filters are active and reminds staff that order count and last order are overall totals (`describeFilters` in `src/lib/dates.ts`).
- **Status is never shown by colour alone.** Badges combine a colour (amber, green, red) with a text label (`src/components/StatusBadge.tsx`).
- **Every state has a screen.** Loading placeholders, "No customers found" (with a *Clear search and filters* button when a filter is active), "There are no customers yet." when the database is empty, "Choose a valid date range", an error message with *Retry*, and a friendly "Customer not found" page.
- **Forms.** Labels are always visible, the signup password field has a hint ("At least 8 characters, with a letter and a number."), errors appear under the field with a red border, buttons show "Logging in…" while submitting, and a failed request is shown in an alert box.
- **Familiar formats.** Amounts in INR (`₹`, Indian digit grouping), dates in `dd Mon yyyy` in IST, phone numbers as `+91 xxxxx xxxxx` when they have 10 digits.
- **Keyboard and screen-reader support built into the code.** Visible focus ring on all interactive elements (`src/app/globals.css`); labelled inputs and `aria-live` results; screen-reader table captions and column headers; the mobile menu is a dialog that closes with `Esc`, keeps `Tab` focus inside while open and returns focus to the menu button; animations are shortened when the user prefers reduced motion. These features were written in; the pages have **not** been audited with an accessibility tool or a screen reader (see Part E).
- **Text size on phones.** Inputs use 16 px text below the `sm` breakpoint and 14 px from `sm` up (`text-base sm:text-sm`).
- **Look.** An orange accent on warm neutral (stone) colours and an off-white page background (`tailwind.config.ts`, `src/app/globals.css`), using the system font stack.

### C3. Responsive design: desktop, tablet and mobile

The project uses Tailwind's default breakpoints (`sm` 640 px, `md` 768 px, `lg` 1024 px, `xl` 1280 px). In this document, **phone** means below 768 px, **tablet** means 768–1023 px and **desktop** means 1024 px and wider, which are the points where the layout actually changes.

| Area | Phone (below 768 px) | Tablet (768–1023 px) | Desktop (1024 px and up) |
|---|---|---|---|
| Navigation | Top bar with logo and a menu button that opens a slide-in drawer | Same top bar and drawer | Fixed 16 rem sidebar (Dashboard, Customers, user, Log out); no top bar |
| Summary cards | 1 column below 640 px, 2 columns from 640 px | 2 columns | 2 columns from 1024 px, **4 columns from 1280 px** |
| Customer list | Cards (name, orders, phone, email, last order) | Table (Customer, Contact, Orders, Last order, View) | Table |
| Status tabs | One row that scrolls sideways if the tabs do not fit | Same | Same |
| Order date filter | Stacked full-width controls below 640 px; one row (From, To, Clear) from 640 px | One row | One row |
| Customer details | Stat cards 2 columns (3 from 640 px); profile fields stacked below 640 px, 3 columns from 640 px; order history as cards | Stat cards 3 columns; order history as a table | Stat cards 5 columns |
| Login/signup | Single column with the logo above the form | Same | Two columns: orange brand panel plus form (from 1024 px) |

The main content area is centred with a maximum width of `max-w-6xl`, and the viewport meta tag is set (`width=device-width`, `src/app/layout.tsx`).

### C4. Database models and relationships

There are three tables (`prisma/schema.prisma`, created by `prisma/migrations/20260101000000_init/migration.sql`).

**User** – restaurant staff accounts

| Column | Type | Notes |
|---|---|---|
| id | serial, primary key | |
| name | text | |
| email | text, **unique** | stored in lower case |
| passwordHash | text | bcrypt hash, never the password |
| createdAt | timestamp | default now |

**Customer**

| Column | Type | Notes |
|---|---|---|
| id | serial, primary key | |
| name | text | regular index (`Customer_name_idx`) |
| phone | text, **unique** | |
| email | text, **unique** | |
| address | text, optional | |
| createdAt | timestamp | default now |

**Order**

| Column | Type | Notes |
|---|---|---|
| id | serial, primary key | |
| orderNumber | text, **unique** | for example `DF-1001` |
| status | enum `PENDING` / `DELIVERED` / `CANCELLED` | default `PENDING`, indexed |
| totalAmount | decimal(10,2) | exact money values, no floating-point error |
| itemsSummary | text | |
| createdAt | timestamp | default now, indexed (used by the date filter) |
| customerId | integer, foreign key to `Customer.id` | required, indexed, `ON DELETE CASCADE` |

**Relationships**

```
Customer 1 ────────< Order      one customer has many orders (zero is allowed);
                                each order belongs to exactly one customer

User                            separate table: staff accounts only,
                                no relation to Customer or Order
```

- Deleting a customer deletes that customer's orders (`ON DELETE CASCADE`). The tests use this to clean up their own fixture rows.
- `User` and `Customer` are separate on purpose: staff log in, customers do not.

### C5. API endpoints

All endpoints return JSON. "Login required" means a valid session cookie; otherwise the response is `401` `{ "error": "You must be logged in." }`. Unexpected server errors return `500` with a short friendly message, and the details go only to the server log.

| Method and path | Login required | Purpose | Main responses |
|---|---|---|---|
| `POST /api/auth/signup` | No | Create a staff account and log in. Body `{ name, email, password }` | `201` `{ user }` and cookie; `400` field errors; `409` email already registered |
| `POST /api/auth/login` | No | Log in. Body `{ email, password }` | `200` `{ user }` and cookie; `400` field errors; `401` invalid email or password |
| `POST /api/auth/logout` | No | Clear the session cookie | `200` `{ ok: true }` |
| `GET /api/auth/me` | Yes | Current user | `200` `{ user: { id, name, email } }` |
| `GET /api/dashboard/summary` | Yes | The four summary numbers | `200` `{ totalOrders, pendingOrders, deliveredOrders, totalCustomers }` |
| `GET /api/customers` | Yes | Customer list. Query: `q`, `status`, `startDate`, `endDate`, `page`, `pageSize` | `200` `{ customers: [{ id, name, phone, email, orderCount, lastOrder }], pagination: { page, pageSize, total, totalPages } }`; `400` with `fields` for invalid values |
| `GET /api/customers/:id` | Yes | One customer with statistics and full order history (newest first) | `200` `{ customer, stats, orders }`; `400` invalid id; `404` not found |

There are no endpoints for creating or editing customers or orders.

### C6. JWT authentication using HTTP-only cookies

| Item | Value (`src/lib/auth.ts`) |
|---|---|
| Cookie name | `dineflow_session` |
| Token | JWT signed with **HS256** using `JWT_SECRET` (at least 32 characters) |
| Claims | `sub` (user id), `email`, `name`, issued-at, expiry. No password or hash |
| Lifetime | 7 days (cookie `maxAge` and token expiry) |
| `HttpOnly` | Yes: JavaScript in the browser cannot read the cookie, which protects the token from theft through XSS |
| `SameSite` | `Lax`: the cookie is not sent on cross-site POST requests, which protects against CSRF |
| `Secure` | On in production builds (HTTPS only); can be switched off with `COOKIE_SECURE=false` when running `npm start` over plain `http://` |
| `Path` | `/` |
| Verification | Wrong signature, wrong algorithm, expired token or missing claims all give "not logged in". The algorithm is pinned to HS256 |
| Logout | Cookie is overwritten with an empty value and `maxAge: 0` |

Because the session is a stateless token, a token cannot be revoked on the server before it expires; logout removes it from the browser only. See C9.

### C7. How the four summary cards are calculated

`GET /api/dashboard/summary` (`src/app/api/dashboard/summary/route.ts`) runs four counts in parallel with `Promise.all` and returns them. They are counted live from PostgreSQL on every request (the route is `force-dynamic`, so nothing is cached).

| Card | Prisma call | SQL meaning |
|---|---|---|
| Total Orders | `prisma.order.count()` | Number of rows in `Order` |
| Pending Orders | `prisma.order.count({ where: { status: "PENDING" } })` | Rows with status `PENDING` |
| Delivered Orders | `prisma.order.count({ where: { status: "DELIVERED" } })` | Rows with status `DELIVERED` |
| Total Customers | `prisma.customer.count()` | Number of rows in `Customer` |

Notes:

- Pending plus Delivered does not have to equal Total Orders, because **cancelled orders are included in the total** but have no card of their own. For example, `GET /api/dashboard/summary` returned 42 total, 12 pending, 18 delivered and 18 customers after `npm run db:seed` (checked with `curl` on 9 December 2026); the other 12 orders are cancelled.
- Customers with no orders are included in Total Customers.
- The cards do not change when search, status or date filters are used.
- The numbers are displayed with Indian digit grouping (`toLocaleString("en-IN")`).

### C8. PostgreSQL and Prisma integration

1. **Schema.** `prisma/schema.prisma` defines the models and the `OrderStatus` enum. `prisma/migrations/20260101000000_init/migration.sql` is the SQL that creates the same tables, enum, indexes and foreign key.
2. **Configuration.** `.env` holds `DATABASE_URL` (a PostgreSQL connection string) and `JWT_SECRET`; `.env.example` is the template. `prisma.config.ts` (Prisma 7) points to the schema and the migrations folder and reads `DATABASE_URL`.
3. **Creating the tables.** `npm run db:migrate` runs `prisma migrate deploy`. `npm run db:seed` runs `prisma/seed.ts`.
4. **Generating the client.** `npm run db:generate` runs `prisma generate`; it also runs automatically after `npm install` (`postinstall`).
5. **Connecting.** `src/lib/prisma.ts` creates one `PrismaClient` with the `@prisma/adapter-pg` driver adapter. In development the client is kept on `globalThis`, so reloading files does not open a new connection pool each time.
6. **Querying.** API routes import `prisma` and use typed queries. All values are passed as parameters, never joined into SQL text.

| Need | Prisma usage | File |
|---|---|---|
| Summary counts | `order.count`, `customer.count` | `src/app/api/dashboard/summary/route.ts` |
| Customer list with filters | `customer.count` and `customer.findMany` with `where`, `orderBy`, `skip`, `take`, `_count: { orders }` and `orders` ordered by newest with `take: 1` | `src/app/api/customers/route.ts` |
| Search, status and date condition | `AND` of a name/phone `OR` and one `orders: { some: ... }` | `src/lib/search.ts`, `src/lib/dates.ts` |
| Customer details | `customer.findUnique` with `include: { orders }` | `src/app/api/customers/[id]/route.ts` |
| Signup | `user.findUnique`, `user.create`; the unique index makes a simultaneous duplicate fail with code `P2002`, which is returned as `409` | `src/app/api/auth/signup/route.ts` |
| Login | `user.findUnique` | `src/app/api/auth/login/route.ts` |

### C9. Technology trade-offs and known limitations

| Choice | Benefit | Cost or limitation |
|---|---|---|
| Next.js API routes instead of a separate backend | One project, one deployment, shared TypeScript types and validation | Frontend and backend scale together; a separate service would give a cleaner split for a larger team |
| Stateless JWT in a cookie instead of server-side sessions | No session table; simple to verify in the middleware | A token cannot be revoked before it expires (7 days), and logout only clears the browser's copy |
| HTTP-only cookie instead of `localStorage` | Token cannot be read by injected scripts | Cookies are sent automatically, so CSRF has to be considered; `SameSite=Lax` is used, but there is no separate CSRF token |
| Native `bcrypt` instead of `bcryptjs` | The assessment names `bcrypt`; hashing runs in native code | A native module needs a binary for the platform. The package ships prebuilt binaries for common Windows, macOS and Linux systems, and otherwise falls back to building from source (README → Troubleshooting) |
| Prisma instead of hand-written SQL | Type-safe queries, migrations, parameterised by default | An extra `generate` step, and Prisma 7 needs the driver adapter and `prisma.config.ts`; very specialised SQL would need raw queries |
| Name search with a partial match | Simple, finds names anywhere in the text | The regular index on `name` cannot fully serve a "contains" search, which is fine for this data size but would need a different index type for very large tables |
| Page numbers (`skip`/`take`) pagination | Easy to understand, supports "Page 2 of 5" | Gets slower for very large offsets |
| Data loaded in the browser with `fetch` and React state | Instant filter feedback, loading and error states | Filter state is not stored in the URL, so a filtered view cannot be bookmarked or shared |
| Fixed IST for calendar days | Matches what the dashboard displays (dates are shown in IST) | Not user-selectable |
| Three statuses and no order editing | Keeps the data model and screens focused | Staff cannot change an order's status or create orders in this version |
| Tailwind utility classes | Fast, consistent, responsive | Long class lists in components |

Not included in this version: login rate limiting or account lockout (so repeated password guessing is not blocked), email verification, password reset, roles (owner/staff/admin), order and customer editing, sorting options and CSV export, browser end-to-end tests, and deployment. These are the natural next steps.

---

## PART D – Implementation

### D1. Signup and login module

**What it does.** Staff create an account (name, email, password, confirm password) or log in with email and password. Passwords are validated and hashed, a JWT is created and placed in an HTTP-only cookie, and the user lands on the dashboard.

**How it is built.**

- **Pages (`src/app/signup/page.tsx`, `src/app/login/page.tsx`).** Client components with a form. On submit they validate with the shared Zod schema, show field errors, call the API through `apiRequest`, and then navigate. They use `AuthShell` (page layout) and `Field` (label, input, hint and error).
- **Signup route.** Validates the body, lower-cases the email, rejects a duplicate email with `409` (also when two signups race, through the database's unique constraint), hashes the password, creates the `User`, signs a session token and sets the cookie. Returns `201`.
- **Login route.** Validates the body, finds the user, compares the password with the stored hash and returns the same `401` for an unknown email and a wrong password. On success it sets the cookie.
- **Logout route** clears the cookie; **`/api/auth/me`** returns the current user from the cookie.
- **Route protection.** `src/middleware.ts` guards `/dashboard/*` and redirects logged-in users away from `/login` and `/signup`; the dashboard layout and each protected API route check the session again.
- **Safe redirect.** After login, the `next` path is only used if it stays inside the site (`safeRedirectPath` in `src/lib/format.ts`), which blocks `//evil.com`, full URLs and backslashes.
- **Database.** The `User` model (unique email, `passwordHash`). The seed script also creates a demo user (`demo@dineflow.test`) so the dashboard can be opened right after seeding.

### D2. Dashboard module and its features

The dashboard (`src/app/dashboard/page.tsx`) is shown inside `DashboardShell`, which provides the sidebar, the mobile drawer and the Log out button.

| Feature | Behaviour |
|---|---|
| Summary cards | Total Orders, Pending Orders, Delivered Orders, Total Customers, loaded from `/api/dashboard/summary`, with loading placeholders and a Retry button on error (`SummaryCards.tsx`) |
| Search | Name or phone, debounced, up to 100 characters |
| Status tabs | All, Pending, Delivered, Cancelled |
| Order date filter | From and To dates, Clear dates button, inline error for an invalid range (`DateRangeFilter.tsx`) |
| Filter note | One sentence saying which filters are active |
| Customer list | Name, contact, order count and last order with a status badge; a table from 768 px and cards below it (`CustomerList.tsx`) |
| Pagination | 10 per page, Previous and Next, "Showing x–y of n", "Page x of y" |
| Empty, loading and error states | "No customers found" with *Clear search and filters*, skeleton rows, error with *Retry* |
| Customer details | Profile (phone, email, address, customer since), five statistics (total, pending, delivered, cancelled, total spent) and the full order history (`src/app/dashboard/customers/[id]/page.tsx`) |
| Navigation | Sidebar or drawer with Dashboard and Customers links, the logged-in user's name and email, and Log out |

### D3. Important files

**Frontend**

| File | Purpose |
|---|---|
| `src/app/layout.tsx`, `src/app/globals.css`, `tailwind.config.ts` | Page shell, viewport, base styles, colours and fonts |
| `src/app/page.tsx` | Redirects `/` to `/dashboard` |
| `src/app/login/page.tsx`, `src/app/signup/page.tsx` | Login and signup forms |
| `src/app/dashboard/layout.tsx` | Server-side session check and the dashboard shell |
| `src/app/dashboard/page.tsx` | Dashboard: cards, search, tabs, date filter, list, pagination |
| `src/app/dashboard/customers/[id]/page.tsx` | Customer details and order history |
| `src/app/not-found.tsx` | "Page not found" page |
| `src/components/DashboardShell.tsx` | Sidebar, mobile drawer, logout |
| `src/components/SummaryCards.tsx`, `CustomerList.tsx`, `DateRangeFilter.tsx`, `StatusBadge.tsx` | Dashboard building blocks |
| `src/components/AuthShell.tsx`, `Field.tsx`, `Logo.tsx` | Auth page layout, form field, logo |
| `src/hooks/useDebounce.ts` | Delays search and date input |
| `src/lib/api.ts` | Browser `fetch` helper, error class and response types |
| `src/lib/format.ts` | Phone, date, currency, initials and safe-redirect helpers |

**Backend**

| File | Purpose |
|---|---|
| `src/middleware.ts` | Protects `/dashboard/*`; redirects logged-in users from `/login` and `/signup` |
| `src/app/api/auth/signup/route.ts`, `login/route.ts`, `logout/route.ts`, `me/route.ts` | Authentication endpoints |
| `src/app/api/dashboard/summary/route.ts` | Four summary counts |
| `src/app/api/customers/route.ts` | Customer list with search, status, dates and pagination |
| `src/app/api/customers/[id]/route.ts` | Customer details and statistics |
| `src/lib/validation.ts` | Zod schemas shared by browser and server |
| `src/lib/auth.ts` | JWT signing and verification, cookie name and options |
| `src/lib/session.ts` | `getSession()`, `unauthorized()` and `jsonError()` helpers |
| `src/lib/password.ts` | bcrypt hashing and comparison (including the dummy-hash comparison) |
| `src/lib/search.ts` | Search normalisation and the Prisma `where` filter |
| `src/lib/dates.ts` | Date validation, IST day boundaries and filter description |

**Database**

| File | Purpose |
|---|---|
| `prisma/schema.prisma` | Models `User`, `Customer`, `Order` and enum `OrderStatus` |
| `prisma/migrations/20260101000000_init/migration.sql` | SQL that creates the tables, indexes and foreign key |
| `prisma/seed.ts` | 18 customers (3 with no orders), 42 orders and a demo user |
| `prisma.config.ts` | Prisma 7 configuration (schema, migrations, `DATABASE_URL`) |
| `src/lib/prisma.ts` | Prisma client with the PostgreSQL adapter |
| `.env.example` | Template for `DATABASE_URL`, `JWT_SECRET` and `COOKIE_SECURE` |

---

## PART E – Self-testing

### E1. Automated tests

Run with `npm test` (Vitest). There are seven test files.

| File | What it covers |
|---|---|
| `tests/validation.test.ts` | Signup and login rules, customer-list query rules (including date parameters) and customer id rules (see E2 and E3) |
| `tests/search.test.ts` | Search normalisation, phone detection, and the Prisma filter built from search, status and dates (pure functions, no database) |
| `tests/dates.test.ts` | Date validation, IST day boundaries, inclusive end date, start after end, single-day range, filter description text |
| `tests/date-range-filter.test.ts` | The date filter component: labels, Clear button state, linked min/max, accessible error, mobile-first layout classes |
| `tests/customers-api.test.ts` | Calls the real `GET /api/customers` handler against **PostgreSQL** with its own fixture customers (all dated 2020, emails ending `@datefilter-test.invalid`, removed afterwards): date, status and search combinations, exact IST midnight boundaries, customers without orders, empty results, invalid dates. **Skipped with a warning if the database is not reachable** |
| `tests/auth.test.ts` | JWT (valid, missing, garbage, wrong secret, tampered, expired, wrong algorithm, missing claims, short secret) and password hashing (salted, never plain text, `$2b$` cost 12, interoperable with the `bcrypt` package, wrong password, unknown user) |
| `tests/format.test.ts` | Phone, date, currency, initials and status-label formatting; open-redirect protection |

**Not covered by automated tests:** the signup, login, logout, `me`, summary and customer-details API routes themselves (only the validation, password and token helpers they use are tested); the middleware; the dashboard and details pages and every component except the date filter; and any browser or end-to-end behaviour.

**Execution record: what has actually been run.** Recorded on 9 December 2026 in a Linux environment with Node.js 22.23.5, npm 10.9.9 and a local PostgreSQL 16, on this code.

| Check | Result |
|---|---|
| `npm run typecheck` | Passed, no errors |
| `npm test` with PostgreSQL running and the tables created | 7 files, **182 tests passed** (including the 35 database tests in `tests/customers-api.test.ts`) |
| `npm test` with no database | 147 passed, 35 skipped (the database tests), as designed |
| `npm run build` | Succeeded |
| `npm run db:seed` | Reported "Seeded 18 customers (3 with no orders) and 42 orders." and created the demo user with a `$2b$12$` hash |
| API checks with `curl` against the production build (`npm start`) on seeded data | Demo login `200`; wrong password `401`; unknown email `401` with the same message; signup `201`; duplicate signup `409`; login with the new account `200`; `GET /api/auth/me` with the cookie returned the user; `GET /api/customers` without a cookie `401`; with a cookie it returned customers, with and without a date range; start date after end date `400` with the message on `endDate`. Spot checks used in E3–E5: searching `priya`, `PRIYA` and `90000 00101` each returned only Priya Nair; Harish Kumar (no orders) was returned with `orderCount` 0 and no last order, but never with a Pending, Delivered or Cancelled filter; Cancelled with a January 2001 range returned an empty list with `totalPages` 1; Aarav Sharma showed 5 orders and his details endpoint returned 5 orders newest first; Harish Kumar's details returned zero statistics and no orders; customer ids `0` and `abc` returned `400` and `999999` returned `404`; `status=SHIPPED`, `status=pending`, `pageSize=500` and `page=0` each returned `400`; the unfiltered list returned 18 customers over 2 pages |

How the environment was prepared: the Prisma engine files could not be downloaded there, so the tables were created by running the SQL in `prisma/migrations/20260101000000_init/migration.sql` with `psql`, and `prisma generate` was run with the engine download bypassed. `npm ci` installed all packages from `package-lock.json`, but its automatic `postinstall` step (`prisma generate`) stopped for that same download reason. `npm run db:migrate` itself was **not** run there.

**Not executed:** any check in a real browser, including all responsive layout checks and the manual checklists below; accessibility checks with a tool or screen reader; running the setup steps on Windows (the README's Windows instructions); and `npm run db:migrate`. Run `npm test`, `npm run typecheck` and `npm run build` on your own machine before submitting, because the record above describes a different environment.

### E2. Signup and login validation test cases

"Automated" means covered by a test in `tests/validation.test.ts` (rules) or `tests/auth.test.ts` (hashing and tokens). "Manual" cases have not been executed in a browser (see E1).

| Case | Expected result | How it is checked |
|---|---|---|
| Valid name, email and password | Accepted; email is trimmed and lower-cased | Automated |
| Email `""`, `not-an-email`, `a@b`, `@example.com`, `user@`, `user name@example.com` | Rejected | Automated |
| Password shorter than 8 characters (for example `Ab1`) | Rejected: "Password must be at least 8 characters" | Automated |
| Password with no number / no letter | Rejected with the matching message | Automated |
| Password longer than 72 bytes, including emoji that take several bytes each | Rejected | Automated |
| Name too short, too long, or containing digits or symbols | Rejected | Automated |
| Name with apostrophe, hyphen or non-English letters | Accepted | Automated |
| All signup fields missing | Every missing field is reported | Automated |
| Login with an email and any non-empty password | Accepted by validation (strength is not re-checked at login) | Automated |
| Login with an empty password or a bad email | Rejected | Automated |
| Password is stored as a salted `$2b$` bcrypt hash and never as plain text | Hash differs between two calls; correct password verifies, wrong one does not | Automated |
| Hash made directly by the `bcrypt` package verifies through `verifyPassword`, and the reverse | Verified | Automated |
| Unknown user (no hash) | `verifyPassword` returns `false` instead of throwing | Automated |
| JWT valid, missing, garbage, wrong secret, tampered, expired, wrong algorithm, missing claims | Valid one accepted; every other case treated as logged out | Automated |
| Duplicate email, also with different capitalisation | `409` and a message under the email field | Executed once with `curl` for the same-case email (E1); different capitalisation and the UI message not executed |
| Wrong password and unknown email | Same `401` message | Executed once with `curl` (E1); UI display not executed |
| Confirm password that does not match | "Passwords do not match" under the field, no request sent | Manual |
| Open `/dashboard` while logged out | Redirect to `/login` | Manual |
| Valid cookie, open `/login` | Redirect to `/dashboard` | Manual |

### E3. Search and filter edge cases

| Edge case | Expected behaviour | How it is checked |
|---|---|---|
| Extra spaces in the search text | Collapsed and trimmed | Automated (`tests/search.test.ts`) |
| Empty or missing search | No search condition | Automated |
| Search longer than 100 characters | Capped in the helper; the API rejects a longer `q` with `400`; the input box has `maxLength` 100 | Automated for the helper and the API rule; input limit by reading the code |
| Name search in different letter case | Case-insensitive match | Automated (filter) and in the database tests |
| Phone search with spaces, `+91`, dashes or brackets | Digits are extracted; a country code is dropped by also trying the last 10 digits | Automated |
| Text that is not phone-like (names, mixed text) | Name search only | Automated |
| SQL-style or special characters in the search | Treated as plain text, passed as a parameter | Automated for the filter only; no database test with such text |
| Search text that matches nobody | Empty list | Automated (database test) |
| Status filter | Customers with at least one order of that status | Automated |
| Invalid status (`SHIPPED`, lower-case `pending`) | Rejected by validation (the route answers `400`) | Automated (validation rules) |
| Invalid `page` or `pageSize` (`0`, `-1`, `abc`, `1.5`, `500`) | Rejected by validation (the route answers `400`) | Automated (validation rules) |
| Start date only / end date only / both | Orders on or after / before / between the days, whole days in IST | Automated (unit and database tests) |
| Exact IST boundaries: order at 23:59:59 IST on the end date vs 00:00:00 IST the next day | The first is included; the second is not | Automated (database test) |
| Start date equals end date | Valid, exactly one day | Automated |
| Start date after end date | `400` with the message on `endDate`; the browser shows the message and sends no request | Automated for the API and helpers; browser behaviour manual |
| Impossible or malformed dates (`2026-02-30`, `2026-13-01`, `2026/03/01`, `03-01-2026`, `20200101`, years outside 1970–2100) | `400`; the browser shows a message | Automated for the API and helpers; browser behaviour manual |
| Empty date values (`?startDate=`) | Treated as no filter, `200` | Automated |
| Status and dates together | One single order must match both | Automated |
| Search, status and dates together | All three apply together | Automated |
| A customer with several matching orders | Listed once | Automated (database test) |
| Date filter hides some of a customer's orders | Order count and last order still show overall totals | Automated (database test) |
| Pagination total with filters | `total` reflects all filters | Automated (database test) |
| Fast typing in the search box | Debounced (300 ms); older requests cancelled | Manual (code only) |
| Half-typed year in a date box | Debounced (400 ms), so no flashing errors or requests | Manual (code only) |
| Changing any filter while on page 3 | Returns to page 1 | Manual (code only) |
| Search `priya`, `PRIYA` and `90000 00101` on the seeded data | One customer (Priya Nair) each | Manual |
| Click Pending, Delivered, Cancelled and All | The list changes for each tab; All restores the full list | Manual |
| Set From only, To only, both, then **Clear dates** | The list changes each time; Clear restores it | Manual |
| Date range, status tab and name search together | All three apply together | Manual |
| Four summary cards compared with the database (`npm run db:studio`) | Numbers match the row counts and statuses | Manual |

### E4. Customers with zero and many orders

**Zero orders.** The seed data has three customers with no orders: **Harish Kumar, Pooja Bhat and Tanvi Desai**. Expected behaviour:

| Place | Expected behaviour | How it is checked |
|---|---|---|
| Customer list (no status or date filter) | Listed with `0` orders and "No orders yet" instead of a last order | Automated at API level (fixture customer "Carol": `orderCount` is `0`, `lastOrder` is `null`); also executed with `curl` for Harish Kumar on seed data. The "No orders yet" text is manual |
| Status tab or date filter active | Never listed, because there is no order to match | Automated at API level (all three kinds of filter) |
| Customer details | Profile and all statistics show zero; the history panel says "No orders yet" and "This customer has not placed an order." | API response executed with `curl` for Harish Kumar (zero statistics, no orders; see E1); the page itself is manual |

**Many orders.** The largest customer in the seed data is Aarav Sharma with 5 orders, and the largest in the automated fixtures has 3. Expected behaviour:

| Place | Expected behaviour | How it is checked |
|---|---|---|
| Customer list | One row for the customer, the correct order count, and the **newest** order as the last order | Automated at API level (fixture "Alice" with 3 orders: count and last order stay correct when a date filter matches only one of them) |
| Several orders match a filter | The customer appears once | Automated at API level (fixture "Bob" with 2 matching orders) |
| Customer details | All orders listed newest first; the statistics add up to the number of orders; Total spent counts delivered orders only | API response executed with `curl` for Aarav Sharma (5 orders, newest first; see E1); the page itself is manual |

Nothing in the tests or seed data uses a customer with dozens of orders. The details endpoint returns the whole order history without pagination, so a very large history would load all at once.

### E5. Empty tabs

An "empty tab" is a status tab (Pending, Delivered or Cancelled) that matches no customers, usually together with a search or date range. With the seed data none of the three status tabs is empty on its own, so use the steps below to reach the empty state.

| Step | Expected result |
|---|---|
| Search `Harish` (a customer with no orders), then click **Pending**, **Delivered** or **Cancelled** | "No customers found", the hint "Try a different name, phone number, status or date range.", and a *Clear search and filters* button; no pagination bar; the four summary cards do not change |
| Choose **Cancelled** and a date range that contains no cancelled order (for example 1–31 January 2001) | Same empty panel |
| Click *Clear search and filters* | Search, tab and dates reset, and the full list returns |
| Choose a start date later than the end date | The panel "Choose a valid date range" (not the empty panel) and the date message; no request is sent |
| Open the dashboard with a database that has no customers | "There are no customers yet." with no *Clear* button |

How these are checked: the API returning an empty list with `totalPages` of 1 is covered by automated tests (nothing matches, far-future range, zero-order customer with a status filter), and the first two steps above were also run against the seeded database with `curl` (see E1). **The empty-state screen itself is not covered by an automated test and has not been executed in a browser.**

### E6. Responsive layout testing

**Automated.** `tests/date-range-filter.test.ts` checks that the date filter uses the mobile-first classes (stacked first, one row from the `sm` breakpoint). It checks class names only. No test measures the layout in a browser.

**Manual checklist (not executed yet).** Open the app in a browser, switch on DevTools device mode, and set each width in turn. The last column is left empty on purpose: tick a row only after you have checked it yourself.

| Width to test | Expected result | Checked |
|---|---|---|
| 360 px and 390 px (phone) | Top bar with logo and menu button; no sidebar. Summary cards in 1 column. Status tabs on one row that scrolls sideways if needed. Date filter stacked, full width. Customers shown as cards. No sideways scrolling of the whole page | ☐ |
| 640–767 px (large phone) | As above, but summary cards in 2 columns and the date filter in one row | ☐ |
| 768 px and 820 px (tablet) | Top bar and menu still used. Customers shown as a table. Summary cards in 2 columns | ☐ |
| 1024 px and 1180 px (small laptop) | Fixed sidebar, no top bar. Summary cards in 2 columns. Table fits the content area | ☐ |
| 1280 px and 1440 px (desktop) | Summary cards in 4 columns; content centred with a maximum width | ☐ |
| Customer details at 390 px, 820 px and 1280 px | Statistics in 2, 3 and 5 columns; order history as cards on the phone and as a table from 768 px | ☐ |
| Login and signup at 390 px and 1280 px | Single column with the logo on the phone; orange brand panel beside the form on desktop | ☐ |
| Mobile menu | Opens from the menu button; closes with the close button, by tapping the dark area, by choosing a link or with `Esc`; page behind it does not scroll; `Tab` stays inside the menu; focus returns to the menu button | ☐ |
| Zoom the browser to 200% at 1280 px | Layout switches to the tablet or phone layout instead of overflowing | ☐ |
