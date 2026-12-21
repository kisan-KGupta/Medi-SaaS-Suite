import { db, auditLogsTable } from "@workspace/db";
import { logger } from "./logger";

export interface AuditEventInput {
  pharmacyId?: number | null;
  userId?: number | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  details?: Record<string, unknown> | string;
  ipAddress?: string | null;
}

export async function recordAuditLog(event: AuditEventInput): Promise<void> {
  try {
    const serializedDetails =
      event.details === undefined
        ? null
        : typeof event.details === "string"
        ? event.details
        : JSON.stringify(event.details);

    await db.insert(auditLogsTable).values({
      pharmacyId: event.pharmacyId ?? null,
      userId: event.userId ?? null,
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId !== undefined && event.entityId !== null ? String(event.entityId) : null,
      details: serializedDetails,
      ipAddress: event.ipAddress ?? null,
    });
  } catch (err) {
    logger.warn({ err, action: event.action }, "Failed to write audit log");
  }
}
