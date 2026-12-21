# Pharmora — Production Readiness Assessment

**Assessment Date:** 2026-12-16
**Status:** CONDITIONAL GO (Ready for VPS deployment after configuring production `.env`, domain DNS/SSL, and SMTP if email reset delivery is desired)

## Verified Checklist
- [x] Pharmacy account creation (`POST /api/public/register-pharmacy`) atomically provisions pharmacy, roles, permissions, owner user, 14-day `TRIAL` subscription, and starter categories.
- [x] PGlite `sales.pharmacy_id` FK bug fixed; `seedData()` no longer overwrites existing user passwords.
- [x] Authentication lifecycle hardened (`login`, `logout` revocation, `change-password`, `forgot-password`, `reset-password`, rate limiting, audit logging).
- [x] Subscription expiration (`EXPIRED` and expired `TRIAL` `endDate`) enforced in `subscriptionCheckMiddleware`.
- [x] Multi-tenant isolation verified via real HTTP + isolated DB integration test across 2 independent pharmacies.
- [x] Concurrent billing protection & expired-medicine sale guard verified.
- [x] Sale cancellation (`POST /api/sales/:id/cancel`) and stock adjustment (`POST /api/medicines/:id/adjust`) implemented with `stock_movements` audit trail.
- [x] Premium Medical SaaS (Option 1) design tokens, typography (`Plus Jakarta Sans` + `Inter`), and Pharmora branding applied.
- [x] VPS Docker + PostgreSQL + Nginx HTTPS deployment files and backup/restore scripts prepared.

## Remaining Non-Code Operational Prerequisites
1. Provision Linux VPS, DNS A-record, and Let's Encrypt SSL certificate.
2. Configure production `.env` (`POSTGRES_PASSWORD`, `SESSION_SECRET`, `FRONTEND_URL`).
3. Payment gateway integration (eSewa / Khalti / Stripe) is not yet wired; plan upgrades are currently managed by Super Admin via `/admin/subscriptions`.
4. Transactional email (SMTP) for delivering password reset tokens externally is not yet configured (reset tokens are persisted in `password_reset_tokens` and ready for an email transport).
