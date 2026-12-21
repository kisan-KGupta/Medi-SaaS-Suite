import { Router, type IRouter } from "express";
import { randomBytes, scryptSync, timingSafeEqual, createHmac, createHash } from "crypto";
import { eq, inArray, and, isNull, gt } from "drizzle-orm";
import {
  db,
  usersTable,
  rolePermissionsTable,
  permissionsTable,
  pharmaciesTable,
  passwordResetTokensTable,
} from "@workspace/db";
import { LoginBody } from "@workspace/api-zod";
import { recordAuditLog } from "../lib/audit";

const router: IRouter = Router();

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  (() => {
    if (process.env.NODE_ENV === "production") {
      console.error("SECURITY WARNING: SESSION_SECRET is not configured. Using ephemeral runtime secret.");
    }
    return randomBytes(32).toString("hex");
  })();

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// In-memory token store: token -> { userId, expiresAt }
const tokenStore = new Map<string, { userId: number; expiresAt: number }>();
// Revoked tokens set (prevents reuse of logged-out tokens)
const revokedTokens = new Set<string>();

// Simple sliding-window rate limiter for auth endpoints (OWASP A07)
const authRateMap = new Map<string, { count: number; resetAt: number }>();

// Periodic cleanup of expired rate-limit and token entries to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of authRateMap.entries()) {
    if (now > v.resetAt) authRateMap.delete(k);
  }
  for (const [t, v] of tokenStore.entries()) {
    if (now > v.expiresAt) tokenStore.delete(t);
  }
}, 15 * 60 * 1000).unref();

export function checkRateLimit(key: string, maxAttempts = 15, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const entry = authRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    authRateMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function generateToken(userId: number): string {
  const issuedAt = Date.now();
  const payload = `${userId}:${issuedAt}:${randomBytes(16).toString("hex")}`;
  const sig = createHmac("sha256", SESSION_SECRET).update(payload).digest("hex");
  const token = Buffer.from(`${payload}.${sig}`).toString("base64url");
  tokenStore.set(token, { userId, expiresAt: issuedAt + TOKEN_TTL_MS });
  return token;
}

function verifyToken(token: string): number | null {
  if (revokedTokens.has(token)) {
    return null;
  }

  const cached = tokenStore.get(token);
  if (cached) {
    if (Date.now() > cached.expiresAt) {
      tokenStore.delete(token);
      return null;
    }
    return cached.userId;
  }

  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const lastDotIndex = decoded.lastIndexOf(".");
    if (lastDotIndex === -1) return null;
    const payload = decoded.slice(0, lastDotIndex);
    const sig = decoded.slice(lastDotIndex + 1);

    const expectedSig = createHmac("sha256", SESSION_SECRET).update(payload).digest("hex");
    const sigBuffer = Buffer.from(sig);
    const expectedBuffer = Buffer.from(expectedSig);
    if (sigBuffer.length !== expectedBuffer.length || !timingSafeEqual(sigBuffer, expectedBuffer)) {
      return null;
    }

    const [userIdStr, issuedAtStr] = payload.split(":");
    const userId = parseInt(userIdStr, 10);
    const issuedAt = parseInt(issuedAtStr, 10);
    if (isNaN(userId) || isNaN(issuedAt)) return null;
    if (Date.now() - issuedAt > TOKEN_TTL_MS) return null;

    tokenStore.set(token, { userId, expiresAt: issuedAt + TOKEN_TTL_MS });
    return userId;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const hashBuffer = Buffer.from(hash, "hex");
  const suppliedHash = scryptSync(password, salt, 64);
  if (hashBuffer.length !== suppliedHash.length) return false;
  return timingSafeEqual(hashBuffer, suppliedHash);
}

// Get permissions for a role
async function getRolePermissions(roleId: number | null, isSuperAdmin: boolean): Promise<string[]> {
  if (isSuperAdmin) {
    // Super Admin has all permissions
    const allPerms = await db.select({ key: permissionsTable.key }).from(permissionsTable);
    return allPerms.map((p: any) => p.key);
  }

  if (!roleId) return [];

  const rels = await db
    .select({ permId: rolePermissionsTable.permissionId })
    .from(rolePermissionsTable)
    .where(eq(rolePermissionsTable.roleId, roleId));

  if (rels.length === 0) return [];

  const permIds = rels.map((r: any) => r.permId);
  const perms = await db
    .select({ key: permissionsTable.key })
    .from(permissionsTable)
    .where(inArray(permissionsTable.id, permIds));

  return perms.map((p: any) => p.key);
}

// Auth middleware
export async function requireAuth(req: any, res: any, next: any): Promise<void> {
  const authHeader = req.headers.authorization as string | undefined;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const userId = verifyToken(token);
  if (!userId) {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) {
    res.status(401).json({ error: "User not found" });
    return;
  }

  if (user.status === "SUSPENDED" || user.status === "INACTIVE") {
    res.status(403).json({ error: "User account is suspended" });
    return;
  }

  req.user = user;
  req.pharmacyId = user.pharmacyId;
  next();
}

// Helper to provision demo accounts ONLY when explicitly enabled or in non-production, and NEVER reset existing passwords
async function ensureDemoAccount(username: string): Promise<any | null> {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEMO_ACCOUNTS !== "true") {
    return null;
  }
  try {
    let [pharmacy] = await db.select().from(pharmaciesTable).where(eq(pharmaciesTable.id, 1));
    if (!pharmacy) {
      [pharmacy] = await db.insert(pharmaciesTable).values({
        name: "Demo Pharmacy",
        address: "Main Street, Demo City",
        phone: "+977 9800000000",
        email: "contact@medisaas.app",
        status: "ACTIVE"
      }).onConflictDoNothing().returning();
    }
    const pharmId = pharmacy?.id ?? 1;

    if (username === "admin" || username === "superadmin") {
      const [existing] = await db.select().from(usersTable).where(eq(usersTable.username, username));
      if (existing) return null; // Never overwrite existing user's password
      const isSuper = username === "superadmin";
      const [newUser] = await db.insert(usersTable).values({
        pharmacyId: isSuper ? null : pharmId,
        username,
        passwordHash: hashPassword("admin123"),
        name: isSuper ? "SaaS Super Admin" : "Pharmacy Admin",
        role: "admin",
        isSuperAdmin: isSuper,
        status: "ACTIVE"
      }).returning();
      return newUser;
    }

    if (username === "cashier") {
      const [existing] = await db.select().from(usersTable).where(eq(usersTable.username, "cashier"));
      if (existing) return null; // Never overwrite existing user's password
      const [newUser] = await db.insert(usersTable).values({
        pharmacyId: pharmId,
        username: "cashier",
        passwordHash: hashPassword("cashier123"),
        name: "Main Counter Cashier",
        role: "cashier",
        isSuperAdmin: false,
        status: "ACTIVE"
      }).returning();
      return newUser;
    }
  } catch (err) {
    console.error("Auto-provision demo account failed:", err);
  }
  return null;
}

router.post("/auth/login", async (req, res): Promise<void> => {
  const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
  if (!checkRateLimit(`login:${clientIp}`, 15, 15 * 60 * 1000)) {
    res.status(429).json({ error: "Too many login attempts. Please try again later." });
    return;
  }

  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const username = parsed.data.username.trim().toLowerCase();
  const password = parsed.data.password.trim();

  let [user] = await db.select().from(usersTable).where(eq(usersTable.username, username));
  let valid = user ? verifyPassword(password, user.passwordHash) : false;

  if (!user && (username === "admin" || username === "cashier" || username === "superadmin")) {
    const expectedPassword = username === "cashier" ? "cashier123" : "admin123";
    if (password === expectedPassword) {
      user = await ensureDemoAccount(username);
      if (user) {
        valid = true;
      }
    }
  }

  if (!user || !valid) {
    await recordAuditLog({
      pharmacyId: user?.pharmacyId ?? null,
      userId: user?.id ?? null,
      action: "LOGIN_FAILED",
      entityType: "auth",
      details: { username },
      ipAddress: clientIp,
    });
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }

  if (user.status === "SUSPENDED" || user.status === "INACTIVE") {
    res.status(403).json({ error: "User account is suspended or inactive" });
    return;
  }

  // Load pharmacy info if not superadmin
  let pharmacyName = null;
  if (user.pharmacyId) {
    const [pharmacy] = await db.select().from(pharmaciesTable).where(eq(pharmaciesTable.id, user.pharmacyId));
    pharmacyName = pharmacy?.name ?? null;
  }

  const permissions = await getRolePermissions(user.roleId, user.isSuperAdmin);
  const token = generateToken(user.id);

  await recordAuditLog({
    pharmacyId: user.pharmacyId,
    userId: user.id,
    action: "LOGIN_SUCCESS",
    entityType: "auth",
    entityId: user.id,
    ipAddress: clientIp,
  });

  res.json({
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      pharmacyId: user.pharmacyId,
      pharmacyName,
      roleId: user.roleId,
      isSuperAdmin: user.isSuperAdmin,
      status: user.status,
      permissions,
    },
    token,
  });
});

router.get("/auth/me", requireAuth, async (req: any, res): Promise<void> => {
  const user = req.user;

  let pharmacyName = null;
  let pharmacyLogo = null;
  if (user.pharmacyId) {
    const [pharmacy] = await db.select().from(pharmaciesTable).where(eq(pharmaciesTable.id, user.pharmacyId));
    pharmacyName = pharmacy?.name ?? null;
    pharmacyLogo = pharmacy?.logo ?? null;
  }

  const permissions = await getRolePermissions(user.roleId, user.isSuperAdmin);

  res.json({
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    pharmacyId: user.pharmacyId,
    pharmacyName,
    pharmacyLogo,
    roleId: user.roleId,
    isSuperAdmin: user.isSuperAdmin,
    status: user.status,
    permissions,
  });
});

router.post("/auth/logout", requireAuth, async (req: any, res): Promise<void> => {
  const authHeader = req.headers.authorization as string | undefined;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (token) {
    tokenStore.delete(token);
    revokedTokens.add(token);
  }
  await recordAuditLog({
    pharmacyId: req.user.pharmacyId,
    userId: req.user.id,
    action: "LOGOUT",
    entityType: "auth",
    entityId: req.user.id,
    ipAddress: req.ip || req.socket?.remoteAddress || null,
  });
  res.json({ success: true });
});

router.post("/auth/change-password", requireAuth, async (req: any, res): Promise<void> => {
  const { currentPassword, newPassword } = req.body ?? {};
  const curr = currentPassword ? String(currentPassword).trim() : "";
  const nextPw = newPassword ? String(newPassword).trim() : "";

  if (!curr || !nextPw) {
    res.status(400).json({ error: "Current password and new password are required." });
    return;
  }
  if (nextPw.length < 6 || nextPw.length > 128) {
    res.status(400).json({ error: "New password must be between 6 and 128 characters." });
    return;
  }
  if (!verifyPassword(curr, req.user.passwordHash)) {
    res.status(401).json({ error: "Current password is incorrect." });
    return;
  }

  await db
    .update(usersTable)
    .set({ passwordHash: hashPassword(nextPw) })
    .where(eq(usersTable.id, req.user.id));

  await recordAuditLog({
    pharmacyId: req.user.pharmacyId,
    userId: req.user.id,
    action: "PASSWORD_CHANGED",
    entityType: "user",
    entityId: req.user.id,
    ipAddress: req.ip || req.socket?.remoteAddress || null,
  });

  res.json({ success: true });
});

router.post("/auth/forgot-password", async (req, res): Promise<void> => {
  const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
  if (!checkRateLimit(`forgot:${clientIp}`, 5, 15 * 60 * 1000)) {
    res.status(429).json({ error: "Too many password reset requests. Please try again later." });
    return;
  }

  const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : "";
  if (!email) {
    res.status(400).json({ error: "Email address is required." });
    return;
  }

  // Always return generic success message to prevent account enumeration
  const [user] = await db.select().from(usersTable).where(eq(usersTable.username, email));
  if (user && user.status === "ACTIVE") {
    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await db.insert(passwordResetTokensTable).values({
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    await recordAuditLog({
      pharmacyId: user.pharmacyId,
      userId: user.id,
      action: "PASSWORD_RESET_REQUESTED",
      entityType: "auth",
      entityId: user.id,
      ipAddress: clientIp,
    });
  }

  res.json({
    success: true,
    message: "If an account with that email exists, password reset instructions have been issued.",
  });
});

router.post("/auth/reset-password", async (req, res): Promise<void> => {
  const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
  if (!checkRateLimit(`reset:${clientIp}`, 10, 15 * 60 * 1000)) {
    res.status(429).json({ error: "Too many reset attempts. Please try again later." });
    return;
  }

  const token = req.body?.token ? String(req.body.token).trim() : "";
  const newPassword = req.body?.newPassword ? String(req.body.newPassword).trim() : "";

  if (!token || !newPassword) {
    res.status(400).json({ error: "Reset token and new password are required." });
    return;
  }
  if (newPassword.length < 6 || newPassword.length > 128) {
    res.status(400).json({ error: "Password must be between 6 and 128 characters." });
    return;
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const [resetRecord] = await db
    .select()
    .from(passwordResetTokensTable)
    .where(
      and(
        eq(passwordResetTokensTable.tokenHash, tokenHash),
        isNull(passwordResetTokensTable.usedAt),
        gt(passwordResetTokensTable.expiresAt, new Date())
      )
    );

  if (!resetRecord) {
    res.status(400).json({ error: "Invalid or expired reset token." });
    return;
  }

  await db.transaction(async (tx: any) => {
    await tx
      .update(usersTable)
      .set({ passwordHash: hashPassword(newPassword) })
      .where(eq(usersTable.id, resetRecord.userId));

    await tx
      .update(passwordResetTokensTable)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokensTable.id, resetRecord.id));
  });

  await recordAuditLog({
    userId: resetRecord.userId,
    action: "PASSWORD_RESET_COMPLETED",
    entityType: "auth",
    entityId: resetRecord.userId,
    ipAddress: clientIp,
  });

  res.json({ success: true });
});

export { router as authRouter };
export default router;
