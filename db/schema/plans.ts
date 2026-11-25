import { relations } from "drizzle-orm";
import {
  pgTable,
  integer,
  varchar,
  numeric,
  boolean,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { equipmentType } from "./network";

// Planes de internet que se venden
export const plans = pgTable("plans", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: varchar("name", { length: 100 }).notNull().unique(),       // "Hogar 20 Mbps"
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),   // en lempiras: 650.00
  downloadMbps: integer("download_mbps").notNull(),
  uploadMbps: integer("upload_mbps").notNull(),
  active: boolean("active").default(true).notNull(),                // false = ya no se ofrece
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// Equipos que incluye cada plan (ej. 1 lan + 2 tv)
export const planEquipment = pgTable(
  "plan_equipment",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    planId: integer("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "cascade" }),
    type: equipmentType("type").notNull(),
    quantity: integer("quantity").default(1).notNull(),
  },
  (table) => [unique("plan_equipment_plan_type_unique").on(table.planId, table.type)],
);

export const plansRelations = relations(plans, ({ many }) => ({
  equipment: many(planEquipment),
}));

export const planEquipmentRelations = relations(planEquipment, ({ one }) => ({
  plan: one(plans, { fields: [planEquipment.planId], references: [plans.id] }),
}));