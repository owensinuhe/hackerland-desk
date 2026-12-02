import { relations, sql } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  integer,
  numeric,
  inet,
  date,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { customers, addresses } from "./customers";
import { plans } from "./plans";
import { sites } from "./network";

export const contractStatus = pgEnum("contract_status", ["active", "suspended", "cancelled"]);

// Contrato: un cliente puede tener varios. Cancelado es final (no se reactiva).
export const contracts = pgTable(
  "contracts",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    planId: integer("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "restrict" }),
    addressId: integer("address_id")
      .notNull()
      .references(() => addresses.id, { onDelete: "restrict" }),
    siteId: integer("site_id").references(() => sites.id, { onDelete: "restrict" }), // de qué nodo se alimenta
    ip: inet("ip"),                                                                   // opcional hasta definir lo de MikroTik
    status: contractStatus("status").default("active").notNull(),
    price: numeric("price", { precision: 10, scale: 2 }).notNull(),                  // puede ser distinto al del plan
    installedAt: date("installed_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("contracts_customer_id_idx").on(table.customerId),
    index("contracts_site_id_idx").on(table.siteId),
    // Una IP no se puede repetir entre contratos vigentes; los cancelados la liberan
    uniqueIndex("contracts_ip_unique")
      .on(table.ip)
      .where(sql`${table.status} <> 'cancelled'`),
  ],
);

export const contractsRelations = relations(contracts, ({ one }) => ({
  customer: one(customers, { fields: [contracts.customerId], references: [customers.id] }),
  plan: one(plans, { fields: [contracts.planId], references: [plans.id] }),
  address: one(addresses, { fields: [contracts.addressId], references: [addresses.id] }),
  site: one(sites, { fields: [contracts.siteId], references: [sites.id] }),
}));
