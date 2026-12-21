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
} from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword, generateToken, checkRateLimit } from "./auth";
import { logger } from "../lib/logger";
import { recordAuditLog } from "../lib/audit";

const router: IRouter = Router();

const TRIAL_DAYS = 14;
const ALLOWED_TRIAL_PLANS = new Set(["starter", "professional", "business"]);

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
  const trimmedAddress = address ? String(address).trim() : null;
  const trimmedPhone = phone ? String(phone).trim() : null;
  const selectedPlanId =
    typeof planId === "string" && ALLOWED_TRIAL_PLANS.has(planId.trim().toLowerCase())
      ? planId.trim().toLowerCase()
      : "professional";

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
    // Ensure permissions and plans catalog exist before provisioning
    await ensureSystemCatalog();

    // Check if username / email already exists
    const [existingUser] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.username, normalizedUsername));

    if (existingUser) {
      res.status(409).json({ error: "An account with this email address already exists. Please sign in." });
      return;
    }

    // Verify selected plan exists (fallback to professional if missing)
    const [plan] = await db.select().from(plansTable).where(eq(plansTable.id, selectedPlanId));
    const finalPlanId = plan ? plan.id : "professional";

    const result = await db.transaction(async (tx: any) => {
      // 1. Create Pharmacy Tenant
      const [pharmacy] = await tx
        .insert(pharmaciesTable)
        .values({
          name: trimmedPharmacyName,
          address: trimmedAddress,
          phone: trimmedPhone,
          email: normalizedUsername,
          status: "ACTIVE",
        })
        .returning();

      // 2. Provision System Default Roles & Permissions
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
          .values({
            roleId: adminRole.id,
            permissionId: p.id,
          })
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
            .values({
              roleId: pharmacistRole.id,
              permissionId: p.id,
            })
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
            .values({
              roleId: cashierRole.id,
              permissionId: p.id,
            })
            .onConflictDoNothing();
        }
      }

      // 3. Create Admin Owner User
      const [adminUser] = await tx
        .insert(usersTable)
        .values({
          pharmacyId: pharmacy.id,
          username: normalizedUsername,
          passwordHash: hashPassword(trimmedPassword),
          name: trimmedAdminName,
          role: "admin",
          roleId: adminRole.id,
          isSuperAdmin: false,
          status: "ACTIVE",
        })
        .returning();

      // 4. Initialize 14-day Free Trial Subscription
      const trialEndDate = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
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

      // 5. Seed starter medicine categories for immediate usability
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
    // Handle concurrent duplicate username race condition cleanly
    if (err?.code === "23505") {
      res.status(409).json({ error: "An account with this email address already exists. Please sign in." });
      return;
    }
    logger.error({ err }, "Failed to register pharmacy account");
    res.status(500).json({ error: "Failed to register pharmacy account. Please try again." });
  }
});

export default router;
