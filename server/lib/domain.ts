import type { AuditFindingRow, ComplianceEventRow, ControlRow, EvidenceRequestRow } from "../db/schema";

export function isRequestOpen(status: EvidenceRequestRow["status"]) {
  return status !== "fulfilled";
}

export function isRequestOverdue(request: EvidenceRequestRow, now = Date.now()) {
  return isRequestOpen(request.status) && request.dueDate.getTime() < now;
}

export function isFindingOpen(status: AuditFindingRow["status"]) {
  return status !== "remediated" && status !== "closed";
}

export function isHighFinding(finding: AuditFindingRow) {
  return finding.severity === "high" || finding.severity === "critical";
}

export function controlHealthScore(control: ControlRow, requests: EvidenceRequestRow[], findings: AuditFindingRow[], now = Date.now()) {
  const statusWeight = { planned: 32, active: 12, "needs-review": 52, deficient: 78 }[control.status];
  const frequencyWeight = { daily: 4, weekly: 7, monthly: 12, quarterly: 18, annual: 24 }[control.frequency];
  const requestWeight = requests.reduce((score, request) => {
    const base = { draft: 6, requested: 14, "in-review": 10, fulfilled: 2, overdue: 24 }[request.status];
    return score + base + (isRequestOverdue(request, now) ? 10 : 0);
  }, 0);
  const findingWeight = findings.reduce((score, finding) => {
    const severity = { low: 6, medium: 14, high: 26, critical: 36 }[finding.severity];
    const status = { open: 14, "in-progress": 10, monitoring: 6, remediated: 2, closed: 0 }[finding.status];
    const overdue = isFindingOpen(finding.status) && finding.targetDate.getTime() < now ? 10 : 0;
    return score + severity + status + overdue;
  }, 0);

  return Math.max(0, Math.min(100, Math.round((statusWeight + frequencyWeight + requestWeight + findingWeight) / 2.1)));
}

export function buildControlDetail(
  control: ControlRow,
  requests: EvidenceRequestRow[],
  findings: AuditFindingRow[],
  events: ComplianceEventRow[],
  now = Date.now(),
) {
  return {
    ...control,
    openRequestCount: requests.filter((request) => isRequestOpen(request.status)).length,
    overdueRequestCount: requests.filter((request) => isRequestOverdue(request, now)).length,
    openFindingCount: findings.filter((finding) => isFindingOpen(finding.status)).length,
    healthScore: controlHealthScore(control, requests, findings, now),
    evidenceRequests: requests.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime()),
    findings: findings.sort((a, b) => a.targetDate.getTime() - b.targetDate.getTime()),
    events: events.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
  };
}
