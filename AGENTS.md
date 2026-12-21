# AGENTS.md — Pharmora Engineering Conventions

## Product Identity
- **Name:** Pharmora (Pharmacy SaaS ERP)
- **Currency:** NPR (Nepalese Rupee, formatted via `formatCurrency` in `artifacts/pharmacy/src/lib/format.ts`)
- **Design System:** Option 1 — Premium Medical SaaS (`DESIGN_SYSTEM.md`)

## Workspace Commands
- `pnpm run typecheck` — Typecheck all libs, artifacts, and scripts
- `pnpm run build` — Build `@workspace/api-server`
- `pnpm --filter @workspace/pharmacy run build` — Build frontend
- `pnpm --filter @workspace/api-spec run codegen` — Regenerate Zod & React Query hooks from `lib/api-spec/openapi.yaml`
- `pnpm --filter @workspace/db run push` — Push Drizzle schema to PostgreSQL

## Non-Negotiable Rules
1. **Tenant Isolation:** Every pharmacy-scoped query MUST filter by `req.user.pharmacyId` (never trust client-supplied `pharmacyId` for non-superadmin users).
2. **RBAC:** Every protected route MUST use `requireAuth`, `subscriptionCheckMiddleware`, and `requirePermission("<key>")`.
3. **Transactions:** Multi-step mutations (registration, sales, purchases, sale returns/cancellations) MUST run inside `db.transaction(...)`.
4. **No Fake Data:** Never hardcode mock stats or fake testimonials in production components.
5. **No Secrets in Git:** Never commit `.env`, `.env.production`, or credentials.
6. **Branching:** Never push directly to `main`.
