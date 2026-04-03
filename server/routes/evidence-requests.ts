import { asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/client";
import { complianceEvents, controls, evidenceRequests } from "../db/schema";

const evidenceRequestSchema = z.object({
  controlDbId: z.number().int().positive(),
  dueDate: z.string().datetime(),
  requester: z.string().min(2),
  assignee: z.string().min(2),
  status: z.enum(["draft", "requested", "in-review", "fulfilled", "overdue"]),
  notes: z.string().min(12),
});

async function listEvidenceRequests() {
  const [requestRows, controlRows] = await Promise.all([
    db.select().from(evidenceRequests).orderBy(asc(evidenceRequests.dueDate)),
    db.select().from(controls),
  ]);

  return requestRows.map((request) => {
    const control = controlRows.find((item) => item.id === request.controlDbId);
    return {
      ...request,
      controlId: control?.controlId ?? "Unknown control",
      framework: control?.framework ?? null,
      controlOwner: control?.owner ?? null,
    };
  });
}

export const evidenceRequestsRoute = new Hono()
  .get("/", async (c) => c.json(await listEvidenceRequests()))
  .post("/", async (c) => {
    const payload = evidenceRequestSchema.parse(await c.req.json());
    const [control] = await db.select().from(controls).where(eq(controls.id, payload.controlDbId));
    if (!control) {
      return c.json({ error: "Control not found" }, 404);
    }

    const [inserted] = await db
      .insert(evidenceRequests)
      .values({
        ...payload,
        dueDate: new Date(payload.dueDate),
      })
      .returning({ id: evidenceRequests.id });

    await db.update(controls).set({ updatedAt: new Date() }).where(eq(controls.id, control.id));
    await db.insert(complianceEvents).values({
      controlDbId: control.id,
      evidenceRequestId: inserted.id,
      eventType: "request-created",
      actor: payload.requester,
      details: `Evidence request opened for ${control.controlId}.`,
    });

    return c.json(await listEvidenceRequests(), 201);
  })
  .put("/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const [current] = await db.select().from(evidenceRequests).where(eq(evidenceRequests.id, id));
    if (!current) {
      return c.json({ error: "Evidence request not found" }, 404);
    }

    const payload = evidenceRequestSchema.parse(await c.req.json());
    const [control] = await db.select().from(controls).where(eq(controls.id, payload.controlDbId));
    if (!control) {
      return c.json({ error: "Control not found" }, 404);
    }

    await db
      .update(evidenceRequests)
      .set({
        ...payload,
        dueDate: new Date(payload.dueDate),
        updatedAt: new Date(),
      })
      .where(eq(evidenceRequests.id, id));

    await db.update(controls).set({ updatedAt: new Date() }).where(eq(controls.id, control.id));
    await db.insert(complianceEvents).values({
      controlDbId: control.id,
      evidenceRequestId: id,
      eventType: payload.status === "fulfilled" ? "request-completed" : "request-updated",
      actor: payload.assignee,
      details:
        payload.status === "fulfilled"
          ? `Evidence request for ${control.controlId} marked fulfilled.`
          : `Evidence request for ${control.controlId} updated.`,
    });

    return c.json(await listEvidenceRequests());
  })
  .delete("/:id", async (c) => {
    const id = Number(c.req.param("id"));
    await db.delete(evidenceRequests).where(eq(evidenceRequests.id, id));
    return c.json(await listEvidenceRequests());
  });
