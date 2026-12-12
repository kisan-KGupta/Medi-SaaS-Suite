import { Router, type IRouter } from "express";
import {
  db,
  pharmaciesTable,
  usersTable,
  rolesTable,
  permissionsTable,
  rolePermissionsTable
} from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword, generateToken, checkRateLimit } from "./auth";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.post("/public/register-pharmacy", async (req, res): Promise<void> => {
  const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
  if (!checkRateLimit(`register:${clientIp}`, 10, 60 * 60 * 1000)) {
    res.status(429).json({ error: "Too many registration attempts. Please try again later." });
    return;
  }

  const { adminName, email, password, pharmacyName, address, phone } = req.body ?? {};

  const trimmedAdminName = adminName ? String(adminName).trim() : "";
  const trimmedPharmacyName = pharmacyName ? String(pharmacyName).trim() : "";
  const normalizedUsername = email ? String(email).trim().toLowerCase() : "";
  const trimmedPassword = password ? String(password).trim() : "";

  if (!trimmedAdminName || !normalizedUsername || !trimmedPassword || !trimmedPharmacyName) {
    res.status(400).json({ error: "All required fields (adminName, email, password, pharmacyName) must be provided." });
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedUsername)) {
    res.status(400).json({ error: "Please provide a valid email address." });
    return;
  }
  if (trimmedPassword.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters." });
    return;
  }

  try {
    // Check if username / email already exists
    const [existingUser] = await db.select().from(usersTable).where(eq(usersTable.username, normalizedUsername));
    if (existingUser) {
      res.status(400).json({ error: "An account with this email address already exists. Please log in." });
      return;
    }

    const result = await db.transaction(async (tx: any) => {
      // 1. Create Pharmacy Tenant
      const [pharmacy] = await tx.insert(pharmaciesTable).values({
        name: trimmedPharmacyName,
        address: address ? String(address).trim() : null,
        phone: phone ? String(phone).trim() : null,
        email: normalizedUsername,
        status: "ACTIVE",
      }).returning();

      // 2. Provision System Default Permissions for Admin Role
      const allPerms = await tx.select().from(permissionsTable);
      const [adminRole] = await tx.insert(rolesTable).values({
        pharmacyId: pharmacy.id,
        name: "Pharmacy Admin",
        description: "Primary Administrator with full access",
        isSystem: true,
      }).returning();

      for (const p of allPerms) {
        await tx.insert(rolePermissionsTable).values({
          roleId: adminRole.id,
          permissionId: p.id,
        }).onConflictDoNothing();
      }

      // Provision Cashier Role
      const [cashierRole] = await tx.insert(rolesTable).values({
        pharmacyId: pharmacy.id,
        name: "Cashier",
        description: "Checkout POS and basic sales",
        isSystem: true,
      }).returning();

      const cashierPermKeys = ["dashboard.view", "sale.view", "sale.create", "customer.view", "customer.create"];
      for (const p of allPerms) {
        if (cashierPermKeys.includes(p.key)) {
          await tx.insert(rolePermissionsTable).values({
            roleId: cashierRole.id,
            permissionId: p.id,
          }).onConflictDoNothing();
        }
      }

      // 3. Create Admin User
      const [adminUser] = await tx.insert(usersTable).values({
        pharmacyId: pharmacy.id,
        username: normalizedUsername,
        passwordHash: hashPassword(trimmedPassword),
        name: trimmedAdminName,
        role: "admin",
        roleId: adminRole.id,
        isSuperAdmin: false,
        status: "ACTIVE",
      }).returning();

      return { pharmacy, adminUser };
    });

    // Generate login bearer token
    const token = generateToken(result.adminUser.id);

    res.status(201).json({
      success: true,
      pharmacy: { id: result.pharmacy.id, name: result.pharmacy.name },
      user: { id: result.adminUser.id, username: result.adminUser.username, name: result.adminUser.name },
      token,
    });
  } catch (err: any) {
    logger.error({ err }, "Failed to register pharmacy account");
    res.status(500).json({ error: "Failed to register pharmacy account." });
  }
});

export default router;
