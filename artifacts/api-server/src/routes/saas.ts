import { Router, type IRouter } from "express";
import { randomBytes } from "crypto";
import { eq, sql, desc, and } from "drizzle-orm";
import {
  db,
  pharmaciesTable,
  plansTable,
  subscriptionsTable,
  usersTable,
  rolesTable,
  permissionsTable,
  rolePermissionsTable,
  auditLogsTable,
  pharmacyRequestsTable
} from "@workspace/db";
import { requireAuth, hashPassword } from "./auth";
import { requirePermission } from "../middlewares/rbac";
import { subscriptionCheckMiddleware } from "../middlewares/subscription";
import { recordAuditLog } from "../lib/audit";
import { provisionPharmacyTenant, TRIAL_DAYS } from "./onboarding";

function generateReadablePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(10);
  let out = "AoS@";
  for (let i = 0; i < 8; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function calcDaysRemaining(endDate: Date | null): number | null {
  if (!endDate) return null;
  return Math.ceil((endDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
}

const router: IRouter = Router();

function parsePositiveInt(val: string): number | null {
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function isValidLogoUrl(logo: unknown): boolean {
  if (logo === null || logo === "") return true;
  if (typeof logo !== "string") return false;
  if (logo.length > 2 * 1024 * 1024) return false;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(logo)) return true;
  if (/^https?:\/\//i.test(logo)) return true;
  return false;
}

// GET /api/pharmacy/settings - Fetch active pharmacy settings
router.get("/pharmacy/settings", requireAuth, async (req: any, res): Promise<void> => {
  const pharmacyId = req.pharmacyId;
  if (!pharmacyId) {
    res.json({
      name: "AushadhiOS Platform",
      address: "Cloud Workspace",
      phone: "",
      email: "support@pharmora.app",
      logo: "",
    });
    return;
  }
  const [pharmacy] = await db.select().from(pharmaciesTable).where(eq(pharmaciesTable.id, pharmacyId));
  if (!pharmacy) {
    res.status(404).json({ error: "Pharmacy not found" });
    return;
  }
  res.json(pharmacy);
});

// GET /api/pharmacy/subscription - Fetch active pharmacy subscription & plan
router.get("/pharmacy/subscription", requireAuth, async (req: any, res): Promise<void> => {
  const pharmacyId = req.user.pharmacyId;
  if (!pharmacyId) {
    res.json({ status: "ACTIVE", planId: "platform", planName: "Super Admin" });
    return;
  }
  const [sub] = await db
    .select()
    .from(subscriptionsTable)
    .where(eq(subscriptionsTable.pharmacyId, pharmacyId));
  if (!sub) {
    res.json({ status: "TRIAL", planId: "professional", planName: "Professional (Trial)" });
    return;
  }
  const [plan] = await db.select().from(plansTable).where(eq(plansTable.id, sub.planId));
  res.json({
    id: sub.id,
    planId: sub.planId,
    planName: plan?.name ?? sub.planId,
    priceMonthly: plan?.priceMonthly ?? "0.00",
    priceYearly: plan?.priceYearly ?? "0.00",
    features: plan?.features ?? [],
    status: sub.status,
    startDate: sub.startDate.toISOString(),
    endDate: sub.endDate ? sub.endDate.toISOString() : null,
  });
});

// PATCH /api/pharmacy/settings - Update active pharmacy settings
router.patch("/pharmacy/settings", requireAuth, subscriptionCheckMiddleware, requirePermission("settings.update"), async (req: any, res): Promise<void> => {
  const pharmacyId = req.pharmacyId;
  if (!pharmacyId && !req.user.isSuperAdmin) {
    res.status(403).json({ error: "Pharmacy tenant missing" });
    return;
  }
  const targetPharmacyId = pharmacyId ?? 1;

  const { name, logo, address, phone, email } = req.body;
  if (logo !== undefined && !isValidLogoUrl(logo)) {
    res.status(400).json({ error: "Invalid logo format. Only PNG, JPG, WEBP data URLs or HTTP(S) URLs are allowed." });
    return;
  }

  const updateFields: Record<string, any> = {};
  if (name !== undefined) updateFields.name = String(name).trim();
  if (logo !== undefined) updateFields.logo = logo;
  if (address !== undefined) updateFields.address = address;
  if (phone !== undefined) updateFields.phone = phone;
  if (email !== undefined) updateFields.email = email;

  let [updated] = await db.update(pharmaciesTable)
    .set(updateFields)
    .where(eq(pharmaciesTable.id, targetPharmacyId))
    .returning();

  if (!updated) {
    // If demo pharmacy ID 1 doesn't exist yet, insert it
    [updated] = await db.insert(pharmaciesTable).values({
      name: name || "Demo Pharmacy",
      address: address || "Main Street, Demo City",
      phone: phone || "+977 9800000000",
      email: email || "contact@medisaas.app",
      logo: logo || null,
      status: "ACTIVE",
    }).returning();
  }

  res.json(updated);
});

// Middleware to ensure user is SaaS Super Admin
function requireSuperAdmin(req: any, res: any, next: any): void {
  if (!req.user || !req.user.isSuperAdmin) {
    res.status(403).json({ error: "Forbidden: SaaS Super Admin access required." });
    return;
  }
  next();
}

// GET /api/saas/dashboard - SaaS Super Admin Stats
router.get("/saas/dashboard", requireAuth, requireSuperAdmin, async (_req, res): Promise<void> => {
  const [totalRes, activeRes, suspendedRes, activeSubRes] = await Promise.all([
    db.execute(sql`SELECT COUNT(*) as count FROM pharmacies`),
    db.execute(sql`SELECT COUNT(*) as count FROM pharmacies WHERE status = 'ACTIVE'`),
    db.execute(sql`SELECT COUNT(*) as count FROM pharmacies WHERE status = 'SUSPENDED'`),
    db.execute(sql`SELECT COUNT(*) as count FROM subscriptions WHERE status = 'ACTIVE' OR status = 'TRIAL'`),
  ]);

  const row = (r: any) => (r as any).rows?.[0] ?? (r as any)[0] ?? {};

  res.json({
    totalPharmacies: parseInt(row(totalRes).count ?? "0"),
    activePharmacies: parseInt(row(activeRes).count ?? "0"),
    suspendedPharmacies: parseInt(row(suspendedRes).count ?? "0"),
    activeSubscriptions: parseInt(row(activeSubRes).count ?? "0"),
  });
});

// GET /api/saas/pharmacies - List all pharmacies
router.get("/saas/pharmacies", requireAuth, requireSuperAdmin, async (_req, res): Promise<void> => {
  const pharmacies = await db.select().from(pharmaciesTable).orderBy(sql`${pharmaciesTable.createdAt} DESC`);

  const results = await Promise.all(
    pharmacies.map(async (p: any) => {
      const [sub] = await db.select().from(subscriptionsTable).where(eq(subscriptionsTable.pharmacyId, p.id));
      const [adminUser] = await db.select().from(usersTable).where(eq(usersTable.pharmacyId, p.id));
      let planName = "Trial / None";
      if (sub) {
        const [plan] = await db.select().from(plansTable).where(eq(plansTable.id, sub.planId));
        if (plan) planName = plan.name;
      }

      return {
        id: p.id,
        name: p.name,
        address: p.address,
        phone: p.phone,
        email: p.email,
        logo: p.logo,
        status: p.status,
        planName,
        subscriptionId: sub?.id ?? null,
        subscriptionStatus: sub?.status ?? "TRIAL",
        subscriptionEndDate: sub?.endDate ? sub.endDate.toISOString() : null,
        daysRemaining: calcDaysRemaining(sub?.endDate ?? null),
        adminUserId: adminUser?.id ?? null,
        adminEmail: adminUser?.username ?? p.email,
        createdAt: p.createdAt.toISOString(),
      };
    })
  );

  res.json(results);
});

// POST /api/saas/pharmacies - Create new pharmacy (Onboarding by Super Admin)
router.post("/saas/pharmacies", requireAuth, requireSuperAdmin, async (req, res): Promise<void> => {
  const { name, logo, address, phone, email, adminName, adminEmail, adminPassword, planId } = req.body;

  if (!name || !adminEmail || !adminPassword) {
    res.status(400).json({ error: "Pharmacy name, admin email, and password are required" });
    return;
  }

  const normalizedAdminUsername = String(adminEmail).trim().toLowerCase();
  const [existingAdmin] = await db.select().from(usersTable).where(eq(usersTable.username, normalizedAdminUsername));
  if (existingAdmin) {
    res.status(400).json({ error: "A user with this email/username already exists" });
    return;
  }

  // 1. Create pharmacy
  const [pharmacy] = await db.insert(pharmaciesTable).values({
    name,
    logo: logo || null,
    address: address || null,
    phone: phone || null,
    email: email || normalizedAdminUsername,
    status: "ACTIVE",
  }).returning();

  // 2. Create default Admin Role for this pharmacy
  const allPerms = await db.select().from(permissionsTable);
  const [adminRole] = await db.insert(rolesTable).values({
    pharmacyId: pharmacy.id,
    name: "Pharmacy Admin",
    description: "Full pharmacy administrator privileges",
    isSystem: true,
  }).returning();

  for (const p of allPerms) {
    await db.insert(rolePermissionsTable).values({
      roleId: adminRole.id,
      permissionId: p.id,
    }).onConflictDoNothing();
  }

  // 3. Create Admin User
  const [adminUser] = await db.insert(usersTable).values({
    pharmacyId: pharmacy.id,
    username: normalizedAdminUsername,
    passwordHash: hashPassword(adminPassword),
    name: adminName || "Pharmacy Admin",
    role: "admin",
    roleId: adminRole.id,
    isSuperAdmin: false,
    status: "ACTIVE",
  }).returning();

  // 4. Create Subscription
  const [sub] = await db.insert(subscriptionsTable).values({
    pharmacyId: pharmacy.id,
    planId: planId || "professional",
    status: "ACTIVE",
  }).returning();

  res.status(201).json({
    pharmacy: { id: pharmacy.id, name: pharmacy.name, logo: pharmacy.logo, status: pharmacy.status },
    admin: { id: adminUser.id, username: adminUser.username },
    subscription: { id: sub.id, status: sub.status, planId: sub.planId },
  });
});

// PATCH /api/saas/pharmacies/:id - Update Pharmacy Details (Name, Logo, Address, Phone, Email)
router.patch("/saas/pharmacies/:id", requireAuth, requireSuperAdmin, async (req, res): Promise<void> => {
  const pharmacyId = parsePositiveInt(req.params.id);
  if (!pharmacyId) { res.status(400).json({ error: "Invalid pharmacy ID" }); return; }
  const { name, logo, address, phone, email } = req.body;

  if (logo !== undefined && !isValidLogoUrl(logo)) {
    res.status(400).json({ error: "Invalid logo format. Only PNG, JPG, WEBP data URLs or HTTP(S) URLs are allowed." });
    return;
  }

  const updateFields: Record<string, any> = {};
  if (name !== undefined) updateFields.name = String(name).trim();
  if (logo !== undefined) updateFields.logo = logo;
  if (address !== undefined) updateFields.address = address;
  if (phone !== undefined) updateFields.phone = phone;
  if (email !== undefined) updateFields.email = email;

  if (Object.keys(updateFields).length === 0) {
    res.status(400).json({ error: "No fields provided to update" });
    return;
  }

  const [updatedPharmacy] = await db.update(pharmaciesTable)
    .set(updateFields)
    .where(eq(pharmaciesTable.id, pharmacyId))
    .returning();

  if (!updatedPharmacy) {
    res.status(404).json({ error: "Pharmacy not found" });
    return;
  }

  res.json(updatedPharmacy);
});

// PATCH /api/saas/pharmacies/:id/status - Update Pharmacy Status (Activate / Suspend)
router.patch("/saas/pharmacies/:id/status", requireAuth, requireSuperAdmin, async (req, res): Promise<void> => {
  const pharmacyId = parsePositiveInt(req.params.id);
  if (!pharmacyId) { res.status(400).json({ error: "Invalid pharmacy ID" }); return; }
  const { status } = req.body;

  if (!["ACTIVE", "SUSPENDED", "INACTIVE"].includes(status)) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }

  const [pharmacy] = await db.update(pharmaciesTable)
    .set({ status })
    .where(eq(pharmaciesTable.id, pharmacyId))
    .returning();

  if (!pharmacy) {
    res.status(404).json({ error: "Pharmacy not found" });
    return;
  }

  // Also update subscription status if suspended
  if (status === "SUSPENDED") {
    await db.update(subscriptionsTable)
      .set({ status: "SUSPENDED" })
      .where(eq(subscriptionsTable.pharmacyId, pharmacyId));
  } else if (status === "ACTIVE") {
    await db.update(subscriptionsTable)
      .set({ status: "ACTIVE" })
      .where(eq(subscriptionsTable.pharmacyId, pharmacyId));
  }

  await recordAuditLog({
    pharmacyId,
    userId: (req as any).user?.id ?? null,
    action: "PHARMACY_STATUS_CHANGED",
    entityType: "pharmacy",
    entityId: pharmacyId,
    details: { status },
    ipAddress: req.ip || null,
  });

  res.json(pharmacy);
});

// GET /api/saas/plans - List subscription plans
router.get("/saas/plans", requireAuth, requireSuperAdmin, async (_req, res): Promise<void> => {
  const plans = await db.select().from(plansTable).orderBy(plansTable.priceMonthly);
  res.json(plans);
});

// POST /api/saas/plans - Create/Update Plan
router.post("/saas/plans", requireAuth, requireSuperAdmin, async (req, res): Promise<void> => {
  const { id, name, description, priceMonthly, priceYearly, features } = req.body;
  if (!id || !name || !priceMonthly) {
    res.status(400).json({ error: "Plan ID, name, and priceMonthly are required" });
    return;
  }

  const [plan] = await db.insert(plansTable).values({
    id,
    name,
    description: description || null,
    priceMonthly: String(priceMonthly),
    priceYearly: String(priceYearly || priceMonthly),
    features: Array.isArray(features) ? features : [],
    status: "ACTIVE"
  }).onConflictDoUpdate({
    target: plansTable.id,
    set: {
      name,
      description,
      priceMonthly: String(priceMonthly),
      priceYearly: String(priceYearly),
      features,
    }
  }).returning();

  res.json(plan);
});

// GET /api/saas/subscriptions - List subscriptions
router.get("/saas/subscriptions", requireAuth, requireSuperAdmin, async (_req, res): Promise<void> => {
  const subs = await db.select().from(subscriptionsTable);

  const results = await Promise.all(
    subs.map(async (s: any) => {
      const [p] = await db.select({ name: pharmaciesTable.name }).from(pharmaciesTable).where(eq(pharmaciesTable.id, s.pharmacyId));
      const [pl] = await db.select({ name: plansTable.name, priceMonthly: plansTable.priceMonthly }).from(plansTable).where(eq(plansTable.id, s.planId));
      return {
        id: s.id,
        pharmacyId: s.pharmacyId,
        pharmacyName: p?.name ?? "Unknown",
        planId: s.planId,
        planName: pl?.name ?? s.planId,
        priceMonthly: pl?.priceMonthly ?? "0.00",
        status: s.status,
        startDate: s.startDate.toISOString(),
        endDate: s.endDate ? s.endDate.toISOString() : null,
        daysRemaining: calcDaysRemaining(s.endDate ?? null),
      };
    })
  );

  res.json(results);
});

// PATCH /api/saas/subscriptions/:id - Update subscription plan, status, or endDate
router.patch("/saas/subscriptions/:id", requireAuth, requireSuperAdmin, async (req: any, res): Promise<void> => {
  const subId = parsePositiveInt(req.params.id);
  if (!subId) { res.status(400).json({ error: "Invalid subscription ID" }); return; }

  const { planId, status, endDate } = req.body ?? {};
  const updates: Record<string, any> = {};

  if (planId !== undefined) {
    const [plan] = await db.select().from(plansTable).where(eq(plansTable.id, String(planId)));
    if (!plan) { res.status(400).json({ error: "Invalid planId" }); return; }
    updates.planId = plan.id;
  }
  if (status !== undefined) {
    if (!["TRIAL", "ACTIVE", "EXPIRED", "SUSPENDED", "CANCELLED"].includes(status)) {
      res.status(400).json({ error: "Invalid subscription status" });
      return;
    }
    updates.status = status;
  }
  if (endDate !== undefined) {
    updates.endDate = endDate ? new Date(endDate) : null;
  }

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No valid fields provided" });
    return;
  }

  const [updated] = await db
    .update(subscriptionsTable)
    .set(updates)
    .where(eq(subscriptionsTable.id, subId))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Subscription not found" });
    return;
  }

  await recordAuditLog({
    pharmacyId: updated.pharmacyId,
    userId: req.user?.id ?? null,
    action: "SUBSCRIPTION_UPDATED",
    entityType: "subscription",
    entityId: updated.id,
    details: updates,
    ipAddress: req.ip || null,
  });

  res.json(updated);
});

// PATCH /api/saas/pharmacies/:id/credentials - Super Admin sets or resets a pharmacy admin's ID & Password
router.patch("/saas/pharmacies/:id/credentials", requireAuth, requireSuperAdmin, async (req: any, res): Promise<void> => {
  const pharmacyId = parsePositiveInt(req.params.id);
  if (!pharmacyId) { res.status(400).json({ error: "Invalid pharmacy ID" }); return; }

  const { username, password, autoGenerate } = req.body ?? {};
  const [adminUser] = await db
    .select()
    .from(usersTable)
    .where(and(eq(usersTable.pharmacyId, pharmacyId), eq(usersTable.role, "admin")));

  if (!adminUser) {
    res.status(404).json({ error: "Pharmacy admin user not found" });
    return;
  }

  const updates: Record<string, any> = {};
  let plainPassword: string | null = null;

  if (username !== undefined && String(username).trim()) {
    const normalized = String(username).trim().toLowerCase();
    if (normalized !== adminUser.username) {
      const [conflict] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.username, normalized));
      if (conflict) {
        res.status(409).json({ error: "This username/email is already taken" });
        return;
      }
      updates.username = normalized;
    }
  }

  if (autoGenerate) {
    plainPassword = generateReadablePassword();
    updates.passwordHash = hashPassword(plainPassword);
  } else if (password !== undefined && String(password).trim()) {
    const trimmedPw = String(password).trim();
    if (trimmedPw.length < 6 || trimmedPw.length > 128) {
      res.status(400).json({ error: "Password must be between 6 and 128 characters" });
      return;
    }
    plainPassword = trimmedPw;
    updates.passwordHash = hashPassword(trimmedPw);
  }

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "Provide a new username, password, or autoGenerate=true" });
    return;
  }

  const [updatedUser] = await db
    .update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, adminUser.id))
    .returning();

  await recordAuditLog({
    pharmacyId,
    userId: req.user.id,
    action: "ADMIN_RESET_CREDENTIALS",
    entityType: "user",
    entityId: updatedUser.id,
    details: { username: updatedUser.username, passwordReset: Boolean(plainPassword) },
    ipAddress: req.ip || null,
  });

  res.json({
    success: true,
    username: updatedUser.username,
    password: plainPassword,
  });
});

// GET /api/saas/requests - List pharmacy trial account requests
router.get("/saas/requests", requireAuth, requireSuperAdmin, async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(pharmacyRequestsTable)
    .orderBy(desc(pharmacyRequestsTable.createdAt));

  res.json(
    rows.map((r: any) => ({
      id: r.id,
      pharmacyName: r.pharmacyName,
      ownerName: r.ownerName,
      email: r.email,
      phone: r.phone,
      address: r.address,
      planId: r.planId,
      notes: r.notes,
      status: r.status,
      pharmacyId: r.pharmacyId,
      generatedUsername: r.generatedUsername,
      createdAt: r.createdAt.toISOString(),
      reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
    }))
  );
});

// POST /api/saas/requests/:id/approve - Approve request, generate ID/password, and start 1-month free trial
router.post("/saas/requests/:id/approve", requireAuth, requireSuperAdmin, async (req: any, res): Promise<void> => {
  const reqId = parsePositiveInt(req.params.id);
  if (!reqId) { res.status(400).json({ error: "Invalid request ID" }); return; }

  const [requestRow] = await db
    .select()
    .from(pharmacyRequestsTable)
    .where(eq(pharmacyRequestsTable.id, reqId));

  if (!requestRow) {
    res.status(404).json({ error: "Request not found" });
    return;
  }
  if (requestRow.status === "APPROVED") {
    res.status(400).json({ error: "Request has already been approved" });
    return;
  }

  const username = req.body?.username
    ? String(req.body.username).trim().toLowerCase()
    : requestRow.email.trim().toLowerCase();
  const password = req.body?.password && String(req.body.password).trim().length >= 6
    ? String(req.body.password).trim()
    : generateReadablePassword();
  const trialDays = Number(req.body?.trialDays) > 0 ? Number(req.body.trialDays) : TRIAL_DAYS;

  try {
    const provisioned = await provisionPharmacyTenant({
      pharmacyName: requestRow.pharmacyName,
      adminName: requestRow.ownerName,
      username,
      password,
      email: requestRow.email,
      address: requestRow.address,
      phone: requestRow.phone,
      planId: requestRow.planId,
      trialDays,
    });

    await db
      .update(pharmacyRequestsTable)
      .set({
        status: "APPROVED",
        pharmacyId: provisioned.pharmacy.id,
        generatedUsername: provisioned.adminUser.username,
        reviewedAt: new Date(),
      })
      .where(eq(pharmacyRequestsTable.id, reqId));

    await recordAuditLog({
      pharmacyId: provisioned.pharmacy.id,
      userId: req.user.id,
      action: "PHARMACY_REQUEST_APPROVED",
      entityType: "pharmacy_request",
      entityId: reqId,
      details: { username: provisioned.adminUser.username, trialDays },
      ipAddress: req.ip || null,
    });

    res.status(201).json({
      success: true,
      pharmacy: { id: provisioned.pharmacy.id, name: provisioned.pharmacy.name },
      credentials: {
        username: provisioned.adminUser.username,
        password,
      },
      subscription: {
        id: provisioned.subscription.id,
        status: provisioned.subscription.status,
        endDate: provisioned.subscription.endDate?.toISOString() ?? null,
      },
    });
  } catch (err: any) {
    if (typeof err?.message === "string" && err.message.startsWith("CONFLICT:")) {
      res.status(409).json({ error: err.message.slice("CONFLICT:".length) });
      return;
    }
    throw err;
  }
});

// POST /api/saas/requests/:id/reject - Reject a pharmacy request
router.post("/saas/requests/:id/reject", requireAuth, requireSuperAdmin, async (req: any, res): Promise<void> => {
  const reqId = parsePositiveInt(req.params.id);
  if (!reqId) { res.status(400).json({ error: "Invalid request ID" }); return; }

  const [updated] = await db
    .update(pharmacyRequestsTable)
    .set({ status: "REJECTED", reviewedAt: new Date() })
    .where(eq(pharmacyRequestsTable.id, reqId))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Request not found" });
    return;
  }

  await recordAuditLog({
    userId: req.user.id,
    action: "PHARMACY_REQUEST_REJECTED",
    entityType: "pharmacy_request",
    entityId: reqId,
    ipAddress: req.ip || null,
  });

  res.json({ success: true, status: updated.status });
});

// GET /api/audit-logs - Tenant-scoped for pharmacy admins, platform-wide for superadmin
router.get("/audit-logs", requireAuth, subscriptionCheckMiddleware, requirePermission("settings.view"), async (req: any, res): Promise<void> => {
  const query = req.user.isSuperAdmin
    ? db.select().from(auditLogsTable).orderBy(desc(auditLogsTable.createdAt)).limit(100)
    : db
        .select()
        .from(auditLogsTable)
        .where(eq(auditLogsTable.pharmacyId, req.user.pharmacyId))
        .orderBy(desc(auditLogsTable.createdAt))
        .limit(100);

  const logs = await query;
  res.json(logs);
});

export default router;
