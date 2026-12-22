import { Router, type IRouter } from "express";
import {
  db,
  ensureSystemCatalog,
  pharmaciesTable,
  usersTable,
  rolesTable,
  permissionsTable,
  rolePermissionsTable,
  subscriptionsTable,
  plansTable,
  categoriesTable,
  pharmacyRequestsTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword, generateToken, checkRateLimit } from "./auth";
import { logger } from "../lib/logger";
import { recordAuditLog } from "../lib/audit";

const router: IRouter = Router();

export const TRIAL_DAYS = 30; // 1-month free trial
const ALLOWED_TRIAL_PLANS = new Set(["starter", "professional", "business"]);

export interface ProvisionTenantInput {
  pharmacyName: string;
  adminName: string;
  username: string;
  password: string;
  email?: string | null;
  address?: string | null;
  phone?: string | null;
  planId?: string;
  trialDays?: number;
}

export async function provisionPharmacyTenant(input: ProvisionTenantInput) {
  await ensureSystemCatalog();

  const normalizedUsername = input.username.trim().toLowerCase();
  const [existingUser] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.username, normalizedUsername));

  if (existingUser) {
    throw new Error("CONFLICT:An account with this username/email already exists.");
  }

  const candidatePlan =
    typeof input.planId === "string" && ALLOWED_TRIAL_PLANS.has(input.planId.trim().toLowerCase())
      ? input.planId.trim().toLowerCase()
      : "professional";
  const [plan] = await db.select().from(plansTable).where(eq(plansTable.id, candidatePlan));
  const finalPlanId = plan ? plan.id : "professional";
  const days = input.trialDays ?? TRIAL_DAYS;

  return db.transaction(async (tx: any) => {
    const [pharmacy] = await tx
      .insert(pharmaciesTable)
      .values({
        name: input.pharmacyName.trim(),
        address: input.address ? input.address.trim() : null,
        phone: input.phone ? input.phone.trim() : null,
        email: input.email ? input.email.trim().toLowerCase() : normalizedUsername,
        status: "ACTIVE",
      })
      .returning();

    const allPerms = await tx.select().from(permissionsTable);

    const [adminRole] = await tx
      .insert(rolesTable)
      .values({
        pharmacyId: pharmacy.id,
        name: "Pharmacy Admin",
        description: "Primary Administrator with full access",
        isSystem: true,
      })
      .returning();

    for (const p of allPerms) {
      await tx
        .insert(rolePermissionsTable)
        .values({ roleId: adminRole.id, permissionId: p.id })
        .onConflictDoNothing();
    }

    const [pharmacistRole] = await tx
      .insert(rolesTable)
      .values({
        pharmacyId: pharmacy.id,
        name: "Pharmacist",
        description: "Inventory, medicines, purchases, and POS billing",
        isSystem: true,
      })
      .returning();

    const pharmacistPermKeys = [
      "dashboard.view",
      "medicine.view",
      "medicine.create",
      "medicine.update",
      "inventory.view",
      "inventory.adjust",
      "sale.view",
      "sale.create",
      "sale.return",
      "purchase.view",
      "purchase.create",
      "supplier.view",
      "customer.view",
      "customer.create",
      "customer.update",
      "report.view",
    ];
    for (const p of allPerms) {
      if (pharmacistPermKeys.includes(p.key)) {
        await tx
          .insert(rolePermissionsTable)
          .values({ roleId: pharmacistRole.id, permissionId: p.id })
          .onConflictDoNothing();
      }
    }

    const [cashierRole] = await tx
      .insert(rolesTable)
      .values({
        pharmacyId: pharmacy.id,
        name: "Cashier",
        description: "Checkout POS and basic sales",
        isSystem: true,
      })
      .returning();

    const cashierPermKeys = [
      "dashboard.view",
      "medicine.view",
      "sale.view",
      "sale.create",
      "customer.view",
      "customer.create",
    ];
    for (const p of allPerms) {
      if (cashierPermKeys.includes(p.key)) {
        await tx
          .insert(rolePermissionsTable)
          .values({ roleId: cashierRole.id, permissionId: p.id })
          .onConflictDoNothing();
      }
    }

    const [adminUser] = await tx
      .insert(usersTable)
      .values({
        pharmacyId: pharmacy.id,
        username: normalizedUsername,
        passwordHash: hashPassword(input.password),
        name: input.adminName.trim(),
        role: "admin",
        roleId: adminRole.id,
        isSuperAdmin: false,
        status: "ACTIVE",
      })
      .returning();

    const trialEndDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const [subscription] = await tx
      .insert(subscriptionsTable)
      .values({
        pharmacyId: pharmacy.id,
        planId: finalPlanId,
        status: "TRIAL",
        startDate: new Date(),
        endDate: trialEndDate,
      })
      .returning();

    const defaultCategories = [
      { name: "Tablets & Capsules", description: "Oral solid dosage forms" },
      { name: "Syrups & Liquids", description: "Oral liquid formulations" },
      { name: "Injections & IV", description: "Injectable medications" },
      { name: "Topical & Drops", description: "Creams, ointments, eye/ear drops" },
    ];
    for (const cat of defaultCategories) {
      await tx.insert(categoriesTable).values({
        pharmacyId: pharmacy.id,
        name: cat.name,
        description: cat.description,
      });
    }

    return { pharmacy, adminUser, subscription };
  });
}

// POST /api/public/request-pharmacy - Submit a 1-month free trial request for admin approval & ID/password issuance
router.post("/public/request-pharmacy", async (req, res): Promise<void> => {
  const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
  if (!checkRateLimit(`request:${clientIp}`, 10, 60 * 60 * 1000)) {
    res.status(429).json({ error: "Too many requests. Please try again later." });
    return;
  }

  const { ownerName, adminName, email, pharmacyName, address, phone, planId, notes } = req.body ?? {};
  const trimmedOwner = String(ownerName || adminName || "").trim();
  const trimmedPharmacy = String(pharmacyName || "").trim();
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const trimmedPhone = phone ? String(phone).trim() : null;
  const trimmedAddress = address ? String(address).trim() : null;
  const selectedPlanId =
    typeof planId === "string" && ALLOWED_TRIAL_PLANS.has(planId.trim().toLowerCase())
      ? planId.trim().toLowerCase()
      : "professional";

  if (!trimmedOwner || !trimmedPharmacy || !normalizedEmail) {
    res.status(400).json({ error: "Pharmacy name, owner name, and email are required." });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    res.status(400).json({ error: "Please provide a valid email address." });
    return;
  }

  try {
    const [requestRecord] = await db
      .insert(pharmacyRequestsTable)
      .values({
        pharmacyName: trimmedPharmacy,
        ownerName: trimmedOwner,
        email: normalizedEmail,
        phone: trimmedPhone,
        address: trimmedAddress,
        planId: selectedPlanId,
        notes: notes ? String(notes).trim() : null,
        status: "PENDING",
      })
      .returning();

    await recordAuditLog({
      action: "PHARMACY_REQUEST_SUBMITTED",
      entityType: "pharmacy_request",
      entityId: requestRecord.id,
      details: { pharmacyName: trimmedPharmacy, email: normalizedEmail, planId: selectedPlanId },
      ipAddress: clientIp,
    });

    res.status(201).json({
      success: true,
      request: {
        id: requestRecord.id,
        pharmacyName: requestRecord.pharmacyName,
        status: requestRecord.status,
      },
      message: "Your 1-month free trial request has been submitted. Our team will verify and send your login ID and password.",
    });
  } catch (err) {
    logger.error({ err }, "Failed to submit pharmacy request");
    res.status(500).json({ error: "Failed to submit request. Please try again." });
  }
});

router.post("/public/register-pharmacy", async (req, res): Promise<void> => {
  const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
  if (!checkRateLimit(`register:${clientIp}`, 10, 60 * 60 * 1000)) {
    res.status(429).json({ error: "Too many registration attempts. Please try again later." });
    return;
  }

  const { adminName, email, password, pharmacyName, address, phone, planId } = req.body ?? {};

  const trimmedAdminName = adminName ? String(adminName).trim() : "";
  const trimmedPharmacyName = pharmacyName ? String(pharmacyName).trim() : "";
  const normalizedUsername = email ? String(email).trim().toLowerCase() : "";
  const trimmedPassword = password ? String(password).trim() : "";

  if (!trimmedAdminName || !normalizedUsername || !trimmedPassword || !trimmedPharmacyName) {
    res.status(400).json({
      error: "All required fields (adminName, email, password, pharmacyName) must be provided.",
    });
    return;
  }

  if (trimmedAdminName.length > 120 || trimmedPharmacyName.length > 160 || normalizedUsername.length > 160) {
    res.status(400).json({ error: "Submitted text exceeds maximum allowed length." });
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedUsername)) {
    res.status(400).json({ error: "Please provide a valid email address." });
    return;
  }
  if (trimmedPassword.length < 6 || trimmedPassword.length > 128) {
    res.status(400).json({ error: "Password must be between 6 and 128 characters." });
    return;
  }

  try {
    const result = await provisionPharmacyTenant({
      pharmacyName: trimmedPharmacyName,
      adminName: trimmedAdminName,
      username: normalizedUsername,
      password: trimmedPassword,
      email: normalizedUsername,
      address,
      phone,
      planId,
      trialDays: TRIAL_DAYS,
    });

    await recordAuditLog({
      pharmacyId: result.pharmacy.id,
      userId: result.adminUser.id,
      action: "PHARMACY_REGISTERED",
      entityType: "pharmacy",
      entityId: result.pharmacy.id,
      details: { planId: result.subscription.planId, trialEndDate: result.subscription.endDate },
      ipAddress: clientIp,
    });

    const token = generateToken(result.adminUser.id);

    res.status(201).json({
      success: true,
      pharmacy: {
        id: result.pharmacy.id,
        name: result.pharmacy.name,
        status: result.pharmacy.status,
      },
      user: {
        id: result.adminUser.id,
        username: result.adminUser.username,
        name: result.adminUser.name,
      },
      subscription: {
        id: result.subscription.id,
        planId: result.subscription.planId,
        status: result.subscription.status,
        endDate: result.subscription.endDate?.toISOString() ?? null,
      },
      token,
    });
  } catch (err: any) {
    if (typeof err?.message === "string" && err.message.startsWith("CONFLICT:")) {
      res.status(409).json({ error: "An account with this email address already exists. Please sign in." });
      return;
    }
    if (err?.code === "23505") {
      res.status(409).json({ error: "An account with this email address already exists. Please sign in." });
      return;
    }
    logger.error({ err }, "Failed to register pharmacy account");
    res.status(500).json({ error: "Failed to register pharmacy account. Please try again." });
  }
});

export default router;
