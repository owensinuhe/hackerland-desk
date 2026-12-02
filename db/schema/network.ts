import {
  pgTable,
  pgEnum,
  integer,
  varchar,
  text,
  char,
  doublePrecision,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { municipalities } from "./locations";

// Tipo de equipo: lan = equipo del cliente, tv = caja de TV, wan = infraestructura propia
export const equipmentType = pgEnum("equipment_type", ["lan", "tv", "wan"]);

// Nodos / torres / puntos de enlace propios
export const sites = pgTable("sites", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: varchar("name", { length: 100 }).notNull().unique(),     // "Torre Cerro Azul"
  municipalityCode: char("municipality_code", { length: 4 })
    .notNull()
    .references(() => municipalities.code),
  sector: varchar("sector", { length: 100 }),                    // opcional
  neighborhood: varchar("neighborhood", { length: 150 }),        // colonia / barrio / aldea (opcional)
  description: text("description"),                              // cómo llegar, notas
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// Modelos de equipo (catálogo): "MikroTik hAP ax2", "Ubiquiti LiteBeam 5AC"…
export const equipmentModels = pgTable(
  "equipment_models",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    type: equipmentType("type").notNull(),
    brand: varchar("brand", { length: 100 }).notNull(),
    model: varchar("model", { length: 100 }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [unique("equipment_models_brand_model_unique").on(table.brand, table.model)],
);
