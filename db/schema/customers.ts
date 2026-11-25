import { relations } from "drizzle-orm";
import {
  pgTable,
  integer,
  varchar,
  text,
  char,
  doublePrecision,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { municipalities } from "./locations";

// Clientes del ISP (no inician sesión; eso es la tabla "user")
export const customers = pgTable("customers", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(), // 1, 2, 3…
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  dni: varchar("dni", { length: 20 }).unique(),               // opcional: "0501-1990-12345"
  phone: varchar("phone", { length: 20 }).notNull(),
  phone2: varchar("phone2", { length: 20 }),
  email: varchar("email", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// Direcciones de un cliente (puede tener varias)
export const addresses = pgTable(
  "addresses",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    municipalityCode: char("municipality_code", { length: 4 })
      .notNull()
      .references(() => municipalities.code),
    sector: varchar("sector", { length: 100 }),                    // opcional
    neighborhood: varchar("neighborhood", { length: 150 }).notNull(), // colonia / barrio / aldea
    reference: text("reference"),                                  // "frente a la pulpería…"
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("addresses_customer_id_idx").on(table.customerId)],
);

// Relaciones (para consultar un cliente con sus direcciones de una sola vez)
export const customersRelations = relations(customers, ({ many }) => ({
  addresses: many(addresses),
}));

export const addressesRelations = relations(addresses, ({ one }) => ({
  customer: one(customers, {
    fields: [addresses.customerId],
    references: [customers.id],
  }),
  municipality: one(municipalities, {
    fields: [addresses.municipalityCode],
    references: [municipalities.code],
  }),
}));