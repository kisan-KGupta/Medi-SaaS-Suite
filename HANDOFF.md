# Pharmora — Developer & AI Agent Handoff

## Key Files & Entry Points
- **DB Schema & Init:** `lib/db/src/index.ts`, `lib/db/src/schema/*`
- **API Server:** `artifacts/api-server/src/app.ts`, `artifacts/api-server/src/routes/*`
- **Auth & Onboarding:** `artifacts/api-server/src/routes/auth.ts`, `artifacts/api-server/src/routes/onboarding.ts`
- **Tenant & Subscription Guards:** `artifacts/api-server/src/middlewares/tenant.ts`, `artifacts/api-server/src/middlewares/subscription.ts`, `artifacts/api-server/src/middlewares/rbac.ts`
- **Frontend Entry & Tokens:** `artifacts/pharmacy/index.html`, `artifacts/pharmacy/src/index.css`, `artifacts/pharmacy/src/App.tsx`
- **Integration Tests:** `artifacts/api-server/src/tests/integration.test.ts`
- **VPS Deployment:** `Dockerfile`, `docker-compose.prod.yml`, `deploy/nginx/pharmora.conf`, `DEPLOYMENT_GUIDE.md`

## Conventions
- Always run `pnpm run typecheck` and `.\scripts\node_modules\.bin\tsx.cmd artifacts\api-server\src\tests\integration.test.ts` after backend changes.
- Always run `pnpm --filter @workspace/pharmacy run build` after frontend changes.
- Never commit `.env` or production secrets.
- Use `customFetch` (never raw `fetch("/api/...")`) in frontend components so `VITE_API_URL` is respected.
