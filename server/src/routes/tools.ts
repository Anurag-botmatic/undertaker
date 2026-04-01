import { Router } from "express";
import { nanoid } from "nanoid";
import { db, schema } from "../db/index.js";
import { eq, sql } from "drizzle-orm";
import { createToolSchema } from "@undertaker/shared";
import { getUserOrgIds } from "../middleware/org-access.js";

const router = Router();

// List tools (scoped to user's orgs)
router.get("/", async (req, res) => {
  const workspaceId = req.query.workspaceId as string | undefined;
  const userOrgIds = await getUserOrgIds(req.user!.id);
  if (userOrgIds.length === 0) return res.json([]);

  if (workspaceId) {
    const rows = await db.select().from(schema.tools).where(eq(schema.tools.workspaceId, workspaceId));
    return res.json(rows);
  }

  const rows = await db
    .select({ tools: schema.tools })
    .from(schema.tools)
    .innerJoin(schema.workspaces, eq(schema.tools.workspaceId, schema.workspaces.id))
    .where(sql`${schema.workspaces.organizationId} IN (${sql.join(userOrgIds.map(id => sql`${id}`), sql`, `)})`);
  res.json(rows.map(r => r.tools));
});

// Get tool by ID
router.get("/:id", async (req, res) => {
  const row = await db.query.tools.findFirst({ where: eq(schema.tools.id, req.params.id) });
  if (!row) return res.status(404).json({ error: "Tool not found" });
  res.json(row);
});

// Create tool
router.post("/", async (req, res) => {
  const parsed = createToolSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const now = new Date().toISOString();
  const tool = {
    id: nanoid(),
    ...parsed.data,
    config: JSON.stringify(parsed.data.config),
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(schema.tools).values(tool);
  res.status(201).json({ ...tool, config: parsed.data.config });
});

// Update tool
router.patch("/:id", async (req, res) => {
  const existing = await db.query.tools.findFirst({ where: eq(schema.tools.id, req.params.id) });
  if (!existing) return res.status(404).json({ error: "Tool not found" });

  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (req.body.name) updates.name = req.body.name;
  if (req.body.description !== undefined) updates.description = req.body.description;
  if (req.body.type) updates.type = req.body.type;
  if (req.body.config) updates.config = JSON.stringify(req.body.config);

  await db.update(schema.tools).set(updates).where(eq(schema.tools.id, req.params.id));
  res.json({ ...existing, ...updates });
});

// Delete tool
router.delete("/:id", async (req, res) => {
  await db.delete(schema.tools).where(eq(schema.tools.id, req.params.id));
  res.status(204).send();
});

export default router;
