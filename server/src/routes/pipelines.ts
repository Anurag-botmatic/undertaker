import { Router } from "express";
import { nanoid } from "nanoid";
import { db, schema } from "../db/index.js";
import { eq, desc, sql } from "drizzle-orm";
import { createPipelineSchema } from "@undertaker/shared";
import { getUserOrgIds } from "../middleware/org-access.js";

const router = Router();

// List pipelines (scoped to user's orgs)
router.get("/", async (req, res) => {
  const workspaceId = req.query.workspaceId as string | undefined;
  const userOrgIds = await getUserOrgIds(req.user!.id);
  if (userOrgIds.length === 0) return res.json([]);

  if (workspaceId) {
    const rows = await db.select().from(schema.pipelines).where(eq(schema.pipelines.workspaceId, workspaceId));
    return res.json(rows);
  }

  const rows = await db
    .select({ pipelines: schema.pipelines })
    .from(schema.pipelines)
    .innerJoin(schema.workspaces, eq(schema.pipelines.workspaceId, schema.workspaces.id))
    .where(sql`${schema.workspaces.organizationId} IN (${sql.join(userOrgIds.map(id => sql`${id}`), sql`, `)})`);
  res.json(rows.map(r => r.pipelines));
});

// Get pipeline by ID
router.get("/:id", async (req, res) => {
  const row = await db.query.pipelines.findFirst({ where: eq(schema.pipelines.id, req.params.id) });
  if (!row) return res.status(404).json({ error: "Pipeline not found" });
  res.json(row);
});

// Create pipeline
router.post("/", async (req, res) => {
  const parsed = createPipelineSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const now = new Date().toISOString();
  const pipeline = {
    id: nanoid(),
    ...parsed.data,
    graph: JSON.stringify(parsed.data.graph),
    status: "draft" as const,
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(schema.pipelines).values(pipeline);
  res.status(201).json({ ...pipeline, graph: parsed.data.graph });
});

// Update pipeline
router.patch("/:id", async (req, res) => {
  const existing = await db.query.pipelines.findFirst({ where: eq(schema.pipelines.id, req.params.id) });
  if (!existing) return res.status(404).json({ error: "Pipeline not found" });

  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (req.body.name) updates.name = req.body.name;
  if (req.body.description !== undefined) updates.description = req.body.description;
  if (req.body.graph) updates.graph = JSON.stringify(req.body.graph);
  if (req.body.schedule !== undefined) updates.schedule = req.body.schedule;
  if (req.body.status) updates.status = req.body.status;

  await db.update(schema.pipelines).set(updates).where(eq(schema.pipelines.id, req.params.id));
  res.json({ ...existing, ...updates });
});

// Delete pipeline
router.delete("/:id", async (req, res) => {
  await db.delete(schema.pipelines).where(eq(schema.pipelines.id, req.params.id));
  res.status(204).send();
});

// List pipeline runs
router.get("/:id/runs", async (req, res) => {
  const rows = await db.select().from(schema.pipelineRuns)
    .where(eq(schema.pipelineRuns.pipelineId, req.params.id))
    .orderBy(desc(schema.pipelineRuns.createdAt));
  res.json(rows);
});

// Trigger pipeline run
router.post("/:id/run", async (req, res) => {
  const pipeline = await db.query.pipelines.findFirst({ where: eq(schema.pipelines.id, req.params.id) });
  if (!pipeline) return res.status(404).json({ error: "Pipeline not found" });

  const now = new Date().toISOString();
  const pipelineRun = {
    id: nanoid(),
    pipelineId: pipeline.id,
    status: "pending" as const,
    input: req.body.input ? JSON.stringify(req.body.input) : null,
    createdAt: now,
  };

  await db.insert(schema.pipelineRuns).values(pipelineRun);
  res.status(201).json(pipelineRun);
});

export default router;
