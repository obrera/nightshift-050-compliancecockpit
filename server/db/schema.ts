import { relations, sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const controls = sqliteTable("controls", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  controlId: text("control_id").notNull().unique(),
  framework: text("framework").$type<"SOC 2" | "ISO 27001" | "NIST CSF" | "PCI DSS" | "HIPAA">().notNull(),
  owner: text("owner").notNull(),
  frequency: text("frequency").$type<"daily" | "weekly" | "monthly" | "quarterly" | "annual">().notNull(),
  status: text("status").$type<"planned" | "active" | "needs-review" | "deficient">().notNull(),
  narrative: text("narrative").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(unixepoch() * 1000)`)
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(unixepoch() * 1000)`)
    .notNull(),
});

export const evidenceRequests = sqliteTable("evidence_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  controlDbId: integer("control_db_id")
    .references(() => controls.id, { onDelete: "cascade" })
    .notNull(),
  dueDate: integer("due_date", { mode: "timestamp_ms" }).notNull(),
  requester: text("requester").notNull(),
  assignee: text("assignee").notNull(),
  status: text("status").$type<"draft" | "requested" | "in-review" | "fulfilled" | "overdue">().notNull(),
  notes: text("notes").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(unixepoch() * 1000)`)
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(unixepoch() * 1000)`)
    .notNull(),
});

export const auditFindings = sqliteTable("audit_findings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  severity: text("severity").$type<"low" | "medium" | "high" | "critical">().notNull(),
  controlDbId: integer("control_db_id").references(() => controls.id, { onDelete: "set null" }),
  evidenceRequestId: integer("evidence_request_id").references(() => evidenceRequests.id, { onDelete: "set null" }),
  remediationOwner: text("remediation_owner").notNull(),
  targetDate: integer("target_date", { mode: "timestamp_ms" }).notNull(),
  status: text("status").$type<"open" | "in-progress" | "monitoring" | "remediated" | "closed">().notNull(),
  details: text("details").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(unixepoch() * 1000)`)
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(unixepoch() * 1000)`)
    .notNull(),
});

export const complianceEvents = sqliteTable("compliance_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  controlDbId: integer("control_db_id").references(() => controls.id, { onDelete: "cascade" }),
  evidenceRequestId: integer("evidence_request_id").references(() => evidenceRequests.id, { onDelete: "cascade" }),
  findingId: integer("finding_id").references(() => auditFindings.id, { onDelete: "cascade" }),
  eventType: text("event_type")
    .$type<
      | "control-created"
      | "control-updated"
      | "request-created"
      | "request-updated"
      | "request-completed"
      | "finding-created"
      | "finding-updated"
      | "finding-remediated"
    >()
    .notNull(),
  actor: text("actor").notNull(),
  details: text("details").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(unixepoch() * 1000)`)
    .notNull(),
});

export const controlsRelations = relations(controls, ({ many }) => ({
  evidenceRequests: many(evidenceRequests),
  findings: many(auditFindings),
  events: many(complianceEvents),
}));

export const evidenceRequestsRelations = relations(evidenceRequests, ({ one, many }) => ({
  control: one(controls, {
    fields: [evidenceRequests.controlDbId],
    references: [controls.id],
  }),
  findings: many(auditFindings),
  events: many(complianceEvents),
}));

export const auditFindingsRelations = relations(auditFindings, ({ one, many }) => ({
  control: one(controls, {
    fields: [auditFindings.controlDbId],
    references: [controls.id],
  }),
  evidenceRequest: one(evidenceRequests, {
    fields: [auditFindings.evidenceRequestId],
    references: [evidenceRequests.id],
  }),
  events: many(complianceEvents),
}));

export const complianceEventsRelations = relations(complianceEvents, ({ one }) => ({
  control: one(controls, {
    fields: [complianceEvents.controlDbId],
    references: [controls.id],
  }),
  evidenceRequest: one(evidenceRequests, {
    fields: [complianceEvents.evidenceRequestId],
    references: [evidenceRequests.id],
  }),
  finding: one(auditFindings, {
    fields: [complianceEvents.findingId],
    references: [auditFindings.id],
  }),
}));

export type ControlRow = typeof controls.$inferSelect;
export type EvidenceRequestRow = typeof evidenceRequests.$inferSelect;
export type AuditFindingRow = typeof auditFindings.$inferSelect;
export type ComplianceEventRow = typeof complianceEvents.$inferSelect;
