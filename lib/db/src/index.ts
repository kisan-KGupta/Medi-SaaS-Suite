import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import pg from "pg";
import { eq } from "drizzle-orm";
import { randomBytes, scryptSync } from "crypto";
import fs from "fs";
import path from "path";
import type { PGlite } from "@electric-sql/pglite";
import * as schema from "./schema";

function resolvePgliteDataDir(): string {
  if (process.env.PGLITE_DATA_DIR) {
    return path.resolve(process.env.PGLITE_DATA_DIR);
  }
  if (process.env.VERCEL) {
    return "/tmp/.pglite-data";
  }
  let dir = process.cwd();
  while (true) {
    if (fs.existsSync(path.join(dir, "pnpm-workspace.yaml"))) {
      return path.join(dir, ".pglite-data");
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(process.cwd(), ".pglite-data");
}

const { Pool } = pg;

export let db: any;
export let pool: any = null;
export let dbReady: Promise<void>;

if (process.env.DATABASE_URL) {
  const noSsl =
    process.env.DATABASE_URL.includes("localhost") ||
    process.env.DATABASE_URL.includes("127.0.0.1") ||
    process.env.DATABASE_URL.includes("railway.internal") ||
    process.env.DATABASE_URL.includes("sslmode=disable");

  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: noSsl ? false : { rejectUnauthorized: false }
  });

  pool.on("error", (err: any) => {
    console.error("Postgres pool error:", err?.message || err);
  });

  db = drizzlePg(pool, { schema });
  dbReady = initPostgresSchema(pool)
    .then(() => seedData())
    .catch((err) => {
      console.error("Failed to auto-init Postgres schema:", err);
    });
} else {
  const dataDir = resolvePgliteDataDir();
  console.log(`ℹ️ DATABASE_URL not set — Initializing persistent PGLite at ${dataDir}...`);
  dbReady = Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite")
  ]).then(async ([{ PGlite }, { drizzle: drizzlePglite }]) => {
    const pglite = new PGlite(dataDir);
    db = drizzlePglite({ client: pglite, schema });
    await initPgliteSchema(pglite);
    await seedData();
  }).catch((err) => {
    console.error("Failed to initialize PGLite:", err);
  });
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export async function initPgliteSchema(pglite: PGlite) {
  await pglite.exec(`
    DO $$ BEGIN
      CREATE TYPE pharmacy_status AS ENUM ('ACTIVE', 'SUSPENDED', 'INACTIVE');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN
      CREATE TYPE user_status AS ENUM ('ACTIVE', 'SUSPENDED', 'INACTIVE');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN
      CREATE TYPE role_enum AS ENUM ('admin', 'cashier', 'inventory_manager');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN
      CREATE TYPE subscription_status AS ENUM ('TRIAL', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'CANCELLED');
    EXCEPTION WHEN duplicate_object THEN null; END $$;

    CREATE TABLE IF NOT EXISTS pharmacies (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT,
      phone TEXT,
      email TEXT,
      logo TEXT,
      status pharmacy_status NOT NULL DEFAULT 'ACTIVE',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS roles (
      id SERIAL PRIMARY KEY,
      pharmacy_id INTEGER REFERENCES pharmacies(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT,
      is_system BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS permissions (
      id SERIAL PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      module TEXT NOT NULL,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS role_permissions (
      role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
      permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
      PRIMARY KEY (role_id, permission_id)
    );

    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      price_monthly NUMERIC(12, 2) NOT NULL,
      price_yearly NUMERIC(12, 2) NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      features TEXT[],
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id SERIAL PRIMARY KEY,
      pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
      plan_id TEXT NOT NULL REFERENCES plans(id),
      status subscription_status NOT NULL DEFAULT 'TRIAL',
      start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      end_date TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      pharmacy_id INTEGER REFERENCES pharmacies(id) ON DELETE CASCADE,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role role_enum NOT NULL DEFAULT 'cashier',
      role_id INTEGER REFERENCES roles(id) ON DELETE SET NULL,
      is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
      status user_status NOT NULL DEFAULT 'ACTIVE',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id SERIAL PRIMARY KEY,
      pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      contact_person TEXT,
      phone TEXT,
      email TEXT,
      address TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS medicines (
      id SERIAL PRIMARY KEY,
      pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      generic_name TEXT NOT NULL,
      brand_name TEXT,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      batch_number TEXT NOT NULL,
      barcode TEXT,
      expiry_date DATE NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 0,
      purchase_price NUMERIC(12, 2) NOT NULL,
      selling_price NUMERIC(12, 2) NOT NULL,
      vat_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
      supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
      storage_location TEXT,
      reorder_level INTEGER NOT NULL DEFAULT 10,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS customers (
      id SERIAL PRIMARY KEY,
      pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      address TEXT,
      credit_balance NUMERIC(12, 2) NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS purchases (
      id SERIAL PRIMARY KEY,
      pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
      invoice_number TEXT NOT NULL,
      purchase_date DATE NOT NULL,
      total_amount NUMERIC(12, 2) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS purchase_items (
      id SERIAL PRIMARY KEY,
      purchase_id INTEGER NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
      medicine_id INTEGER NOT NULL REFERENCES medicines(id) ON DELETE RESTRICT,
      medicine_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      purchase_price NUMERIC(12, 2) NOT NULL,
      batch_number TEXT NOT NULL,
      expiry_date DATE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sales (
      id SERIAL PRIMARY KEY,
      pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
      bill_number TEXT NOT NULL,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      customer_name TEXT,
      customer_phone TEXT,
      sale_date DATE NOT NULL,
      subtotal NUMERIC(12, 2) NOT NULL,
      discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      vat_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      total_amount NUMERIC(12, 2) NOT NULL,
      paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      is_credit BOOLEAN NOT NULL DEFAULT FALSE,
      payment_method TEXT NOT NULL DEFAULT 'CASH',
      status TEXT NOT NULL DEFAULT 'COMPLETED',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE sales ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'CASH';
    ALTER TABLE sales ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'COMPLETED';

    CREATE TABLE IF NOT EXISTS sale_items (
      id SERIAL PRIMARY KEY,
      sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
      medicine_id INTEGER NOT NULL REFERENCES medicines(id) ON DELETE RESTRICT,
      medicine_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price NUMERIC(12, 2) NOT NULL,
      discount NUMERIC(12, 2) NOT NULL DEFAULT 0,
      vat_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
      total NUMERIC(12, 2) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id SERIAL PRIMARY KEY,
      pharmacy_id INTEGER REFERENCES pharmacies(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT,
      ip_address TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS pharmacy_requests (
      id SERIAL PRIMARY KEY,
      pharmacy_name TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      address TEXT,
      plan_id TEXT NOT NULL DEFAULT 'professional',
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING',
      pharmacy_id INTEGER REFERENCES pharmacies(id) ON DELETE SET NULL,
      generated_username TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      reviewed_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id SERIAL PRIMARY KEY,
      pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
      medicine_id INTEGER NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      type TEXT NOT NULL,
      quantity_delta INTEGER NOT NULL,
      previous_quantity INTEGER NOT NULL,
      new_quantity INTEGER NOT NULL,
      reference_type TEXT,
      reference_id INTEGER,
      reason TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_medicines_pharmacy_id ON medicines(pharmacy_id);
    CREATE INDEX IF NOT EXISTS idx_medicines_expiry_date ON medicines(pharmacy_id, expiry_date);
    CREATE INDEX IF NOT EXISTS idx_sales_pharmacy_date ON sales(pharmacy_id, sale_date);
    CREATE INDEX IF NOT EXISTS idx_purchases_pharmacy_id ON purchases(pharmacy_id);
    CREATE INDEX IF NOT EXISTS idx_customers_pharmacy_id ON customers(pharmacy_id);
    CREATE INDEX IF NOT EXISTS idx_suppliers_pharmacy_id ON suppliers(pharmacy_id);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_pharmacy_created ON audit_logs(pharmacy_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_stock_movements_pharmacy_med ON stock_movements(pharmacy_id, medicine_id);
  `);
  console.log("✓ PGLite schema initialized");
}

export async function initPostgresSchema(poolClient: any) {
  try {
    await poolClient.query(`
      DO $$ BEGIN
        CREATE TYPE pharmacy_status AS ENUM ('ACTIVE', 'SUSPENDED', 'INACTIVE');
      EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN
        CREATE TYPE user_status AS ENUM ('ACTIVE', 'SUSPENDED', 'INACTIVE');
      EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN
        CREATE TYPE role_enum AS ENUM ('admin', 'cashier', 'inventory_manager');
      EXCEPTION WHEN duplicate_object THEN null; END $$;
      DO $$ BEGIN
        CREATE TYPE subscription_status AS ENUM ('TRIAL', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'CANCELLED');
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      CREATE TABLE IF NOT EXISTS pharmacies (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        address TEXT,
        phone TEXT,
        email TEXT,
        logo TEXT,
        status pharmacy_status NOT NULL DEFAULT 'ACTIVE',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS roles (
        id SERIAL PRIMARY KEY,
        pharmacy_id INTEGER REFERENCES pharmacies(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        description TEXT,
        is_system BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS permissions (
        id SERIAL PRIMARY KEY,
        key TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        module TEXT NOT NULL,
        description TEXT
      );
      CREATE TABLE IF NOT EXISTS role_permissions (
        role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
        permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
        PRIMARY KEY (role_id, permission_id)
      );
      CREATE TABLE IF NOT EXISTS plans (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        price_monthly NUMERIC(12, 2) NOT NULL,
        price_yearly NUMERIC(12, 2) NOT NULL,
        status TEXT NOT NULL DEFAULT 'ACTIVE',
        features TEXT[],
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS subscriptions (
        id SERIAL PRIMARY KEY,
        pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
        plan_id TEXT NOT NULL REFERENCES plans(id),
        status subscription_status NOT NULL DEFAULT 'TRIAL',
        start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        end_date TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        pharmacy_id INTEGER REFERENCES pharmacies(id) ON DELETE CASCADE,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        role role_enum NOT NULL DEFAULT 'cashier',
        role_id INTEGER REFERENCES roles(id) ON DELETE SET NULL,
        is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
        status user_status NOT NULL DEFAULT 'ACTIVE',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS categories (
        id SERIAL PRIMARY KEY,
        pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        description TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS suppliers (
        id SERIAL PRIMARY KEY,
        pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        contact_person TEXT,
        phone TEXT,
        email TEXT,
        address TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS medicines (
        id SERIAL PRIMARY KEY,
        pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        generic_name TEXT NOT NULL,
        brand_name TEXT,
        category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
        batch_number TEXT NOT NULL,
        barcode TEXT,
        expiry_date DATE NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0,
        purchase_price NUMERIC(12, 2) NOT NULL,
        selling_price NUMERIC(12, 2) NOT NULL,
        vat_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
        supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
        storage_location TEXT,
        reorder_level INTEGER NOT NULL DEFAULT 10,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS customers (
        id SERIAL PRIMARY KEY,
        pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        address TEXT,
        credit_balance NUMERIC(12, 2) NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS purchases (
        id SERIAL PRIMARY KEY,
        pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
        supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
        invoice_number TEXT NOT NULL,
        purchase_date DATE NOT NULL,
        total_amount NUMERIC(12, 2) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS purchase_items (
        id SERIAL PRIMARY KEY,
        purchase_id INTEGER NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
        medicine_id INTEGER NOT NULL REFERENCES medicines(id) ON DELETE RESTRICT,
        medicine_name TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        purchase_price NUMERIC(12, 2) NOT NULL,
        batch_number TEXT NOT NULL,
        expiry_date DATE NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sales (
        id SERIAL PRIMARY KEY,
        pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
        bill_number TEXT NOT NULL,
        customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
        customer_name TEXT,
        customer_phone TEXT,
        sale_date DATE NOT NULL,
        subtotal NUMERIC(12, 2) NOT NULL,
        discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
        vat_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
        total_amount NUMERIC(12, 2) NOT NULL,
        paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
        is_credit BOOLEAN NOT NULL DEFAULT FALSE,
        payment_method TEXT NOT NULL DEFAULT 'CASH',
        status TEXT NOT NULL DEFAULT 'COMPLETED',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE sales ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'CASH';
      ALTER TABLE sales ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'COMPLETED';
      CREATE TABLE IF NOT EXISTS sale_items (
        id SERIAL PRIMARY KEY,
        sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
        medicine_id INTEGER NOT NULL REFERENCES medicines(id) ON DELETE RESTRICT,
        medicine_name TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price NUMERIC(12, 2) NOT NULL,
        discount NUMERIC(12, 2) NOT NULL DEFAULT 0,
        vat_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
        total NUMERIC(12, 2) NOT NULL
      );
      CREATE TABLE IF NOT EXISTS audit_logs (
        id SERIAL PRIMARY KEY,
        pharmacy_id INTEGER REFERENCES pharmacies(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT,
        details TEXT,
        ip_address TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TIMESTAMPTZ NOT NULL,
        used_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS pharmacy_requests (
        id SERIAL PRIMARY KEY,
        pharmacy_name TEXT NOT NULL,
        owner_name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT,
        address TEXT,
        plan_id TEXT NOT NULL DEFAULT 'professional',
        notes TEXT,
        status TEXT NOT NULL DEFAULT 'PENDING',
        pharmacy_id INTEGER REFERENCES pharmacies(id) ON DELETE SET NULL,
        generated_username TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        reviewed_at TIMESTAMPTZ
      );
      CREATE TABLE IF NOT EXISTS stock_movements (
        id SERIAL PRIMARY KEY,
        pharmacy_id INTEGER NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
        medicine_id INTEGER NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        type TEXT NOT NULL,
        quantity_delta INTEGER NOT NULL,
        previous_quantity INTEGER NOT NULL,
        new_quantity INTEGER NOT NULL,
        reference_type TEXT,
        reference_id INTEGER,
        reason TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_medicines_pharmacy_id ON medicines(pharmacy_id);
      CREATE INDEX IF NOT EXISTS idx_medicines_expiry_date ON medicines(pharmacy_id, expiry_date);
      CREATE INDEX IF NOT EXISTS idx_sales_pharmacy_date ON sales(pharmacy_id, sale_date);
      CREATE INDEX IF NOT EXISTS idx_purchases_pharmacy_id ON purchases(pharmacy_id);
      CREATE INDEX IF NOT EXISTS idx_customers_pharmacy_id ON customers(pharmacy_id);
      CREATE INDEX IF NOT EXISTS idx_suppliers_pharmacy_id ON suppliers(pharmacy_id);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_pharmacy_created ON audit_logs(pharmacy_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_stock_movements_pharmacy_med ON stock_movements(pharmacy_id, medicine_id);
    `);
    console.log("✓ Postgres schema initialized");
  } catch (err: any) {
    console.error("Postgres schema init notice:", err?.message || err);
  }
}

export async function ensureSystemCatalog(): Promise<Map<string, number>> {
  const { permissionsTable, plansTable } = schema;

  const permissionsData = [
    { key: "dashboard.view", name: "View Dashboard", module: "dashboard", description: "Access dashboard stats and sales analytics" },
    { key: "medicine.view", name: "View Medicines", module: "medicines", description: "View medicine list and details" },
    { key: "medicine.create", name: "Create Medicine", module: "medicines", description: "Add new medicines to inventory" },
    { key: "medicine.update", name: "Update Medicine", module: "medicines", description: "Edit existing medicine info and prices" },
    { key: "medicine.delete", name: "Delete Medicine", module: "medicines", description: "Remove medicines from inventory" },
    { key: "inventory.view", name: "View Inventory", module: "inventory", description: "View stock levels and expiry alerts" },
    { key: "inventory.adjust", name: "Adjust Stock", module: "inventory", description: "Manually adjust stock quantities" },
    { key: "sale.view", name: "View Sales", module: "sales", description: "View sales history and bill details" },
    { key: "sale.create", name: "Create Sale (POS)", module: "sales", description: "Process sales transactions at checkout" },
    { key: "sale.cancel", name: "Cancel Sale", module: "sales", description: "Cancel or void completed sales" },
    { key: "sale.return", name: "Process Return", module: "sales", description: "Process customer item returns" },
    { key: "purchase.view", name: "View Purchases", module: "purchases", description: "View supplier purchase orders" },
    { key: "purchase.create", name: "Create Purchase", module: "purchases", description: "Log new shipment purchases" },
    { key: "customer.view", name: "View Customers", module: "customers", description: "View customer profiles and credit balances" },
    { key: "customer.create", name: "Create Customer", module: "customers", description: "Add new customers" },
    { key: "customer.update", name: "Update Customer", module: "customers", description: "Edit customer details and record payments" },
    { key: "supplier.view", name: "View Suppliers", module: "suppliers", description: "View supplier directory" },
    { key: "supplier.create", name: "Create Supplier", module: "suppliers", description: "Add new suppliers" },
    { key: "supplier.update", name: "Update Supplier", module: "suppliers", description: "Edit supplier details" },
    { key: "supplier.delete", name: "Delete Supplier", module: "suppliers", description: "Remove suppliers" },
    { key: "report.view", name: "View Analytics", module: "reports", description: "View financial reports and top medicine sales" },
    { key: "staff.view", name: "View Staff", module: "staff", description: "View list of pharmacy users" },
    { key: "staff.create", name: "Create Staff", module: "staff", description: "Create staff user accounts" },
    { key: "staff.update", name: "Update Staff", module: "staff", description: "Edit staff details and active status" },
    { key: "settings.view", name: "View Settings", module: "settings", description: "Access pharmacy settings" },
    { key: "settings.update", name: "Update Settings", module: "settings", description: "Modify pharmacy profile" },
    { key: "role.view", name: "View Roles", module: "roles", description: "View custom staff roles" },
    { key: "role.create", name: "Create Role", module: "roles", description: "Create custom roles with permissions" },
    { key: "role.update", name: "Update Role", module: "roles", description: "Modify role permissions" },
    { key: "role.delete", name: "Delete Role", module: "roles", description: "Remove custom roles" },
  ];

  for (const p of permissionsData) {
    await db.insert(permissionsTable).values(p).onConflictDoNothing();
  }
  const allPermRows = await db.select().from(permissionsTable);
  const permMap = new Map<string, number>();
  for (const p of allPermRows) {
    permMap.set(p.key, p.id);
  }

  const plansData = [
    { id: "starter", name: "Starter", description: "Small retail pharmacy", priceMonthly: "1999.00", priceYearly: "19990.00", features: ["1 Location", "Up to 3 Staff Accounts", "POS & Billing", "Inventory Tracking"] },
    { id: "professional", name: "Professional", description: "Growing pharmacy with full RBAC", priceMonthly: "3999.00", priceYearly: "39990.00", features: ["1 Location", "Unlimited Staff", "Dynamic RBAC", "POS & Expiry Alerts", "Analytics"] },
    { id: "business", name: "Business", description: "High-volume pharmacy chain", priceMonthly: "7999.00", priceYearly: "79990.00", features: ["Multi-Location Ready", "Unlimited Staff & Roles", "SLA Guarantee", "Custom Branding"] },
  ];
  for (const pl of plansData) {
    await db.insert(plansTable).values(pl).onConflictDoNothing();
  }

  return permMap;
}

async function seedData() {
  const {
    pharmaciesTable,
    rolesTable,
    rolePermissionsTable,
    subscriptionsTable,
    usersTable,
    categoriesTable,
    suppliersTable,
    medicinesTable
  } = schema;

  // Always ensure system permissions and plans exist
  const permMap = await ensureSystemCatalog();

  // Only seed demo accounts/data in non-production or when explicitly enabled
  const shouldSeedDemo = process.env.NODE_ENV !== "production" || process.env.ENABLE_DEMO_ACCOUNTS === "true";
  if (!shouldSeedDemo) {
    return;
  }

  // 3. Seed Pharmacy #1 if none exists
  const existingPharms = await db.select().from(pharmaciesTable).limit(1);
  let pharmId = existingPharms[0]?.id;
  if (!pharmId) {
    const [pharmacy] = await db.insert(pharmaciesTable).values({
      name: "Demo Pharmacy",
      address: "Main Street, Butwal, Nepal",
      phone: "+977 9800000000",
      email: "contact@pharmora.app",
      status: "ACTIVE"
    }).returning();
    pharmId = pharmacy.id;

    await db.insert(subscriptionsTable).values({
      pharmacyId: pharmId,
      planId: "professional",
      status: "ACTIVE"
    }).onConflictDoNothing();
  }

  // 5. Seed Roles for Demo Pharmacy if missing
  const existingRoles = await db.select().from(rolesTable).where(eq(rolesTable.pharmacyId, pharmId));
  let adminRoleId = existingRoles.find((r: any) => r.name === "Pharmacy Admin")?.id;
  if (!adminRoleId) {
    const [adminRole] = await db.insert(rolesTable).values({
      pharmacyId: pharmId,
      name: "Pharmacy Admin",
      description: "Full administrative access to all pharmacy operations and staff settings",
      isSystem: true
    }).returning();
    adminRoleId = adminRole.id;
  }

  let cashierRoleId = existingRoles.find((r: any) => r.name === "Cashier")?.id;
  if (!cashierRoleId) {
    const [cashierRole] = await db.insert(rolesTable).values({
      pharmacyId: pharmId,
      name: "Cashier",
      description: "Process checkout sales and view basic customer profiles",
      isSystem: true
    }).returning();
    cashierRoleId = cashierRole.id;
  }

  for (const permId of permMap.values()) {
    await db.insert(rolePermissionsTable).values({ roleId: adminRoleId, permissionId: permId }).onConflictDoNothing();
  }

  const cashierKeys = ["dashboard.view", "medicine.view", "sale.view", "sale.create", "customer.view", "customer.create"];
  for (const key of cashierKeys) {
    const permId = permMap.get(key);
    if (permId) {
      await db.insert(rolePermissionsTable).values({ roleId: cashierRoleId, permissionId: permId }).onConflictDoNothing();
    }
  }

  // 6. Seed Demo Users ONLY if they do not already exist (never overwrite existing passwords)
  const [superadmin] = await db.select().from(usersTable).where(eq(usersTable.username, "superadmin"));
  if (!superadmin) {
    await db.insert(usersTable).values({
      pharmacyId: null,
      username: "superadmin",
      passwordHash: hashPassword(process.env.SUPERADMIN_PASSWORD || "admin123"),
      name: "SaaS Super Admin",
      role: "admin",
      isSuperAdmin: true,
      status: "ACTIVE"
    });
  }

  const [adminUser] = await db.select().from(usersTable).where(eq(usersTable.username, "admin"));
  if (!adminUser) {
    await db.insert(usersTable).values({
      pharmacyId: pharmId,
      username: "admin",
      passwordHash: hashPassword("admin123"),
      name: "Pharmacy Admin",
      role: "admin",
      roleId: adminRoleId,
      isSuperAdmin: false,
      status: "ACTIVE"
    });
  }

  const [cashierUser] = await db.select().from(usersTable).where(eq(usersTable.username, "cashier"));
  if (!cashierUser) {
    await db.insert(usersTable).values({
      pharmacyId: pharmId,
      username: "cashier",
      passwordHash: hashPassword("cashier123"),
      name: "Main Counter Cashier",
      role: "cashier",
      roleId: cashierRoleId,
      isSuperAdmin: false,
      status: "ACTIVE"
    });
  }

  // 7. Seed Demo Category, Supplier, Medicines (only if inventory is empty)
  const existingMeds = await db.select().from(medicinesTable).limit(1);
  if (existingMeds.length === 0) {
    const [cat] = await db.insert(categoriesTable).values({
      pharmacyId: pharmId,
      name: "Painkillers",
      description: "Analgesics and pain relief medicines"
    }).onConflictDoNothing().returning();

    const [sup] = await db.insert(suppliersTable).values({
      pharmacyId: pharmId,
      name: "Nepal Pharma Distributors",
      contactPerson: "Ramesh Thapa",
      phone: "+977-9841234567",
      email: "supply@nepalpharma.com",
      address: "Kathmandu, Nepal"
    }).onConflictDoNothing().returning();

    const today = new Date();
    const expiry6Months = new Date(today.getTime() + 180 * 86400000).toISOString().split("T")[0];

    await db.insert(medicinesTable).values([
      {
        pharmacyId: pharmId,
        name: "Paracetamol 500mg Tablet",
        genericName: "Paracetamol",
        brandName: "Cetamol",
        categoryId: cat?.id ?? 1,
        batchNumber: "PAR-2026-09",
        barcode: "8901234567890",
        expiryDate: expiry6Months,
        quantity: 150,
        purchasePrice: "8.00",
        sellingPrice: "12.50",
        vatPercent: "13.00",
        supplierId: sup?.id ?? 1,
        storageLocation: "Shelf A-1",
        reorderLevel: 20
      }
    ]).onConflictDoNothing();
  }

  console.log("✓ Seeded PGLite demo users, roles, plans, and inventory");
}

export * from "./schema";
