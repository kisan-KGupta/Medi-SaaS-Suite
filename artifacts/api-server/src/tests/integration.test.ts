import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import http from "node:http";

const tempDbDir = fs.mkdtempSync(path.join(os.tmpdir(), "pharmora-test-db-"));
process.env.PGLITE_DATA_DIR = tempDbDir;
process.env.NODE_ENV = "test";
process.env.SESSION_SECRET = "test-secret-key-for-integration-suite";

async function runIntegrationTests() {
  const { default: app } = await import("../app");
  const { dbReady } = await import("@workspace/db");
  await dbReady;

  async function api(method: string, pathUrl: string, body?: any, token?: string): Promise<{ status: number; data: any }> {
    return new Promise((resolve, reject) => {
      const socket = new PassThrough() as any;
      socket.remoteAddress = "127.0.0.1";
      const req = new http.IncomingMessage(socket);
      req.method = method;
      req.url = pathUrl;
      req.headers = {};
      let payloadBuf: Buffer | null = null;
      if (body !== undefined) {
        payloadBuf = Buffer.from(JSON.stringify(body), "utf8");
        req.headers["content-type"] = "application/json";
        req.headers["content-length"] = String(payloadBuf.length);
      }
      if (token) {
        req.headers["authorization"] = `Bearer ${token}`;
      }

      const res = new http.ServerResponse(req);
      const chunks: Buffer[] = [];
      const origWrite = res.write.bind(res);
      const origEnd = res.end.bind(res);

      res.write = ((chunk: any, ...args: any[]) => {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        return origWrite(chunk, ...args);
      }) as any;

      res.end = ((chunk: any, ...args: any[]) => {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        const text = Buffer.concat(chunks).toString("utf8");
        let json: any = null;
        try {
          json = text ? JSON.parse(text) : null;
        } catch {
          json = text;
        }
        resolve({ status: res.statusCode, data: json });
        return origEnd(chunk, ...args);
      }) as any;

      res.on("error", reject);
      app(req as any, res as any);
      if (payloadBuf) req.push(payloadBuf);
      req.push(null);
    });
  }

  try {
    console.log("1. Testing /api/health...");
    const health = await api("GET", "/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.data.status, "ok");
    assert.equal(health.data.database, "connected");

    console.log("2. Testing Pharmacy Account Creation (Pharmacy A & B)...");
    const badReg = await api("POST", "/api/public/register-pharmacy", {
      adminName: "Test",
      email: "not-an-email",
      password: "123",
      pharmacyName: "Bad Pharmacy",
    });
    assert.equal(badReg.status, 400);

    const regA = await api("POST", "/api/public/register-pharmacy", {
      adminName: "Aarav Sharma",
      email: "owner.a@pharmora.test",
      password: "Password123!",
      pharmacyName: "Himalayan Pharmacy A",
      phone: "+977-9800000001",
      address: "Kathmandu",
    });
    assert.equal(regA.status, 201, `Expected 201, got ${regA.status}: ${JSON.stringify(regA.data)}`);
    assert.ok(regA.data.token);
    assert.equal(regA.data.subscription.status, "TRIAL");
    const tokenA = regA.data.token as string;

    const dupReg = await api("POST", "/api/public/register-pharmacy", {
      adminName: "Aarav Dup",
      email: "owner.a@pharmora.test",
      password: "Password123!",
      pharmacyName: "Duplicate Pharmacy",
    });
    assert.equal(dupReg.status, 409);

    const regB = await api("POST", "/api/public/register-pharmacy", {
      adminName: "Sita Gurung",
      email: "owner.b@pharmora.test",
      password: "Password123!",
      pharmacyName: "Pokhara Pharmacy B",
      phone: "+977-9800000002",
      address: "Pokhara",
    });
    assert.equal(regB.status, 201);
    const tokenB = regB.data.token as string;

    console.log("3. Testing Auth (/me, unauthorized, change-password, login, logout)...");
    const unauth = await api("GET", "/api/auth/me");
    assert.equal(unauth.status, 401);

    const meA = await api("GET", "/api/auth/me", undefined, tokenA);
    assert.equal(meA.status, 200);
    assert.equal(meA.data.pharmacyName, "Himalayan Pharmacy A");
    assert.ok(meA.data.permissions.includes("sale.create"));
    assert.ok(meA.data.permissions.includes("medicine.create"));

    const subA = await api("GET", "/api/pharmacy/subscription", undefined, tokenA);
    assert.equal(subA.status, 200);
    assert.equal(subA.data.status, "TRIAL");

    console.log("4. Testing Business Flow (Supplier -> Medicine -> Purchase -> Sale -> Cancel)...");
    const supA = await api(
      "POST",
      "/api/suppliers",
      { name: "Nepal Med Distributors", phone: "9811111111" },
      tokenA
    );
    assert.equal(supA.status, 201);

    const futureDate = new Date(Date.now() + 180 * 86400000).toISOString().split("T")[0];
    const pastDate = new Date(Date.now() - 10 * 86400000).toISOString().split("T")[0];

    const medA = await api(
      "POST",
      "/api/medicines",
      {
        name: "Amoxicillin 500mg",
        genericName: "Amoxicillin",
        batchNumber: "AMX-001",
        expiryDate: futureDate,
        quantity: 2,
        purchasePrice: 10,
        sellingPrice: 15,
        vatPercent: 0,
        supplierId: supA.data.id,
        reorderLevel: 5,
      },
      tokenA
    );
    assert.equal(medA.status, 201);

    const expiredMed = await api(
      "POST",
      "/api/medicines",
      {
        name: "Expired Syrup",
        genericName: "Cough Syrup",
        batchNumber: "EXP-001",
        expiryDate: pastDate,
        quantity: 10,
        purchasePrice: 50,
        sellingPrice: 75,
        vatPercent: 0,
      },
      tokenA
    );
    assert.equal(expiredMed.status, 201);

    // Purchase 3 more units -> total 5
    const purchaseA = await api(
      "POST",
      "/api/purchases",
      {
        supplierId: supA.data.id,
        invoiceNumber: "INV-1001",
        purchaseDate: new Date().toISOString().split("T")[0],
        items: [
          {
            medicineId: medA.data.id,
            medicineName: "Amoxicillin 500mg",
            quantity: 3,
            purchasePrice: 10,
            batchNumber: "AMX-001",
            expiryDate: futureDate,
          },
        ],
      },
      tokenA
    );
    assert.equal(purchaseA.status, 201, `Purchase failed: ${JSON.stringify(purchaseA.data)}`);

    // Attempt selling expired medicine -> must be blocked (400)
    const expSale = await api(
      "POST",
      "/api/sales",
      {
        items: [{ medicineId: expiredMed.data.id, quantity: 1, unitPrice: 75 }],
      },
      tokenA
    );
    assert.equal(expSale.status, 400);

    console.log("5. Testing Concurrent Billing Protection (2 simultaneous sales of 4 units from 5 in stock)...");
    const [saleRes1, saleRes2] = await Promise.all([
      api("POST", "/api/sales", { items: [{ medicineId: medA.data.id, quantity: 4, unitPrice: 15 }] }, tokenA),
      api("POST", "/api/sales", { items: [{ medicineId: medA.data.id, quantity: 4, unitPrice: 15 }] }, tokenA),
    ]);
    const statuses = [saleRes1.status, saleRes2.status].sort();
    assert.deepEqual(statuses, [201, 400], `Expected one 201 and one 400, got ${statuses}`);

    const succeededSale = saleRes1.status === 201 ? saleRes1.data : saleRes2.data;
    const medAfterSale = await api("GET", `/api/medicines/${medA.data.id}`, undefined, tokenA);
    assert.equal(medAfterSale.data.quantity, 1);

    // Cancel the sale -> stock must return to 5
    const cancelRes = await api("POST", `/api/sales/${succeededSale.id}/cancel`, {}, tokenA);
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.data.status, "CANCELLED");

    const medAfterCancel = await api("GET", `/api/medicines/${medA.data.id}`, undefined, tokenA);
    assert.equal(medAfterCancel.data.quantity, 5);

    console.log("6. Testing Multi-Tenant Isolation (Pharmacy B cannot access Pharmacy A data)...");
    const medsB = await api("GET", "/api/medicines", undefined, tokenB);
    assert.equal(medsB.status, 200);
    assert.equal(medsB.data.length, 0);

    const crossMed = await api("GET", `/api/medicines/${medA.data.id}`, undefined, tokenB);
    assert.equal(crossMed.status, 404);

    const crossSale = await api("GET", `/api/sales/${succeededSale.id}`, undefined, tokenB);
    assert.equal(crossSale.status, 404);

    console.log("7. Testing 1-Month Free Trial Request & Super Admin Credential Control...");
    const reqRes = await api("POST", "/api/public/request-pharmacy", {
      pharmacyName: "Everest Care Pharmacy",
      ownerName: "Bikash Adhikari",
      email: "bikash@everest.test",
      phone: "+977-9800000099",
      address: "Lalitpur",
      planId: "professional",
    });
    assert.equal(reqRes.status, 201);
    assert.equal(reqRes.data.request.status, "PENDING");

    // Login as superadmin (seeded in non-prod/test mode)
    const saLogin = await api("POST", "/api/auth/login", { username: "superadmin", password: process.env.SUPERADMIN_PASSWORD || "admin123" });
    assert.equal(saLogin.status, 200);
    const saToken = saLogin.data.token as string;

    const listReqRes = await api("GET", "/api/saas/requests", undefined, saToken);
    assert.equal(listReqRes.status, 200);
    assert.ok(listReqRes.data.some((r: any) => r.id === reqRes.data.request.id));

    const approveRes = await api("POST", `/api/saas/requests/${reqRes.data.request.id}/approve`, { trialDays: 30 }, saToken);
    assert.equal(approveRes.status, 201);
    assert.ok(approveRes.data.credentials.password);
    assert.equal(approveRes.data.subscription.status, "TRIAL");

    // Verify new pharmacy can log in with admin-issued credentials
    const issuedLogin = await api("POST", "/api/auth/login", {
      username: approveRes.data.credentials.username,
      password: approveRes.data.credentials.password,
    });
    assert.equal(issuedLogin.status, 200);

    // Super Admin resets password
    const resetCreds = await api(
      "PATCH",
      `/api/saas/pharmacies/${approveRes.data.pharmacy.id}/credentials`,
      { password: "NewCustomPassword99" },
      saToken
    );
    assert.equal(resetCreds.status, 200);

    const relogin = await api("POST", "/api/auth/login", {
      username: approveRes.data.credentials.username,
      password: "NewCustomPassword99",
    });
    assert.equal(relogin.status, 200);

    console.log("8. Testing Logout Token Revocation...");
    const logoutRes = await api("POST", "/api/auth/logout", {}, tokenA);
    assert.equal(logoutRes.status, 200);
    const meAfterLogout = await api("GET", "/api/auth/me", undefined, tokenA);
    assert.equal(meAfterLogout.status, 401);

    console.log("ALL INTEGRATION TESTS PASSED!");
  } finally {
    try {
      fs.rmSync(tempDbDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors on Windows
    }
  }
}

runIntegrationTests().catch((err) => {
  console.error("INTEGRATION TEST FAILED:", err);
  process.exit(1);
});
