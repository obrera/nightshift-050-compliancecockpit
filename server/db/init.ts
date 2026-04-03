import { count } from "drizzle-orm";
import { auditFindings, complianceEvents, controls, evidenceRequests } from "./schema";
import { db, sqlite } from "./client";

const createSql = `
CREATE TABLE IF NOT EXISTS controls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  control_id TEXT NOT NULL UNIQUE,
  framework TEXT NOT NULL,
  owner TEXT NOT NULL,
  frequency TEXT NOT NULL,
  status TEXT NOT NULL,
  narrative TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE TABLE IF NOT EXISTS evidence_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  control_db_id INTEGER NOT NULL REFERENCES controls(id) ON DELETE CASCADE,
  due_date INTEGER NOT NULL,
  requester TEXT NOT NULL,
  assignee TEXT NOT NULL,
  status TEXT NOT NULL,
  notes TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE TABLE IF NOT EXISTS audit_findings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  severity TEXT NOT NULL,
  control_db_id INTEGER REFERENCES controls(id) ON DELETE SET NULL,
  evidence_request_id INTEGER REFERENCES evidence_requests(id) ON DELETE SET NULL,
  remediation_owner TEXT NOT NULL,
  target_date INTEGER NOT NULL,
  status TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE TABLE IF NOT EXISTS compliance_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  control_db_id INTEGER REFERENCES controls(id) ON DELETE CASCADE,
  evidence_request_id INTEGER REFERENCES evidence_requests(id) ON DELETE CASCADE,
  finding_id INTEGER REFERENCES audit_findings(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  actor TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
`;

export async function initializeDatabase() {
  sqlite.exec(createSql);

  const existing = await db.select({ value: count() }).from(controls);
  if (existing[0]?.value) {
    return;
  }

  const now = Date.now();
  const insertedControls = await db
    .insert(controls)
    .values([
      {
        controlId: "CC-001",
        framework: "SOC 2",
        owner: "Maya Patel",
        frequency: "quarterly",
        status: "active",
        narrative:
          "Privileged access recertification is executed each quarter for production systems, with Security Operations validating approver evidence and termination coverage.",
      },
      {
        controlId: "CC-014",
        framework: "ISO 27001",
        owner: "Jordan Lee",
        frequency: "monthly",
        status: "needs-review",
        narrative:
          "Backup restoration testing is scheduled monthly, but evidence quality has been inconsistent across application and infrastructure recovery scenarios.",
      },
      {
        controlId: "CC-029",
        framework: "NIST CSF",
        owner: "Sofia Nguyen",
        frequency: "weekly",
        status: "deficient",
        narrative:
          "Endpoint exception approvals are reviewed weekly; current practice lacks a complete attestation trail for aging exceptions and executive approvals.",
      },
      {
        controlId: "CC-041",
        framework: "PCI DSS",
        owner: "Ethan Brooks",
        frequency: "daily",
        status: "active",
        narrative:
          "Cardholder environment log review runs daily with documented escalation paths for anomalous authentication and administrative activity.",
      },
    ])
    .returning({ id: controls.id, controlId: controls.controlId, owner: controls.owner });

  const [accessControl, backupControl, endpointControl, pciControl] = insertedControls;

  const insertedRequests = await db
    .insert(evidenceRequests)
    .values([
      {
        controlDbId: accessControl.id,
        dueDate: new Date(now - 2 * 24 * 60 * 60_000),
        requester: "Internal Audit",
        assignee: "Maya Patel",
        status: "overdue",
        notes: "Need Q1 recertification export, approver sign-off, and evidence that leaver accounts were included in scope.",
      },
      {
        controlDbId: backupControl.id,
        dueDate: new Date(now + 3 * 24 * 60 * 60_000),
        requester: "Compliance PMO",
        assignee: "Jordan Lee",
        status: "requested",
        notes: "Upload April restoration screenshots and the incident bridge note covering database consistency validation.",
      },
      {
        controlDbId: endpointControl.id,
        dueDate: new Date(now + 1 * 24 * 60 * 60_000),
        requester: "Risk Assurance",
        assignee: "Sofia Nguyen",
        status: "in-review",
        notes: "Provide exception approval matrix and proof the oldest device exceptions were escalated to the control council.",
      },
      {
        controlDbId: pciControl.id,
        dueDate: new Date(now + 5 * 24 * 60 * 60_000),
        requester: "PCI Program",
        assignee: "Ethan Brooks",
        status: "fulfilled",
        notes: "Daily log review sample delivered with reviewer timestamps and follow-up ticket references.",
      },
    ])
    .returning({ id: evidenceRequests.id, controlDbId: evidenceRequests.controlDbId, assignee: evidenceRequests.assignee });

  const [recertRequest, backupRequest, endpointRequest] = insertedRequests;

  const insertedFindings = await db
    .insert(auditFindings)
    .values([
      {
        title: "Quarterly access review omitted terminated contractors",
        severity: "critical",
        controlDbId: accessControl.id,
        evidenceRequestId: recertRequest.id,
        remediationOwner: "Maya Patel",
        targetDate: new Date(now + 4 * 24 * 60 * 60_000),
        status: "open",
        details: "Population logic excluded contractor identities, leaving the control ineffective for production support teams.",
      },
      {
        title: "Restoration testing evidence lacks database recovery validation",
        severity: "high",
        controlDbId: backupControl.id,
        evidenceRequestId: backupRequest.id,
        remediationOwner: "Jordan Lee",
        targetDate: new Date(now + 9 * 24 * 60 * 60_000),
        status: "in-progress",
        details: "Current test artifact proves service startup only; it does not demonstrate transaction integrity or point-in-time recovery.",
      },
      {
        title: "Exception approvals exceed policy aging threshold",
        severity: "high",
        controlDbId: endpointControl.id,
        evidenceRequestId: endpointRequest.id,
        remediationOwner: "Sofia Nguyen",
        targetDate: new Date(now - 1 * 24 * 60 * 60_000),
        status: "monitoring",
        details: "Aging exceptions were escalated, but compensating-control approval remains pending from infrastructure leadership.",
      },
      {
        title: "Daily log review sample missing weekend handoff once",
        severity: "medium",
        controlDbId: pciControl.id,
        evidenceRequestId: null,
        remediationOwner: "Ethan Brooks",
        targetDate: new Date(now + 12 * 24 * 60 * 60_000),
        status: "remediated",
        details: "Weekend rotation documentation was updated and monitored for two weeks without recurrence.",
      },
    ])
    .returning({ id: auditFindings.id, title: auditFindings.title, remediationOwner: auditFindings.remediationOwner });

  await db.insert(complianceEvents).values([
    {
      controlDbId: accessControl.id,
      eventType: "control-created",
      actor: accessControl.owner,
      details: `Registered control ${accessControl.controlId} in the register.`,
      createdAt: new Date(now - 18 * 24 * 60 * 60_000),
    },
    {
      controlDbId: accessControl.id,
      evidenceRequestId: recertRequest.id,
      eventType: "request-created",
      actor: "Internal Audit",
      details: "Evidence request opened for Q1 access recertification support.",
      createdAt: new Date(now - 6 * 24 * 60 * 60_000),
    },
    {
      controlDbId: accessControl.id,
      evidenceRequestId: recertRequest.id,
      findingId: insertedFindings[0].id,
      eventType: "finding-created",
      actor: insertedFindings[0].remediationOwner,
      details: `Audit finding logged: ${insertedFindings[0].title}.`,
      createdAt: new Date(now - 2 * 24 * 60 * 60_000),
    },
    {
      controlDbId: backupControl.id,
      eventType: "control-created",
      actor: backupControl.owner,
      details: `Registered control ${backupControl.controlId} in the register.`,
      createdAt: new Date(now - 25 * 24 * 60 * 60_000),
    },
    {
      controlDbId: backupControl.id,
      evidenceRequestId: backupRequest.id,
      eventType: "request-updated",
      actor: backupRequest.assignee,
      details: "Backup evidence request moved into active collection.",
      createdAt: new Date(now - 18 * 60 * 60_000),
    },
    {
      controlDbId: endpointControl.id,
      eventType: "control-created",
      actor: endpointControl.owner,
      details: `Registered control ${endpointControl.controlId} in the register.`,
      createdAt: new Date(now - 14 * 24 * 60 * 60_000),
    },
    {
      controlDbId: endpointControl.id,
      evidenceRequestId: endpointRequest.id,
      findingId: insertedFindings[2].id,
      eventType: "finding-updated",
      actor: insertedFindings[2].remediationOwner,
      details: "High finding moved to monitoring pending final approval closure.",
      createdAt: new Date(now - 7 * 60 * 60_000),
    },
    {
      controlDbId: pciControl.id,
      findingId: insertedFindings[3].id,
      eventType: "finding-remediated",
      actor: insertedFindings[3].remediationOwner,
      details: "Weekend log review handoff gap remediated and validated.",
      createdAt: new Date(now - 2 * 60 * 60_000),
    },
  ]);
}
