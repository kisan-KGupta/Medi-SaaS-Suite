# Pharmora — Repository Audit Report

**Date:** 2026-12-16
**Scope:** Full-stack inspection of `Medi-SaaS-Suite` (rebranding to **Pharmora — Pharmacy SaaS ERP**).

---

## 1. Architecture & Stack Summary

- **Monorepo:** `pnpm` workspaces (`artifacts/*`, `lib/*`, `scripts`)
- **Frontend (`artifacts/pharmacy`):** React 19, Vite 7, Tailwind CSS v4, shadcn/ui, Wouter, TanStack React Query, Recharts, Lucide icons.
- **Backend (`artifacts/api-server`):** Express 5, TypeScript, esbuild (`dist/index.mjs`), Pino logger.
- **Database (`lib/db`):** PostgreSQL (`pg` + Drizzle ORM) with PGlite fallback when `DATABASE_URL` is unset.
- **API Contract (`lib/api-spec`, `lib/api-zod`, `lib/api-client-react`):** OpenAPI 3.1 + Orval generated React Query hooks & Zod schemas.
- **Deployment Configs:** `vercel.json`, `railway.json`, `nixpacks.toml`, `api/index.ts`.

---

## 2. Critical & High-Severity Issues Discovered

### CRITICAL-01: Pharmacy Account Creation (`POST /api/public/register-pharmacy`) Failures & Missing Provisioning
- **Root Causes:**
  1. **No Subscription/Trial Initialized:** `artifacts/api-server/src/routes/onboarding.ts` creates `pharmacies`, `roles`, `role_permissions`, and `users`, but **never inserts a trial/subscription record** into `subscriptions`.
  2. **Frontend Bypasses `VITE_API_URL`:** Both `Onboarding.tsx` and `Home.tsx` call raw `fetch("/api/public/register-pharmacy")` instead of `customFetch` (which uses `setBaseUrl(VITE_API_URL)`). When deployed with a separate backend URL, registration hits the wrong origin.
  3. **Empty Permissions Risk:** If `permissions` table is empty or `dbReady` hasn't seeded (or in an isolated DB), `adminRole` gets 0 permissions, causing every subsequent API call (`dashboard.view`, `medicine.view`, etc.) to fail with `403 Forbidden`.
  4. **PGlite Schema Foreign Key Bug:** In `lib/db/src/index.ts` line 241 (`initPgliteSchema`), `sales.pharmacy_id` has `REFERENCES sales(id)` instead of `REFERENCES pharmacies(id)`! Any fresh PGlite database fails or corrupts `sales` FK constraints.
  5. **No Default Category/Seed for New Tenant & No Plan Selection:** New pharmacies start with zero categories and no trial end date.
  6. **Ephemeral Token Store on Restart:** `tokenStore` in `auth.ts` is in-memory; while HMAC fallback exists, `revokedTokens` is also in-memory and lost on restart.

### CRITICAL-02: Subscription Expiration Not Enforced
- `artifacts/api-server/src/middlewares/subscription.ts` checks `SUSPENDED` and `CANCELLED`, but **ignores `EXPIRED` and `endDate`**. A pharmacy with an `EXPIRED` subscription or past-due `TRIAL` `endDate` can continue using all APIs.

### HIGH-01: Super Admin Fallback `pharmacyId = 1` in Tenant Routes
- Several routes (`medicines.ts`, `sales.ts`, `purchases.ts`, `dashboard.ts`, `categories.ts`, `suppliers.ts`, `customers.ts`, `roles.ts`) use `pharmacyId ?? 1` when `isSuperAdmin` is true, and `GET /medicines` / `GET /sales` / `GET /purchases` without `pharmacyId` filter return **all tenants' data** mixed together if `isSuperAdmin` is true.

### HIGH-02: Missing Auth & Account Lifecycle Features
- No `POST /api/auth/forgot-password` or `POST /api/auth/reset-password` endpoints.
- No `POST /api/auth/change-password` or profile update endpoint.
- No password strength enforcement beyond `length >= 6` (no max length check, no complexity feedback).
- `POST /api/auth/login` auto-provisions demo accounts (`admin`, `cashier`, `superadmin`) in non-production, and `seedData()` in `lib/db/src/index.ts` **overwrites** `admin`, `cashier`, `superadmin` passwords on every server boot! That is a critical production bug if `seedData()` runs against a production DB.

### HIGH-03: Missing Sales Return / Cancellation & Stock Movement Audit
- `sale.cancel` and `sale.return` permissions exist in `permissions` table, and `Billing`/`Sales` mention returns/cancellations, but **no backend endpoints** exist for cancelling a sale or processing a return, nor is there a `stock_movements` audit log or `audit_logs` table.
- `medicines.ts` does not prevent selling expired medicines or track `audit_logs`.

### MEDIUM-01: Outdated `Medi-SaaS` Branding & Design System Mismatch
- `index.html`, `PublicFooter.tsx`, `Sidebar.tsx`, `Header.tsx`, `Onboarding.tsx`, `saas.ts`, `About.tsx`, `Contact.tsx`, `FAQ.tsx` still reference `Medi-SaaS` instead of **Pharmora**.
- `index.css` and `index.html` do not load **Plus Jakarta Sans** + **Inter** or implement the exact **Option 1 — Premium Medical SaaS** color tokens (`#0F766E`, `#0D9488`, `#0F172A`, `#F8FAFC`, `#CCFBF1`, `#F0FDFA`).
- `Home.tsx` uses a full-bleed background video (`/hero-pharmacy.mp4`) and generic layout instead of the Option 1 design reference ("Run Your Pharmacy Smarter with Pharmora.", clean white & soft mint background, interactive dashboard preview, feature overview, POS demonstration, etc.).

### MEDIUM-02: Performance & Query Issues
- N+1 queries in `enrichMedicine`, `enrichSale`, `enrichPurchase`, `saas.ts` (`GET /saas/pharmacies`, `GET /saas/subscriptions`), and `roles.ts` (`GET /roles`, `GET /users`).
- No server-side pagination on `medicines`, `sales`, `purchases`, `customers`.
- Missing database indexes on foreign keys (`pharmacy_id`, `sale_date`, `expiry_date`, `bill_number`).

### MEDIUM-03: Testing & VPS Deployment Readiness
- `artifacts/api-server/src/tests/tenant_security.test.ts` only tests local mock functions, not real HTTP endpoints or database isolation.
- No `Dockerfile`, `docker-compose.prod.yml`, `.dockerignore`, `nginx` config, backup/restore scripts, or `.env.production.example` for Linux VPS deployment.

---

## 3. Summary of Immediate Remediation Plan

1. **Phase 2:** Fix `initPgliteSchema` FK bug, stop `seedData()` from resetting existing user passwords, fix `onboarding.ts` to atomically provision pharmacy + roles + permissions (ensuring permissions exist) + owner + 14-day `TRIAL` subscription, update frontend `Onboarding.tsx` and `Home.tsx` to use `customFetch` (`VITE_API_URL` aware), and add password reset / change-password endpoints.
2. **Phase 3:** Enforce `EXPIRED` & trial `endDate` in `subscriptionCheckMiddleware`, add `audit_logs` table & security logging, harden `requireAuth` / `cors` / rate-limiting, and verify strict tenant isolation.
3. **Phase 4:** Implement **Premium Medical SaaS** design tokens in `index.html` & `index.css`, redesign `PublicNavbar`, `PublicFooter`, `Home` (matching Option 1 reference), `Login`, `Onboarding`, `Sidebar`, `Header`, and all dashboard modules.
4. **Phase 5:** Add sale cancellation/return endpoints with stock restoration, expired-medicine checkout guard, purchase payment/balance tracking, and real DB-backed reports.
5. **Phase 6:** Add DB indexes, fix N+1 queries, add pagination where needed.
6. **Phase 7:** Write and execute real integration, tenant-isolation, auth, billing concurrency, and Playwright E2E tests.
7. **Phase 8 & 9:** Create VPS Docker + Nginx + backup/restore deployment artifacts and verify production build.
