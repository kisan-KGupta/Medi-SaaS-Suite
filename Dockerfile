# ─── Stage 1: Build workspace ────────────────────────────────────────────────
FROM node:22-alpine AS builder
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.6.5 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json tsconfig.json ./
COPY artifacts/api-server/package.json ./artifacts/api-server/
COPY artifacts/pharmacy/package.json ./artifacts/pharmacy/
COPY lib/api-client-react/package.json ./lib/api-client-react/
COPY lib/api-spec/package.json ./lib/api-spec/
COPY lib/api-zod/package.json ./lib/api-zod/
COPY lib/db/package.json ./lib/db/
COPY scripts/package.json ./scripts/

RUN pnpm install --frozen-lockfile

COPY . .

RUN pnpm run typecheck:libs
RUN pnpm --filter @workspace/api-server run build
RUN pnpm --filter @workspace/pharmacy run build
RUN mkdir -p /app/runtime_deps/node_modules/@electric-sql && cp -rL /app/lib/db/node_modules/@electric-sql/pglite /app/runtime_deps/node_modules/@electric-sql/pglite

# ─── Stage 2: Production runtime ─────────────────────────────────────────────
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5000

RUN addgroup -S pharmora && adduser -S pharmora -G pharmora

COPY --from=builder /app/artifacts/api-server/dist ./dist
COPY --from=builder /app/artifacts/pharmacy/dist ./public
COPY --from=builder /app/runtime_deps/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

USER pharmora

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:5000/api/health || exit 1

CMD ["node", "--enable-source-maps", "./dist/index.mjs"]
