import { relations } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  integer,
  varchar,
  text,
  char,
  doublePrecision,
  timestamp,
  index,
  unique,
} from "drizzle-orm/pg-core";
import { municipalities } from "./locations";

export const customerType = pgEnum("customer_type", ["individual", "company"]);
export const idType = pgEnum("id_type", ["dni", "passport", "rtn"]);

// Clientes del ISP (no inician sesión; eso es la tabla "user")
export const customers = pgTable(
  "customers",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(), // 1, 2, 3…
    customerType: customerType("customer_type").default("individual").notNull(),
    firstName: varchar("first_name", { length: 100 }).notNull(), // nombres, o nombre de la empresa
    lastName: varchar("last_name", { length: 100 }),             // apellidos (solo individuos)
    idType: idType("id_type").notNull(),
    idNumber: varchar("id_number", { length: 20 }).notNull(),    // sin guiones; pasaporte en mayúsculas
    phone: varchar("phone", { length: 20 }).notNull(),           // internacional: +50499998888
    phone2: varchar("phone2", { length: 20 }),
    email: varchar("email", { length: 255 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  // La misma identificación no se repite (un DNI y un RTN pueden tener los mismos dígitos)
  (table) => [unique("customers_id_type_id_number_unique").on(table.idType, table.idNumber)],
);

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
