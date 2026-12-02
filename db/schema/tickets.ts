import { relations } from "drizzle-orm";
import { devices } from "./devices";
import {
  pgTable,
  pgEnum,
  integer,
  varchar,
  text,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { contracts } from "./contracts";
import { sites } from "./network";

export const ticketCategory = pgEnum("ticket_category", ["wan", "lan", "tv", "other"]);
export const ticketPriority = pgEnum("ticket_priority", ["low", "medium", "high", "urgent"]);
export const ticketStatus = pgEnum("ticket_status", ["open", "in_progress", "resolved", "closed"]);
export const ticketEventType = pgEnum("ticket_event_type", [
  "comment",
  "status_change",
  "reassignment",
  "visit",
]);

// Incidencias. El código visible (HD-00123) se arma con el id al mostrarlo; no se guarda.
export const tickets = pgTable(
  "tickets",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description"),
    category: ticketCategory("category").notNull(),
    priority: ticketPriority("priority").default("medium").notNull(),
    status: ticketStatus("status").default("open").notNull(),
    contractId: integer("contract_id").references(() => contracts.id, { onDelete: "restrict" }), // falla de un cliente
    siteId: integer("site_id").references(() => sites.id, { onDelete: "restrict" }),             // falla de un nodo
    deviceId: integer("device_id").references(() => devices.id, { onDelete: "set null" }),       // equipo con falla
    assignedTo: text("assigned_to").references(() => user.id, { onDelete: "set null" }),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    resolvedAt: timestamp("resolved_at"),
    closedAt: timestamp("closed_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("tickets_status_idx").on(table.status),
    index("tickets_assigned_to_idx").on(table.assignedTo),
    index("tickets_contract_id_idx").on(table.contractId),
    index("tickets_site_id_idx").on(table.siteId),
  ],
);

// Historial del ticket: solo se insertan filas, nunca se editan ni se borran
export const ticketEvents = pgTable(
  "ticket_events",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    ticketId: integer("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),   // quién hizo el cambio
    type: ticketEventType("type").notNull(),
    fromStatus: ticketStatus("from_status"),                   // solo en status_change
    toStatus: ticketStatus("to_status"),                       // solo en status_change
    assignedTo: text("assigned_to").references(() => user.id, { onDelete: "set null" }), // solo en reassignment
    note: text("note"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("ticket_events_ticket_id_idx").on(table.ticketId)],
);

export const ticketsRelations = relations(tickets, ({ one, many }) => ({
  contract: one(contracts, { fields: [tickets.contractId], references: [contracts.id] }),
  site: one(sites, { fields: [tickets.siteId], references: [sites.id] }),
  device: one(devices, { fields: [tickets.deviceId], references: [devices.id] }),
  assignee: one(user, {
    fields: [tickets.assignedTo],
    references: [user.id],
    relationName: "ticketAssignee",
  }),
  creator: one(user, {
    fields: [tickets.createdBy],
    references: [user.id],
    relationName: "ticketCreator",
  }),
  events: many(ticketEvents),
}));

export const ticketEventsRelations = relations(ticketEvents, ({ one }) => ({
  ticket: one(tickets, { fields: [ticketEvents.ticketId], references: [tickets.id] }),
  user: one(user, {
    fields: [ticketEvents.userId],
    references: [user.id],
    relationName: "ticketEventUser",
  }),
  assignee: one(user, {
    fields: [ticketEvents.assignedTo],
    references: [user.id],
    relationName: "ticketEventAssignee",
  }),
}));
