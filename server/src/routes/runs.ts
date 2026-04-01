import { Router } from "express";
import { nanoid } from "nanoid";
import { db, schema } from "../db/index.js";
import { eq, desc, sql } from "drizzle-orm";
import { createRunSchema } from "@undertaker/shared";
import { executeRun } from "../services/agent-executor.js";
import { getUserOrgIds } from "../middleware/org-access.js";

const router = Router();

// List runs (scoped to user's orgs)
router.get("/", async (req, res) => {
  const { agentId, workspaceId, organizationId } = req.query as Record<string, string>;
  const userOrgIds = await getUserOrgIds(req.user!.id);
  if (userOrgIds.length === 0) return res.json([]);

  if (agentId) {
    const rows = await db.select().from(schema.runs).where(eq(schema.runs.agentId, agentId)).orderBy(desc(schema.runs.createdAt));
    return res.json(rows);
  }

  if (workspaceId) {
    const rows = await db.select().from(schema.runs).where(eq(schema.runs.workspaceId, workspaceId)).orderBy(desc(schema.runs.createdAt));
    return res.json(rows);
  }

  if (organizationId) {
    if (!userOrgIds.includes(organizationId)) return res.status(403).json({ error: "Access denied" });
    const rows = await db
      .select({ runs: schema.runs })
      .from(schema.runs)
      .innerJoin(schema.workspaces, eq(schema.runs.workspaceId, schema.workspaces.id))
      .where(eq(schema.workspaces.organizationId, organizationId))
      .orderBy(desc(schema.runs.createdAt))
      .limit(100);
    return res.json(rows.map(r => r.runs));
  }

  // Default: return runs from user's orgs only
  const rows = await db
    .select({ runs: schema.runs })
    .from(schema.runs)
    .innerJoin(schema.workspaces, eq(schema.runs.workspaceId, schema.workspaces.id))
    .where(sql`${schema.workspaces.organizationId} IN (${sql.join(userOrgIds.map(id => sql`${id}`), sql`, `)})`)
    .orderBy(desc(schema.runs.createdAt))
    .limit(100);
  res.json(rows.map(r => r.runs));
});

// Get run by ID
router.get("/:id", async (req, res) => {
  const row = await db.query.runs.findFirst({ where: eq(schema.runs.id, req.params.id) });
  if (!row) return res.status(404).json({ error: "Run not found" });
  res.json(row);
});

// Get run steps
router.get("/:id/steps", async (req, res) => {
  const rows = await db.select().from(schema.runSteps)
    .where(eq(schema.runSteps.runId, req.params.id))
    .orderBy(schema.runSteps.stepIndex);
  res.json(rows);
});

// Create and execute a run
router.post("/", async (req, res) => {
  const parsed = createRunSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const agent = await db.query.agents.findFirst({ where: eq(schema.agents.id, parsed.data.agentId) });
  if (!agent) return res.status(404).json({ error: "Agent not found" });

  const now = new Date().toISOString();
  const run = {
    id: nanoid(),
    workspaceId: agent.workspaceId,
    agentId: parsed.data.agentId,
    input: parsed.data.input,
    status: "pending" as const,
    createdAt: now,
  };

  await db.insert(schema.runs).values(run);
  res.status(201).json(run);

  executeRun(run.id).catch((err) => {
    console.error(`Run ${run.id} failed:`, err);
  });
});

// Cancel a run
router.post("/:id/cancel", async (req, res) => {
  const run = await db.query.runs.findFirst({ where: eq(schema.runs.id, req.params.id) });
  if (!run) return res.status(404).json({ error: "Run not found" });
  if (run.status !== "pending" && run.status !== "running") {
    return res.status(400).json({ error: "Run is not cancellable" });
  }

  await db.update(schema.runs).set({
    status: "cancelled",
    completedAt: new Date().toISOString(),
  }).where(eq(schema.runs.id, req.params.id));

  res.json({ id: run.id, status: "cancelled" });
});

export default router;
