# Pharmora — Security Audit Report (OWASP Aligned)

**Date:** 2026-12-16
**Auditor:** Automated Security & Architecture Review

---

## Findings Summary

| ID | Category | Severity | Finding | Status |
|---|---|---|---|---|
| SEC-01 | A07 Auth | **CRITICAL** | `seedData()` in `lib/db/src/index.ts` resets `superadmin`, `admin`, `cashier` passwords to default (`admin123`/`cashier123`) on every server restart. | Open (Fixing in Phase 2) |
| SEC-02 | A01 Access Control | **HIGH** | `subscriptionCheckMiddleware` does not block `EXPIRED` subscriptions or expired `TRIAL` `endDate`. | Open (Fixing in Phase 3) |
| SEC-03 | A01 Access Control | **HIGH** | No `audit_logs` table for tracking security-sensitive events (failed logins, account suspension, role changes, sale voids). | Open (Fixing in Phase 3) |
| SEC-04 | A07 Auth | **MEDIUM** | No password reset / change-password flow; `SESSION_SECRET` falls back to ephemeral random bytes in production without failing fast or warning clearly. | Open (Fixing in Phase 2) |
| SEC-05 | A05 Misconfig | **MEDIUM** | `ALLOWED_ORIGINS` in `app.ts` allows any `*.vercel.app` and `*.up.railway.app` subdomain via regex rather than explicit `FRONTEND_URL` allowlist in production. | Open (Fixing in Phase 3) |
| SEC-06 | A04 Insecure Design | **MEDIUM** | `POST /api/sales` does not check if a medicine batch is expired before selling, and no sale void/return audit trail exists. | Open (Fixing in Phase 5) |
| SEC-07 | A09 Logging | **LOW** | Rate limiter (`authRateMap`) and `tokenStore`/`revokedTokens` are in-memory maps without periodic pruning (unbounded growth risk over long uptimes). | Open (Fixing in Phase 3) |

---

## Verified Controls Already Present
- **SQL Injection (A03):** Drizzle ORM parameterized queries used throughout; raw SQL in `dashboard.ts` uses Drizzle `sql` tagged templates (parameterized).
- **Password Hashing (A02):** `crypto.scryptSync` with 16-byte random salt and `timingSafeEqual` verification.
- **Security Headers (A05):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `HSTS` in production, `x-powered-by` disabled.
- **Tenant Isolation (A01):** Routes derive `pharmacyId` from `req.user.pharmacyId` (server-side verified token), not client-supplied headers/query params (except superadmin).

---

## Remaining Risks & Recommendations
- For multi-instance horizontal scaling, move `tokenStore` / `revokedTokens` / rate-limit state to PostgreSQL or Redis. For single-VPS Docker deployment, periodic in-memory pruning + DB-backed session revocation is sufficient.
- Email verification & transactional email require an SMTP provider (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`) configured in production.
