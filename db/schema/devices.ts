import { relations, sql } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  integer,
  varchar,
  macaddr,
  inet,
  timestamp,
  index,
  check,
} from "drizzle-orm/pg-core";
import { municipalities } from "./locations";
import { equipmentModels, sites } from "./network";
import { services } from "./services";

export const deviceStatus = pgEnum("device_status", ["in_stock", "installed", "damaged"]);

// Aparato físico (lan, tv o wan; el tipo lo da su modelo)
export const devices = pgTable(
  "devices",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    modelId: integer("model_id")
      .notNull()
      .references(() => equipmentModels.id, { onDelete: "restrict" }),
    code: varchar("code", { length: 50 }).notNull().unique(),     // código interno de tu Excel
    mac: macaddr("mac").notNull().unique(),                         // llave para enlazar con MikroTik
    serialNumber: varchar("serial_number", { length: 100 }),        // opcional, el de la etiqueta
    ip: inet("ip"),                                                 // IP de gestión / la que reporte MikroTik
    status: deviceStatus("status").default("in_stock").notNull(),
    serviceId: integer("service_id").references(() => services.id, { onDelete: "set null" }), // lan/tv en casa del cliente
    siteId: integer("site_id").references(() => sites.id, { onDelete: "set null" }),          // wan en un nodo
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("devices_service_id_idx").on(table.serviceId),
    index("devices_site_id_idx").on(table.siteId),
    // Un equipo está en un cliente O en un nodo, nunca en los dos
    check(
      "devices_location_check",
      sql`NOT (${table.serviceId} IS NOT NULL AND ${table.siteId} IS NOT NULL)`,
    ),
    // Si está "installed", tiene que estar en algún lado
    check(
      "devices_installed_check",
      sql`${table.status} <> 'installed' OR ${table.serviceId} IS NOT NULL OR ${table.siteId} IS NOT NULL`,
    ),
  ],
);

export const devicesRelations = relations(devices, ({ one }) => ({
  model: one(equipmentModels, { fields: [devices.modelId], references: [equipmentModels.id] }),
  service: one(services, { fields: [devices.serviceId], references: [services.id] }),
  site: one(sites, { fields: [devices.siteId], references: [sites.id] }),
}));

// ---------- Relaciones de tablas de network.ts ----------
// Van aquí y no en network.ts para no crear un ciclo de imports:
// network.ts → services.ts → plans.ts → network.ts (plans usa equipmentType al cargar).
// devices.ts es el último eslabón: ya importa network y services sin ciclo.

// Nodo → su municipio, los servicios que alimenta y sus equipos WAN
export const sitesRelations = relations(sites, ({ one, many }) => ({
  municipality: one(municipalities, {
    fields: [sites.municipalityCode],
    references: [municipalities.code],
  }),
  services: many(services),
  devices: many(devices),
}));

// Modelo de equipo → los aparatos de ese modelo
export const equipmentModelsRelations = relations(equipmentModels, ({ many }) => ({
  devices: many(devices),
}));