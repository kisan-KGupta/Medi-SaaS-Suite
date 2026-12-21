import { Response, NextFunction } from "express";
import { db, subscriptionsTable, pharmaciesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export async function subscriptionCheckMiddleware(req: any, res: Response, next: NextFunction): Promise<void> {
  const user = req.user;

  // Super Admin bypasses subscription checks
  if (user?.isSuperAdmin) {
    next();
    return;
  }

  const pharmacyId = req.pharmacyId ?? user?.pharmacyId;
  if (!pharmacyId) {
    res.status(403).json({ error: "Forbidden: Account is not associated with any pharmacy tenant." });
    return;
  }

  try {
    // Check pharmacy status
    const [pharmacy] = await db
      .select({ id: pharmaciesTable.id, status: pharmaciesTable.status })
      .from(pharmaciesTable)
      .where(eq(pharmaciesTable.id, pharmacyId));

    if (!pharmacy) {
      res.status(403).json({ error: "Pharmacy tenant not found." });
      return;
    }

    if (pharmacy.status === "SUSPENDED" || pharmacy.status === "INACTIVE") {
      res.status(403).json({ error: "Pharmacy account is suspended or inactive. Contact support." });
      return;
    }

    // Check subscription status & expiration
    const [sub] = await db
      .select()
      .from(subscriptionsTable)
      .where(eq(subscriptionsTable.pharmacyId, pharmacyId));

    if (sub) {
      if (sub.status === "SUSPENDED" || sub.status === "CANCELLED") {
        res.status(403).json({ error: "Pharmacy subscription is suspended or cancelled." });
        return;
      }

      if (sub.status === "EXPIRED") {
        res.status(403).json({ error: "Pharmacy subscription has expired. Please renew your plan." });
        return;
      }

      if (sub.endDate && new Date(sub.endDate).getTime() < Date.now()) {
        await db
          .update(subscriptionsTable)
          .set({ status: "EXPIRED" })
          .where(eq(subscriptionsTable.id, sub.id));
        res.status(403).json({ error: "Your free trial or subscription has expired. Please renew your plan." });
        return;
      }
    }

    next();
  } catch {
    res.status(503).json({ error: "Service unavailable while verifying subscription status." });
  }
}
