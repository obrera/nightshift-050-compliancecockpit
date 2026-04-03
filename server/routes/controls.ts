import { asc, desc, eq, inArray } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/client";
import { auditFindings, complianceEvents, controls, evidenceRequests } from "../db/schema";
import { buildControlDetail, controlHealthScore, isFindingOpen, isRequestOpen, isRequestOverdue } from "../lib/domain";

const controlSchema = z.object({
  controlId: z.string().min(3),
  framework: z.enum(["SOC 2", "ISO 27001", "NIST CSF", "PCI DSS", "HIPAA"]),
  owner: z.string().min(2),
  frequency: z.enum(["daily", "weekly", "monthly", "quarterly", "annual"]),
  status: z.enum(["planned", "active", "needs-review", "deficient"]),
  narrative: z.string().min(16),
});

async function getControlDetail(id: number) {
  const [control] = await db.select().from(controls).where(eq(controls.id, id));
  if (!control) {
    return null;
  }

  const [requests, findings, events] = await Promise.all([
    db.select().from(evidenceRequests).where(eq(evidenceRequests.controlDbId, id)).orderBy(asc(evidenceRequests.dueDate)),
    db.select().from(auditFindings).where(eq(auditFindings.controlDbId, id)).orderBy(asc(auditFindings.targetDate)),
    db.select().from(complianceEvents).where(eq(complianceEvents.controlDbId, id)).orderBy(desc(complianceEvents.createdAt)),
  ]);

  return buildControlDetail(control, requests, findings, events);
}

export const controlsRoute = new Hono()
  .get("/", async (c) => {
    const [controlRows, requestRows, findingRows] = await Promise.all([
      db.select().from(controls).orderBy(desc(controls.updatedAt)),
      db.select().from(evidenceRequests),
      db.select().from(auditFindings),
    ]);

    return c.json(
      controlRows.map((control) => {
        const requests = requestRows.filter((request) => request.controlDbId === control.id);
        const findings = findingRows.filter((finding) => finding.controlDbId === control.id);
        return {
          ...control,
          openRequestCount: requests.filter((request) => isRequestOpen(request.status)).length,
          overdueRequestCount: requests.filter((request) => isRequestOverdue(request)).length,
          openFindingCount: findings.filter((finding) => isFindingOpen(finding.status)).length,
          healthScore: controlHealthScore(control, requests, findings),
        };
      }),
    );
  })
  .get("/:id", async (c) => {
    const detail = await getControlDetail(Number(c.req.param("id")));
    if (!detail) {
      return c.json({ error: "Control not found" }, 404);
    }

    return c.json(detail);
  })
  .post("/", async (c) => {
    const payload = controlSchema.parse(await c.req.json());
    const [inserted] = await db
      .insert(controls)
      .values(payload)
      .returning({ id: controls.id, controlId: controls.controlId, owner: controls.owner });

    await db.insert(complianceEvents).values({
      controlDbId: inserted.id,
      eventType: "control-created",
      actor: inserted.owner,
      details: `Registered control ${inserted.controlId} in the register.`,
    });

    return c.json(await getControlDetail(inserted.id), 201);
  })
  .put("/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const [current] = await db.select().from(controls).where(eq(controls.id, id));
    if (!current) {
      return c.json({ error: "Control not found" }, 404);
    }

    const payload = controlSchema.parse(await c.req.json());
    await db.update(controls).set({ ...payload, updatedAt: new Date() }).where(eq(controls.id, id));

    await db.insert(complianceEvents).values({
      controlDbId: id,
      eventType: "control-updated",
      actor: payload.owner,
      details: `Updated control ${payload.controlId}.`,
    });

    return c.json(await getControlDetail(id));
  })
  .delete("/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const [control] = await db.select().from(controls).where(eq(controls.id, id));
    if (!control) {
      return c.json({ error: "Control not found" }, 404);
    }

    const requestRows = await db.select({ id: evidenceRequests.id }).from(evidenceRequests).where(eq(evidenceRequests.controlDbId, id));
    if (requestRows.length > 0) {
      await db
        .update(auditFindings)
        .set({ controlDbId: null, evidenceRequestId: null, updatedAt: new Date() })
        .where(inArray(auditFindings.evidenceRequestId, requestRows.map((row) => row.id)));
    }
    await db.update(auditFindings).set({ controlDbId: null, updatedAt: new Date() }).where(eq(auditFindings.controlDbId, id));
    await db.delete(controls).where(eq(controls.id, id));
    return c.json({ ok: true });
  });
