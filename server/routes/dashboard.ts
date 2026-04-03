import { desc } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db/client";
import { auditFindings, complianceEvents, controls, evidenceRequests } from "../db/schema";
import { controlHealthScore, isFindingOpen, isHighFinding, isRequestOverdue } from "../lib/domain";

export const dashboardRoute = new Hono().get("/", async (c) => {
  const [controlRows, requestRows, findingRows, eventRows] = await Promise.all([
    db.select().from(controls).orderBy(desc(controls.updatedAt)),
    db.select().from(evidenceRequests).orderBy(desc(evidenceRequests.updatedAt)),
    db.select().from(auditFindings).orderBy(desc(auditFindings.updatedAt)),
    db.select().from(complianceEvents).orderBy(desc(complianceEvents.createdAt)),
  ]);

  const now = Date.now();
  const controlSummaries = controlRows.map((control) => {
    const requests = requestRows.filter((request) => request.controlDbId === control.id);
    const findings = findingRows.filter((finding) => finding.controlDbId === control.id);

    return {
      id: control.id,
      controlId: control.controlId,
      framework: control.framework,
      owner: control.owner,
      status: control.status,
      healthScore: controlHealthScore(control, requests, findings, now),
      overdueRequestCount: requests.filter((request) => isRequestOverdue(request, now)).length,
      openFindingCount: findings.filter((finding) => isFindingOpen(finding.status)).length,
    };
  });

  const overdueRequests = requestRows
    .filter((request) => isRequestOverdue(request, now) || request.status === "overdue")
    .map((request) => {
      const control = controlRows.find((item) => item.id === request.controlDbId);
      return {
        ...request,
        controlId: control?.controlId ?? "Unknown control",
        framework: control?.framework ?? null,
      };
    })
    .slice(0, 6);

  const openHighFindings = findingRows
    .filter((finding) => isFindingOpen(finding.status) && isHighFinding(finding))
    .map((finding) => {
      const control = controlRows.find((item) => item.id === finding.controlDbId);
      const request = requestRows.find((item) => item.id === finding.evidenceRequestId);
      return {
        ...finding,
        controlId: control?.controlId ?? null,
        framework: control?.framework ?? null,
        evidenceRequestStatus: request?.status ?? null,
      };
    })
    .slice(0, 6);

  return c.json({
    metrics: {
      overdueRequests: overdueRequests.length,
      openHighFindings: openHighFindings.length,
      deficientControls: controlRows.filter((control) => control.status === "deficient" || control.status === "needs-review").length,
      activeControls: controlRows.filter((control) => control.status === "active").length,
    },
    controlsByFramework: ["SOC 2", "ISO 27001", "NIST CSF", "PCI DSS", "HIPAA"].map((framework) => ({
      label: framework,
      value: controlRows.filter((control) => control.framework === framework).length,
    })),
    controlsByStatus: ["planned", "active", "needs-review", "deficient"].map((status) => ({
      label: status,
      value: controlRows.filter((control) => control.status === status).length,
    })),
    atRiskControls: controlSummaries
      .sort((a, b) => b.healthScore - a.healthScore)
      .slice(0, 6),
    overdueRequests,
    openHighFindings,
    timeline: eventRows.slice(0, 14),
  });
});
