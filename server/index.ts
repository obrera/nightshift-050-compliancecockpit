import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { initializeDatabase } from "./db/init";
import { controlsRoute } from "./routes/controls";
import { dashboardRoute } from "./routes/dashboard";
import { evidenceRequestsRoute } from "./routes/evidence-requests";
import { findingsRoute } from "./routes/findings";

export const app = new Hono();

app.use("/api/*", cors());
app.get("/api/health", (c) => c.json({ ok: true, service: "compliancecockpit-050" }));
app.route("/api/controls", controlsRoute);
app.route("/api/evidence-requests", evidenceRequestsRoute);
app.route("/api/findings", findingsRoute);
app.route("/api/dashboard", dashboardRoute);

const publicDir = join(process.cwd(), "dist/public");

if (existsSync(publicDir)) {
  app.use("/*", serveStatic({ root: "./dist/public" }));
  app.get("*", async (c) => c.html(await Bun.file(join(publicDir, "index.html")).text()));
} else {
  app.get("/", (c) =>
    c.html(
      "<html><body style='font-family:sans-serif;background:#07111b;color:#e7eef7;padding:24px'>Build ComplianceCockpit frontend assets with `bun run build`.</body></html>",
    ),
  );
}

await initializeDatabase();

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 3000);
  serve({
    fetch: app.fetch,
    port,
  });
  console.log(`ComplianceCockpit 050 listening on http://localhost:${port}`);
}
