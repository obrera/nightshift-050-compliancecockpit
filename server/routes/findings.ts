import { asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/client";
import { auditFindings, complianceEvents, controls, evidenceRequests } from "../db/schema";

const auditFindingSchema = z.object({
  title: z.string().min(3),
  severity: z.enum(["low", "medium", "high", "critical"]),
  controlDbId: z.number().int().positive().nullable(),
  evidenceRequestId: z.number().int().positive().nullable(),
  remediationOwner: z.string().min(2),
  targetDate: z.string().datetime(),
  status: z.enum(["open", "in-progress", "monitoring", "remediated", "closed"]),
  details: z.string().min(12),
});

async function listFindings() {
  const [findingRows, controlRows, requestRows] = await Promise.all([
    db.select().from(auditFindings).orderBy(asc(auditFindings.targetDate)),
    db.select().from(controls),
    db.select().from(evidenceRequests),
  ]);

  return findingRows.map((finding) => {
    const control = controlRows.find((item) => item.id === finding.controlDbId);
    const request = requestRows.find((item) => item.id === finding.evidenceRequestId);
    return {
      ...finding,
      controlId: control?.controlId ?? null,
      framework: control?.framework ?? null,
      evidenceRequestStatus: request?.status ?? null,
    };
  });
}

export const findingsRoute = new Hono()
  .get("/", async (c) => c.json(await listFindings()))
  .post("/", async (c) => {
    const payload = auditFindingSchema.parse(await c.req.json());
    if (payload.evidenceRequestId) {
      const [request] = await db.select().from(evidenceRequests).where(eq(evidenceRequests.id, payload.evidenceRequestId));
      if (!request) {
        return c.json({ error: "Evidence request not found" }, 404);
      }
    }
    if (payload.controlDbId) {
      const [control] = await db.select().from(controls).where(eq(controls.id, payload.controlDbId));
      if (!control) {
        return c.json({ error: "Control not found" }, 404);
      }
    }

    const [inserted] = await db
      .insert(auditFindings)
      .values({
        ...payload,
        targetDate: new Date(payload.targetDate),
      })
      .returning({ id: auditFindings.id });

    if (payload.controlDbId) {
      await db.update(controls).set({ updatedAt: new Date() }).where(eq(controls.id, payload.controlDbId));
    }

    await db.insert(complianceEvents).values({
      controlDbId: payload.controlDbId,
      evidenceRequestId: payload.evidenceRequestId,
      findingId: inserted.id,
      eventType: "finding-created",
      actor: payload.remediationOwner,
      details: `Audit finding opened: ${payload.title}.`,
    });

    return c.json(await listFindings(), 201);
  })
  .put("/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const [current] = await db.select().from(auditFindings).where(eq(auditFindings.id, id));
    if (!current) {
      return c.json({ error: "Audit finding not found" }, 404);
    }

    const payload = auditFindingSchema.parse(await c.req.json());
    await db
      .update(auditFindings)
      .set({
        ...payload,
        targetDate: new Date(payload.targetDate),
        updatedAt: new Date(),
      })
      .where(eq(auditFindings.id, id));

    if (payload.controlDbId) {
      await db.update(controls).set({ updatedAt: new Date() }).where(eq(controls.id, payload.controlDbId));
    }

    await db.insert(complianceEvents).values({
      controlDbId: payload.controlDbId,
      evidenceRequestId: payload.evidenceRequestId,
      findingId: id,
      eventType: payload.status === "remediated" ? "finding-remediated" : "finding-updated",
      actor: payload.remediationOwner,
      details:
        payload.status === "remediated"
          ? `Audit finding ${payload.title} marked remediated.`
          : `Audit finding ${payload.title} updated.`,
    });

    return c.json(await listFindings());
  })
  .delete("/:id", async (c) => {
    const id = Number(c.req.param("id"));
    await db.delete(auditFindings).where(eq(auditFindings.id, id));
    return c.json(await listFindings());
  });
