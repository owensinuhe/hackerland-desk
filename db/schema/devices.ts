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
import { contracts } from "./contracts";

// En bodega → Instalado (en un contrato o en un nodo) → de vuelta a bodega, o Retirado (fuera de uso)
export const deviceStatus = pgEnum("device_status", ["in_stock", "installed", "retired"]);

// Aparato físico (lan, tv o wan; el tipo lo da su modelo)
export const devices = pgTable(
  "devices",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    modelId: integer("model_id")
      .notNull()
      .references(() => equipmentModels.id, { onDelete: "restrict" }),
    serialNumber: varchar("serial_number", { length: 100 }).notNull().unique(), // identifica al equipo
    mac: macaddr("mac").unique(),                                   // la principal (opcional); para enlazar con MikroTik
    ip: inet("ip"),                                                 // IP de gestión / la que reporte MikroTik
    status: deviceStatus("status").default("in_stock").notNull(),
    contractId: integer("contract_id").references(() => contracts.id, { onDelete: "set null" }), // lan/tv en casa del cliente
    siteId: integer("site_id").references(() => sites.id, { onDelete: "set null" }),             // wan en un nodo
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("devices_contract_id_idx").on(table.contractId),
    index("devices_site_id_idx").on(table.siteId),
    // Un equipo está en un contrato O en un nodo, nunca en los dos
    check(
      "devices_location_check",
      sql`NOT (${table.contractId} IS NOT NULL AND ${table.siteId} IS NOT NULL)`,
    ),
    // "installed" si y solo si está en algún lado (en bodega y retirado no tienen ubicación)
    check(
      "devices_installed_check",
      sql`(${table.status} = 'installed') = (${table.contractId} IS NOT NULL OR ${table.siteId} IS NOT NULL)`,
    ),
  ],
);

export const devicesRelations = relations(devices, ({ one }) => ({
  model: one(equipmentModels, { fields: [devices.modelId], references: [equipmentModels.id] }),
  contract: one(contracts, { fields: [devices.contractId], references: [contracts.id] }),
  site: one(sites, { fields: [devices.siteId], references: [sites.id] }),
}));

// ---------- Relaciones de tablas de network.ts ----------
// Van aquí y no en network.ts para no crear un ciclo de imports:
// network.ts → contracts.ts → plans.ts → network.ts (plans usa equipmentType al cargar).
// devices.ts es el último eslabón: ya importa network y contracts sin ciclo.

// Nodo → su municipio, los contratos que alimenta y sus equipos WAN
export const sitesRelations = relations(sites, ({ one, many }) => ({
  municipality: one(municipalities, {
    fields: [sites.municipalityCode],
    references: [municipalities.code],
  }),
  contracts: many(contracts),
  devices: many(devices),
}));

// Modelo de equipo → los aparatos de ese modelo
export const equipmentModelsRelations = relations(equipmentModels, ({ many }) => ({
  devices: many(devices),
}));
