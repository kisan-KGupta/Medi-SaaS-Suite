import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { dbReady } from "@workspace/db";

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
// Allow localhost dev servers + any Vercel deployment of this project
const ALLOWED_ORIGINS: (string | RegExp)[] = [
  /^http:\/\/localhost(:\d+)?$/,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/,
  /\.vercel\.app$/,
  /\.up\.railway\.app$/,
];

if (process.env.FRONTEND_URL) {
  ALLOWED_ORIGINS.push(process.env.FRONTEND_URL);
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

// ─── Health check endpoints (for Railway / monitoring) ────────────────────────
app.get("/", (_req, res) => {
  res.json({
    status: "ok",
    service: "Medi-SaaS-Suite API",
    timestamp: new Date().toISOString()
  });
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "Medi-SaaS-Suite API",
    timestamp: new Date().toISOString()
  });
});

app.use("/api", async (_req, _res, next) => {
  await dbReady;
  next();
}, router);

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

