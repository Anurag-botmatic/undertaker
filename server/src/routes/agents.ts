import { Router } from "express";
import { nanoid } from "nanoid";
import { db, schema } from "../db/index.js";
import { eq, and, sql } from "drizzle-orm";
import { createAgentSchema } from "@undertaker/shared";
import { getUserOrgIds } from "../middleware/org-access.js";

const router = Router();

// List agents (scoped to user's orgs)
router.get("/", async (req, res) => {
  const workspaceId = req.query.workspaceId as string | undefined;
  const userOrgIds = await getUserOrgIds(req.user!.id);
  if (userOrgIds.length === 0) return res.json([]);

  if (workspaceId) {
    const rows = await db.select().from(schema.agents).where(eq(schema.agents.workspaceId, workspaceId));
    return res.json(rows);
  }

  const rows = await db
    .select({ agents: schema.agents })
    .from(schema.agents)
    .innerJoin(schema.workspaces, eq(schema.agents.workspaceId, schema.workspaces.id))
    .where(sql`${schema.workspaces.organizationId} IN (${sql.join(userOrgIds.map(id => sql`${id}`), sql`, `)})`);
  res.json(rows.map(r => r.agents));
});

// Get agent by ID
router.get("/:id", async (req, res) => {
  const row = await db.query.agents.findFirst({ where: eq(schema.agents.id, req.params.id) });
  if (!row) return res.status(404).json({ error: "Agent not found" });
  res.json(row);
});

// Create agent
router.post("/", async (req, res) => {
  const parsed = createAgentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const now = new Date().toISOString();
  const agent = { id: nanoid(), ...parsed.data, createdAt: now, updatedAt: now };

  await db.insert(schema.agents).values(agent);
  res.status(201).json(agent);
});

// Update agent
router.patch("/:id", async (req, res) => {
  const existing = await db.query.agents.findFirst({ where: eq(schema.agents.id, req.params.id) });
  if (!existing) return res.status(404).json({ error: "Agent not found" });

  const allowedFields = [
    "name", "description", "systemPrompt", "model", "provider",
    "temperature", "maxTokens", "topP", "topK", "status",
    "maxCostCents", "maxTotalTokens",
  ] as const;

  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  await db.update(schema.agents).set(updates).where(eq(schema.agents.id, req.params.id));
  res.json({ ...existing, ...updates });
});

// Delete agent
router.delete("/:id", async (req, res) => {
  await db.delete(schema.agents).where(eq(schema.agents.id, req.params.id));
  res.status(204).send();
});

// Attach tool to agent
router.post("/:id/tools", async (req, res) => {
  const { toolId } = req.body;
  if (!toolId) return res.status(400).json({ error: "toolId is required" });

  await db.insert(schema.agentTools).values({ agentId: req.params.id, toolId });
  res.status(201).json({ agentId: req.params.id, toolId });
});

// List agent tools
router.get("/:id/tools", async (req, res) => {
  const rows = await db
    .select({ tool: schema.tools })
    .from(schema.agentTools)
    .innerJoin(schema.tools, eq(schema.agentTools.toolId, schema.tools.id))
    .where(eq(schema.agentTools.agentId, req.params.id));

  res.json(rows.map((r) => r.tool));
});

// Detach tool from agent
router.delete("/:id/tools/:toolId", async (req, res) => {
  await db.delete(schema.agentTools).where(
    and(eq(schema.agentTools.agentId, req.params.id), eq(schema.agentTools.toolId, req.params.toolId))
  );
  res.status(204).send();
});

export default router;
