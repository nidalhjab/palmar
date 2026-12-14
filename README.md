# Palmar — Premium Clothing Store

Bilingual (English / Arabic, full RTL) storefront and admin dashboard for **Palmar**, a Palestinian brand of unisex embroidered hoodies and women's pajamas.

Customers browse, filter and submit **order requests** without an account. Each request starts as _Pending approval_. Administrators approve, ship, complete, decline or cancel requests from a protected dashboard. Stock is deducted only on approval, inside a database transaction.

---

## Stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components, Turbopack), React 19, TypeScript (strict) |
| Styling | Tailwind CSS v4, CSS variables for light/dark themes, logical properties for RTL |
| Data | PostgreSQL (Neon), Prisma 7 with the `pg` driver adapter |
| Client data/forms | TanStack Query, TanStack Form, Axios, Zod (shared validation) |
| Auth | Argon2id password hashes, HS256 JWT (1 h) in an HttpOnly cookie, server-side session table, double-submit CSRF token |
| Images | Cloudinary, behind a storage interface (`server/storage`) |
| Tests | Vitest (unit + integration against an isolated database schema) |

## Project layout

```
app/[locale]/(storefront)   Home, shop, category, product, cart, checkout, confirmation
app/[locale]/adminPalmar    Admin login, password change, dashboard, products, inventory, orders, settings
app/api                     Public and admin route handlers (each admin handler authorizes itself)
server/                     Server-only code: db, auth, services (orders, products, inventory, catalog), storage
lib/ schemas/ types/        Shared helpers, Zod schemas, DTO types
components/ hooks/ providers/ services/   UI, client hooks, API clients
locales/                    en.json / ar.json dictionaries
prisma/                     Schema, migrations (with CHECK constraints), seeds
proxy.ts                    Locale routing (Next.js 16 replacement for middleware)
tests/                      Unit and integration tests
```

URLs: English is unprefixed (`/shop`), Arabic lives under `/ar` (`/ar/shop`). The admin is at **`/adminPalmar`**, in either language, chosen with the language switch.

---

## Getting started

### Prerequisites

- Node.js 20.9+ (developed on Node 24)
- A PostgreSQL database. Neon is recommended; any PostgreSQL 14+ works.
- A Cloudinary account (free tier is enough)

### 1. Install

```bash
npm install          # also runs `prisma generate`
```

### 2. Configure environment

Copy `.env.example` to `.env` and fill it in. `.env` is git-ignored; never commit it.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled connection used by the app (Neon `-pooler` host) |
| `DIRECT_URL` | Direct connection used by Prisma migrations (Neon host **without** `-pooler`) |
| `TEST_DATABASE_URL` | Connection for the test suite. **Must** select a separate schema, e.g. `...&schema=palmar_test`. Tests wipe it. |
| `JWT_SECRET` | ≥ 32 random characters: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | Image uploads |
| `CLOUDINARY_FOLDER` | Folder prefix for uploads (default `palmar`) |
| `NEXT_PUBLIC_SITE_URL` | Public origin, used for canonical URLs, sitemap, Open Graph (e.g. `https://palmar.ps`) |
| `NEXT_PUBLIC_DISPLAY_TIMEZONE` | Timezone for showing and filtering order dates (default `Asia/Riyadh`; stored in UTC) |
| `NEXT_PUBLIC_CURRENCY` | ISO 4217 display currency (default `ILS`) |
| `ADMIN_SEED_USERNAME` / `ADMIN_SEED_PASSWORD` | First administrator, created by the seed only if missing |

### 3. Database

```bash
npm run db:migrate   # apply migrations (uses DIRECT_URL)
npm run db:seed      # categories, colors, sizes, first admin. Safe to re-run.
```

Optional sample catalog for trying the store. Products are titled "Demo …", their slugs start with `demo-`, and they use placeholder illustrations, not Palmar photos:

```bash
npm run db:seed:demo               # add 5 demo products
npm run db:seed:demo -- --remove   # remove them again
```

> The storefront caches catalog reads and refreshes them whenever an admin changes products, stock or orders. Data written by scripts, Prisma Studio or SQL bypasses that. Restart the server (or wait up to an hour) to see it.

### 4. Run

```bash
npm run dev          # http://localhost:3000
npm run build && npm start   # production
```

### 5. First admin login

1. Open `/adminPalmar` and sign in with the seeded credentials (default `admin` / `Palmar@Admin`).
2. You are required to choose a new password (≥ 10 characters, upper- and lower-case letters and a digit) before anything else works.
3. Changing the password signs out every other session of that account.

---

## How it works

### Inventory and order lifecycle

```
PENDING_APPROVAL ──approve──▶ IN_PROGRESS ──dispatch──▶ ON_THE_WAY ──complete──▶ DONE
       │  (stock deducted)         │                          │
       ├─decline─▶ DECLINED        └──────cancel──────────────┴─▶ CANCELED (stock restored)
       └─cancel──▶ CANCELED (nothing to restore)
```

- **Placing an order** checks stock but does not reserve it. Prices are read from the database, never from the browser. Line items store snapshots of title, image, color, size, SKU and unit price. Each checkout sends a UUID idempotency key, so a double click or retry cannot create a second order.
- **Approve** runs in one transaction:
  1. Lock the order row (`SELECT … FOR UPDATE`).
  2. Check the transition is allowed.
  3. Decrement each variant with a conditional `UPDATE … WHERE stockQuantity >= qty`, locking variants in a fixed order to avoid deadlocks. Any shortage rolls back the whole approval.
  4. Set `inventoryDeducted = true` and write the status history.
- **Cancel** restores stock only when `inventoryDeducted` is true, then clears it. Two simultaneous cancels restore once.
- **Decline** is only possible before deduction.
- Database `CHECK` constraints are the last line of defence: stock ≥ 0, prices ≥ 0, quantity > 0, and `inventoryDeducted` only allowed in the statuses that hold stock.
- Every action is confirmed in a dialog and recorded in the status history with the acting admin, taken from the session and never from the request.

### Products and variants

A product can have colors, sizes, both, or neither. With neither, it has one inventory record. Stock is tracked per color × size variant. SKUs are generated automatically (`PLM-SLUG-COL-SIZE`) or set manually, and must be unique. Images attach to a color rather than to a single variant, so every size of "Black" shares the same photos and the gallery switches with the selected color. Deleting a product archives it (soft delete), which keeps past orders intact.

### Security summary

- Passwords: Argon2id. Unknown usernames still run a hash check, so timing does not reveal valid accounts.
- Sessions: JWT (1 h) in an `HttpOnly`, `SameSite=Strict` cookie (`Secure` in production), backed by a session row. Logout and password changes revoke sessions server-side.
- CSRF: double-submit token (cookie plus `x-csrf-token` header) and an Origin check on every state-changing admin request.
- Login rate limit: 5 failures per username or 20 per IP in 15 minutes. It is stored in the database, so it works across server instances.
- Every admin route handler calls `requireAdmin()` itself. Page guards are only for UX.
- Uploads: max 8 MB; JPEG, PNG, WebP or AVIF verified by file signature. Product images must come from our Cloudinary folder or the bundled placeholders.
- Headers:
  - `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `nosniff`, referrer and permissions policies; HSTS in production.
  - `noindex` and `no-store` on `/api` and the admin.
- Admin pages and APIs are excluded from `robots.txt` and the sitemap.

### Brand photography and design

- `public/brand/` holds Palmar's own photos, taken from the brand's public Instagram (@palmar.ps): ten fleece pajama sets from "the soft edit" drop (a model shot plus a flat-lay of each), two hoodie stills from reels, and the profile logo. `lib/brand.ts` lists them.
- They're used only in editorial places: the homepage hero print picker, collection covers (until an admin uploads product photos for a category), the lookbook grid, catalog headers and the Instagram band. They are **not** product records, so no price, size or stock is shown or implied for them. Products and their photos still come only from the admin (Cloudinary).
- The hoodie stills are only 360 px wide (taken from reel covers), so they're shown framed and small. Replace them with full-size photos when you have them.
- Look: the greige studio wall from the photos is the page background, the navy wordmark is the brand color, and the cherry red from the prints is a sparing accent. The typefaces are Bricolage Grotesque (headlines), DM Sans (text), Nunito Black (wordmark) and Readex Pro (Arabic).
- Motion: one load sequence on the homepage (the headline rises line by line and the photo unmasks); choosing a print opens it in a circle; the lookbook tiles open as they scroll into view (CSS scroll-driven, no JS); product cards and lookbook tiles swap to a second photo on hover; the bag count bumps when you add an item. All of it is turned off under `prefers-reduced-motion`.

### SEO

- Per-page metadata, canonical URLs and `hreflang` alternates (en / ar / x-default).
- Open Graph and Twitter cards.
- `Product` JSON-LD on product pages, plus `sitemap.xml` and `robots.txt`.
- Unknown product slugs render the not-found page with `noindex`. Because product pages stream their content for instant navigation, that response keeps HTTP 200 (documented Next.js behavior).

---

## Tests

```bash
npm run test:db:migrate   # once: apply migrations to the TEST_DATABASE_URL schema
npm test
```

The suite refuses to run against the `public` schema. Integration tests run serially and wipe the test schema between tests. Coverage (71 tests):

- **Unit tests:**
  - Phone and order-payload validation; client-sent prices and statuses are ignored.
  - Password policy and product rules (duplicate variants, color images, single inventory).
  - Status machine, JWT expiry and tampering.
  - Timezone date ranges, translation key and placeholder parity between en and ar, image signature checks.
- **Auth:** Argon2id storage, valid and invalid login, rate limit, forced password change, missing or forged session, CSRF and cross-origin rejection, logout revocation.
- **Products:** SKU generation, duplicate slug, foreign image URLs, products without options, variant updates, publish/hide/archive visibility, combined color+size filtering, low-stock reporting.
- **Orders and inventory:**
  - Snapshots, line merging, idempotency, unavailable products and insufficient stock.
  - Approve/dispatch/complete, decline rules, cancel with and without restore.
  - All-or-nothing approval.
  - Concurrency: competing approvals, duplicate approvals and duplicate cancels.
  - Negative-stock guards, date filtering in Asia/Riyadh.
- **Journey (through the HTTP route handlers):** admin first login → password change → create product → guest cart check → backend phone validation → order + idempotent replay → approve, dispatch, cancel with stock checks → inventory API → audit trail.

Other checks: `npm run lint`, `npm run typecheck`, `npm run build`.

---

## Deployment (e.g. Vercel + Neon)

1. Create the production database. Set `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) in the hosting provider.
2. Set every variable from `.env.example`, with a new `JWT_SECRET` and `NEXT_PUBLIC_SITE_URL` set to your real domain.
3. Run `npm run db:migrate` and `npm run db:seed` against production once (locally with production env vars, or as a release step).
4. Deploy with `npm run build` / `npm start`. On Vercel the defaults work. `@node-rs/argon2` ships prebuilt binaries for Linux.
5. Sign in at `https://your-domain/adminPalmar` and change the password immediately.

Notes:
- The checkout rate limit (10 requests per IP per 10 minutes) is in memory, so on serverless it applies per instance. The login limit is database-backed.
- To use another image provider, implement `ImageStorage` in `server/storage` and return it from `getStorage()`.

---

## Decisions and assumptions

- **Currency:** ILS (₪) by default, configurable with `NEXT_PUBLIC_CURRENCY`.
- **Order references:** `PLM-YYMMDD-XXXXX`, random and not sequential, so they don't reveal order volume. The confirmation page shows only reference, status, item count and total, never customer details.
- **Stock thresholds:**
  - Customers see "Only N left!" at ≤ 2.
  - The admin "low stock" indicator is 1–3.
  - A single cart line is capped at 10.
- **Contact details:** only the Instagram account (`@palmar.ps`) is shown. No phone numbers or addresses were invented.
- **Imagery:** the brand look (deep navy, warm sand, airy uppercase wordmark) follows the public Instagram page. No Instagram photos were copied. Until real photos are uploaded, neutral placeholder illustrations are used and labelled as such.
- **Arabic:** the dictionary is complete. Product titles and descriptions have optional Arabic fields that fall back to English.
