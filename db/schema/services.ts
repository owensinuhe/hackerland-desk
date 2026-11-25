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

export const serviceStatus = pgEnum("service_status", ["active", "suspended", "cancelled"]);

// Contrato / enlace: un cliente puede tener varios
export const services = pgTable(
  "services",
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
    status: serviceStatus("status").default("active").notNull(),
    agreedPrice: numeric("agreed_price", { precision: 10, scale: 2 }).notNull(),     // precio pactado
    installedAt: date("installed_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("services_customer_id_idx").on(table.customerId),
    index("services_site_id_idx").on(table.siteId),
    // Una IP no se puede repetir entre servicios vigentes; los cancelados la liberan
    uniqueIndex("services_ip_unique")
      .on(table.ip)
      .where(sql`${table.status} <> 'cancelled'`),
  ],
);

export const servicesRelations = relations(services, ({ one }) => ({
  customer: one(customers, { fields: [services.customerId], references: [customers.id] }),
  plan: one(plans, { fields: [services.planId], references: [plans.id] }),
  address: one(addresses, { fields: [services.addressId], references: [addresses.id] }),
  site: one(sites, { fields: [services.siteId], references: [sites.id] }),
}));