# Pharmora — System Architecture

## Overview
Pharmora is a multi-tenant cloud Pharmacy SaaS ERP built as a TypeScript monorepo using `pnpm` workspaces.

## Components
1. **Frontend (`artifacts/pharmacy`):**
   - React 19 + Vite 7 + Tailwind CSS v4 + shadcn/ui + Wouter + TanStack React Query.
   - Communicates with backend via `@workspace/api-client-react` (`customFetch` with `setBaseUrl` and `setAuthTokenGetter`).
2. **Backend API (`artifacts/api-server`):**
   - Express 5 REST API mounted under `/api`.
   - Middleware pipeline: Security Headers -> CORS -> Pino HTTP Logger -> JSON Body Parser -> `dbReady` -> Route Handlers (`requireAuth` -> `subscriptionCheckMiddleware` -> `requirePermission`).
3. **Database Layer (`lib/db`):**
   - Drizzle ORM with PostgreSQL (`pg.Pool` when `DATABASE_URL` is set) or local persistent PGlite (`.pglite-data` when `DATABASE_URL` is unset).
   - Multi-tenant schema scoped by `pharmacy_id`: `pharmacies`, `users`, `roles`, `permissions`, `role_permissions`, `plans`, `subscriptions`, `categories`, `suppliers`, `medicines`, `customers`, `purchases`, `purchase_items`, `sales`, `sale_items`, `audit_logs`.
4. **Production VPS Topology:**
   - `Internet -> Nginx (HTTPS/Let's Encrypt) -> Pharmora App Container (Express + static SPA) -> Private PostgreSQL Container`
