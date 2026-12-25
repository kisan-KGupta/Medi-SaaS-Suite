import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import fs from "fs";
import path from "path";
import { sql } from "drizzle-orm";
import router from "./routes";
import { logger } from "./lib/logger";
import { db, dbReady } from "@workspace/db";

const app: Express = express();
app.set("trust proxy", 1);

// ─── Security Headers (OWASP A05) ────────────────────────────────────────────
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("X-XSS-Protection", "0");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});

// ─── CORS ────────────────────────────────────────────────────────────────────
const ALLOWED_ORIGINS: (string | RegExp)[] = [];
if (process.env.NODE_ENV !== "production") {
  ALLOWED_ORIGINS.push(/^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/);
}
if (process.env.NODE_ENV !== "production" || process.env.ALLOW_VERCEL_PREVIEW === "true") {
  ALLOWED_ORIGINS.push(/\.vercel\.app$/);
}

if (process.env.FRONTEND_URL) {
  for (const origin of process.env.FRONTEND_URL.split(",")) {
    const trimmed = origin.trim();
    if (trimmed) ALLOWED_ORIGINS.push(trimmed);
  }
}

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no origin (mobile apps, curl, Postman, server-to-server)
      if (!origin) return callback(null, true);
      const allowed = ALLOWED_ORIGINS.some((pattern) =>
        typeof pattern === "string" ? origin === pattern : pattern.test(origin)
      );
      if (allowed) return callback(null, true);
      callback(null, false);
    },
    credentials: true,
  })
);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ limit: "5mb", extended: true }));

const publicDir = path.resolve(process.cwd(), "public");
const hasStaticSpa = process.env.NODE_ENV === "production" && fs.existsSync(path.join(publicDir, "index.html"));

// ─── Health check endpoints (for Docker / Nginx / monitoring) ────────────────
if (!hasStaticSpa) {
  app.get("/", (_req, res) => {
    res.json({
      status: "ok",
      service: "AushadhiOS SaaS ERP API",
      timestamp: new Date().toISOString()
    });
  });
}

app.get("/api/health", async (_req, res) => {
  try {
    await dbReady;
    await db.execute(sql`SELECT 1`);
    res.json({
      status: "ok",
      service: "AushadhiOS SaaS ERP API",
      database: "connected",
      timestamp: new Date().toISOString()
    });
  } catch {
    res.status(503).json({
      status: "error",
      service: "AushadhiOS SaaS ERP API",
      database: "disconnected",
      timestamp: new Date().toISOString()
    });
  }
});

app.use("/api", async (_req, _res, next) => {
  await dbReady;
  next();
}, router);

// Serve built SPA in production Docker container when ./public/index.html is present
if (hasStaticSpa) {
  app.use(express.static(publicDir, { maxAge: "7d" }));
  app.get(/^\/(?!api\/).*/, (_req, res) => {
    res.sendFile(path.join(publicDir, "index.html"));
  });
}

// Global Error Handler - Return JSON instead of HTML on error (e.g. 413, 500)
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = err.status || err.statusCode || 500;
  const isProd = process.env.NODE_ENV === "production";
  if (status >= 500) {
    logger.error({ err }, "Unhandled server error");
  }
  const message = status >= 500 && isProd ? "Internal Server Error" : (err.message || "Internal Server Error");
  res.status(status).json({ error: message });
});

export default app;

