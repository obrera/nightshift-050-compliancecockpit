export type Framework = "SOC 2" | "ISO 27001" | "NIST CSF" | "PCI DSS" | "HIPAA";
export type ControlFrequency = "daily" | "weekly" | "monthly" | "quarterly" | "annual";
export type ControlStatus = "planned" | "active" | "needs-review" | "deficient";
export type EvidenceRequestStatus = "draft" | "requested" | "in-review" | "fulfilled" | "overdue";
export type FindingSeverity = "low" | "medium" | "high" | "critical";
export type FindingStatus = "open" | "in-progress" | "monitoring" | "remediated" | "closed";
export type ComplianceEventType =
  | "control-created"
  | "control-updated"
  | "request-created"
  | "request-updated"
  | "request-completed"
  | "finding-created"
  | "finding-updated"
  | "finding-remediated";

export interface ControlPayload {
  controlId: string;
  framework: Framework;
  owner: string;
  frequency: ControlFrequency;
  status: ControlStatus;
  narrative: string;
}

export interface EvidenceRequestPayload {
  controlDbId: number;
  dueDate: string;
  requester: string;
  assignee: string;
  status: EvidenceRequestStatus;
  notes: string;
}

export interface AuditFindingPayload {
  title: string;
  severity: FindingSeverity;
  controlDbId: number | null;
  evidenceRequestId: number | null;
  remediationOwner: string;
  targetDate: string;
  status: FindingStatus;
  details: string;
}

export interface ComplianceEvent {
  id: number;
  controlDbId: number | null;
  evidenceRequestId: number | null;
  findingId: number | null;
  eventType: ComplianceEventType;
  actor: string;
  details: string;
  createdAt: string;
}

export interface EvidenceRequest {
  id: number;
  controlDbId: number;
  dueDate: string;
  requester: string;
  assignee: string;
  status: EvidenceRequestStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
  controlId: string;
  framework: Framework | null;
  controlOwner: string | null;
}

export interface AuditFinding {
  id: number;
  title: string;
  severity: FindingSeverity;
  controlDbId: number | null;
  evidenceRequestId: number | null;
  remediationOwner: string;
  targetDate: string;
  status: FindingStatus;
  details: string;
  createdAt: string;
  updatedAt: string;
  controlId: string | null;
  framework: Framework | null;
  evidenceRequestStatus: EvidenceRequestStatus | null;
}

export interface ControlSummary {
  id: number;
  controlId: string;
  framework: Framework;
  owner: string;
  frequency: ControlFrequency;
  status: ControlStatus;
  narrative: string;
  createdAt: string;
  updatedAt: string;
  openRequestCount: number;
  overdueRequestCount: number;
  openFindingCount: number;
  healthScore: number;
}

export interface ControlDetail extends ControlSummary {
  evidenceRequests: EvidenceRequest[];
  findings: AuditFinding[];
  events: ComplianceEvent[];
}

export interface DashboardData {
  metrics: {
    overdueRequests: number;
    openHighFindings: number;
    deficientControls: number;
    activeControls: number;
  };
  controlsByFramework: Array<{ label: Framework; value: number }>;
  controlsByStatus: Array<{ label: ControlStatus; value: number }>;
  atRiskControls: Array<{
    id: number;
    controlId: string;
    framework: Framework;
    owner: string;
    status: ControlStatus;
    healthScore: number;
    overdueRequestCount: number;
    openFindingCount: number;
  }>;
  overdueRequests: EvidenceRequest[];
  openHighFindings: AuditFinding[];
  timeline: ComplianceEvent[];
}
