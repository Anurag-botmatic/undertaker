import { Router } from "express";
import { nanoid } from "nanoid";
import { db, schema } from "../db/index.js";
import { eq, sql } from "drizzle-orm";
import { createWorkspaceSchema } from "@undertaker/shared";
import { getUserOrgIds, requireOrgAccess } from "../middleware/org-access.js";

const router = Router();

// List workspaces (scoped to user's orgs)
router.get("/", async (req, res) => {
  const organizationId = req.query.organizationId as string | undefined;
  const userOrgIds = await getUserOrgIds(req.user!.id);
  if (userOrgIds.length === 0) return res.json([]);

  if (organizationId) {
    if (!userOrgIds.includes(organizationId)) return res.status(403).json({ error: "Access denied" });
    const rows = await db.select().from(schema.workspaces).where(eq(schema.workspaces.organizationId, organizationId)).orderBy(schema.workspaces.createdAt);
    return res.json(rows);
  }

  const rows = await db.select().from(schema.workspaces)
    .where(sql`${schema.workspaces.organizationId} IN (${sql.join(userOrgIds.map(id => sql`${id}`), sql`, `)})`)
    .orderBy(schema.workspaces.createdAt);
  res.json(rows);
});

// Get workspace by ID
router.get("/:id", async (req, res) => {
  const row = await db.query.workspaces.findFirst({ where: eq(schema.workspaces.id, req.params.id) });
  if (!row) return res.status(404).json({ error: "Workspace not found" });
  if (row.organizationId && !(await requireOrgAccess(req.user!.id, row.organizationId))) return res.status(403).json({ error: "Access denied" });
  res.json(row);
});

// Create workspace
router.post("/", async (req, res) => {
  const parsed = createWorkspaceSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  if (parsed.data.organizationId) {
    if (!(await requireOrgAccess(req.user!.id, parsed.data.organizationId))) return res.status(403).json({ error: "Access denied" });
  }

  const now = new Date().toISOString();
  const workspace = { id: nanoid(), ...parsed.data, createdAt: now, updatedAt: now };

  await db.insert(schema.workspaces).values(workspace);
  res.status(201).json(workspace);
});

// Update workspace
router.patch("/:id", async (req, res) => {
  const existing = await db.query.workspaces.findFirst({ where: eq(schema.workspaces.id, req.params.id) });
  if (!existing) return res.status(404).json({ error: "Workspace not found" });
  if (existing.organizationId && !(await requireOrgAccess(req.user!.id, existing.organizationId))) return res.status(403).json({ error: "Access denied" });

  const updates = {
    ...(req.body.name && { name: req.body.name }),
    ...(req.body.description !== undefined && { description: req.body.description }),
    updatedAt: new Date().toISOString(),
  };

  await db.update(schema.workspaces).set(updates).where(eq(schema.workspaces.id, req.params.id));
  res.json({ ...existing, ...updates });
});

// Delete workspace
router.delete("/:id", async (req, res) => {
  const existing = await db.query.workspaces.findFirst({ where: eq(schema.workspaces.id, req.params.id) });
  if (!existing) return res.status(404).json({ error: "Workspace not found" });
  if (existing.organizationId && !(await requireOrgAccess(req.user!.id, existing.organizationId))) return res.status(403).json({ error: "Access denied" });

  await db.delete(schema.workspaces).where(eq(schema.workspaces.id, req.params.id));
  res.status(204).send();
});

export default router;
