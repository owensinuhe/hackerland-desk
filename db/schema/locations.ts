import { pgTable, char, varchar } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const departments = pgTable("departments", {
  code: char("code", { length: 2 }).primaryKey(),        // "05"
  name: varchar("name", { length: 100 }).notNull(),      // "Cortés"
});

export const municipalities = pgTable("municipalities", {
  code: char("code", { length: 4 }).primaryKey(),        // "0501"
  departmentCode: char("department_code", { length: 2 })
    .notNull()
    .references(() => departments.code),                 // FK → departments
  name: varchar("name", { length: 100 }).notNull(),      // "San Pedro Sula"
});

// Relaciones (para consultar un municipio con su departamento de una sola vez)
export const departmentsRelations = relations(departments, ({ many }) => ({
  municipalities: many(municipalities),
}));

export const municipalitiesRelations = relations(municipalities, ({ one }) => ({
  department: one(departments, {
    fields: [municipalities.departmentCode],
    references: [departments.code],
  }),
}));