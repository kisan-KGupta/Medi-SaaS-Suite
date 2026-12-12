import { createRoot } from "react-dom/client";
import { setAuthTokenGetter, setBaseUrl } from "@workspace/api-client-react";
import App from "./App";
import "./index.css";

/**
 * Resolve the API origin the client should talk to.
 *
 * When `VITE_API_URL` is an absolute URL, use it (e.g. an external backend).
 * Otherwise return `""` so requests use same-origin `/api/...` paths, which
 * Vite proxies in dev and `vercel.json` routes to `/api` in production.
 */
function resolveApiUrl(): string {
  const configured = (import.meta.env.VITE_API_URL ?? "").trim();

  // Drop trailing slashes and a trailing `/api` — the client adds `/api` itself,
  // so keeping it here would produce `/api/api/auth/login`.
  const normalized = configured.replace(/\/+$/, "").replace(/\/api$/, "");

  // Ignore the decommissioned Railway URL if still configured in Vercel env vars
  if (/^https?:\/\//i.test(normalized) && !/medi-saas-suite-production\.up\.railway\.app/i.test(normalized)) {
    return normalized;
  }

  return "";
}

const apiUrl = resolveApiUrl();

if (apiUrl) {
  setBaseUrl(apiUrl);
}

setAuthTokenGetter(() => localStorage.getItem("pharmacy_token"));

createRoot(document.getElementById("root")!).render(<App />);
