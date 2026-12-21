import { pgTable, text, serial, timestamp, integer, index } from "drizzle-orm/pg-core";
import { pharmaciesTable } from "./pharmacies";
import { medicinesTable } from "./medicines";
import { usersTable } from "./users";

export const stockMovementsTable = pgTable(
  "stock_movements",
  {
    id: serial("id").primaryKey(),
    pharmacyId: integer("pharmacy_id").notNull().references(() => pharmaciesTable.id, { onDelete: "cascade" }),
    medicineId: integer("medicine_id").notNull().references(() => medicinesTable.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => usersTable.id, { onDelete: "set null" }),
    type: text("type").notNull(), // PURCHASE | SALE | ADJUSTMENT | RETURN | VOID
    quantityDelta: integer("quantity_delta").notNull(),
    previousQuantity: integer("previous_quantity").notNull(),
    newQuantity: integer("new_quantity").notNull(),
    referenceType: text("reference_type"), // sale | purchase | manual
    referenceId: integer("reference_id"),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_stock_movements_pharmacy_med").on(table.pharmacyId, table.medicineId),
  ]
);

export type StockMovement = typeof stockMovementsTable.$inferSelect;
