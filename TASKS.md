# Pharmora — Prioritized Implementation Tasks

## Phase 1: Repository Audit
- [x] Inspect monorepo structure, frontend, backend, DB schema, and deployment configs
- [x] Identify root causes of pharmacy account creation failure
- [x] Create `AUDIT_REPORT.md`, `SECURITY_AUDIT.md`, `TASKS.md`, `AGENTS.md`, `ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `PROGRESS.md`

## Phase 2: Fix Pharmacy Account Creation & Authentication
- [ ] Fix `initPgliteSchema` in `lib/db/src/index.ts` (`sales.pharmacy_id REFERENCES pharmacies(id)`)
- [ ] Prevent `seedData()` from overwriting existing users' passwords on startup
- [ ] Ensure `permissions` and default `plans` are always seeded before onboarding
- [ ] Fix `POST /api/public/register-pharmacy` to atomically provision Pharmacy + Roles + Permissions + Owner + 14-day `TRIAL` Subscription + Default Categories
- [ ] Update `Onboarding.tsx` & `Home.tsx` to use `customFetch` (respecting `VITE_API_URL`) and handle errors cleanly
- [ ] Add `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/change-password`, and `GET /api/pharmacy/subscription`

## Phase 3: Tenant Isolation & Critical Security Fixes
- [ ] Enforce `EXPIRED` subscription and expired `TRIAL` `endDate` in `subscriptionCheckMiddleware`
- [ ] Add `audit_logs` table and log key security/business events (login, register, sale cancel/return, role changes, pharmacy suspension)
- [ ] Audit all routes for strict `pharmacyId` scoping (prevent `pharmacyId ?? 1` fallback for non-superadmin, prevent cross-tenant IDOR)
- [ ] Harden rate limiting, input validation, and error handling (no stack traces or SQL errors leaked)

## Phase 4: Premium Medical SaaS Design System & UI/UX Redesign
- [ ] Update `index.html` with Google Fonts (`Plus Jakarta Sans` & `Inter`) and Pharmora metadata
- [ ] Update `index.css` with exact Option 1 color tokens (`#0F766E`, `#0D9488`, `#0F172A`, `#F8FAFC`, `#CCFBF1`, `#F0FDFA`, etc.)
- [ ] Redesign `PublicNavbar`, `PublicFooter`, `Home.tsx` (Option 1 reference: "Run Your Pharmacy Smarter with Pharmora.", dashboard mockup, feature overview, POS preview, etc.), `Features`, `Pricing`, `About`, `FAQ`, `Contact`, `Onboarding`, `Login`
- [ ] Redesign `Sidebar` (dark `#0F172A` with teal `#0F766E`/`#2DD4BF` active indicators), `Header`, and all Dashboard/App pages with tabular numerals, clean cards, consistent badges, and remove all `Medi-SaaS` references

## Phase 5: Business Functionality Repairs
- [ ] Add `POST /api/sales/:id/cancel` and `POST /api/sales/:id/return` with atomic stock restoration and credit adjustment
- [ ] Add expired-medicine block/warning in POS and backend `POST /api/sales`
- [ ] Add `stock_movements` / inventory adjustment endpoint & UI
- [ ] Ensure supplier purchase payments/balances and financial reports use accurate real DB calculations

## Phase 6: Database Reliability & Performance Optimization
- [ ] Add PostgreSQL indexes on `pharmacy_id`, `sale_date`, `expiry_date`, `bill_number`, `barcode`
- [ ] Optimize N+1 queries in `medicines.ts`, `sales.ts`, `purchases.ts`, `saas.ts`, `roles.ts`
- [ ] Verify production build bundle sizes and lazy loading

## Phase 7: Comprehensive Automated Testing
- [ ] Write real integration tests (Auth, Registration, Tenant Isolation with 2 independent pharmacies, RBAC, Billing concurrency & stock deduction, Subscription expiration)
- [ ] Run Playwright E2E test for full mandatory workflow

## Phase 8: VPS Production Deployment Preparation
- [ ] Create `Dockerfile`, `docker-compose.prod.yml`, `.dockerignore`, `.env.production.example`
- [ ] Create `deploy/nginx/pharmora.conf`, `scripts/backup-db.sh`, `scripts/restore-db.sh`, `scripts/deploy-vps.sh`
- [ ] Create `DEPLOYMENT_GUIDE.md`

## Phase 9: Final Verification & Documentation
- [ ] Run full typecheck, production build, and all test suites
- [ ] Update `PROGRESS.md`, `HANDOFF.md`, `PRODUCTION_READINESS.md`
