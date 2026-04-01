import { Router } from "express";
import { nanoid } from "nanoid";
import { db, schema } from "../db/index.js";
import { eq, sql } from "drizzle-orm";
import { createOrganizationSchema } from "@undertaker/shared";
import { getOrgMonthlyCostCents, getOrgMonthlyTokens } from "../services/cost-tracker.js";
import { getUserOrgIds, requireOrgAccess } from "../middleware/org-access.js";

const router = Router();

// List organizations (only user's orgs)
router.get("/", async (req, res) => {
  const userOrgIds = await getUserOrgIds(req.user!.id);
  if (userOrgIds.length === 0) return res.json([]);
  const rows = await db.select().from(schema.organizations)
    .where(sql`${schema.organizations.id} IN (${sql.join(userOrgIds.map(id => sql`${id}`), sql`, `)})`)
    .orderBy(schema.organizations.createdAt);
  res.json(rows);
});

// Get organization by ID
router.get("/:id", async (req, res) => {
  if (!(await requireOrgAccess(req.user!.id, req.params.id))) return res.status(403).json({ error: "Access denied" });
  const row = await db.query.organizations.findFirst({ where: eq(schema.organizations.id, req.params.id) });
  if (!row) return res.status(404).json({ error: "Organization not found" });
  res.json(row);
});

// Create organization (creator becomes admin)
router.post("/", async (req, res) => {
  const parsed = createOrganizationSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const existing = await db.select().from(schema.organizations).where(eq(schema.organizations.slug, parsed.data.slug));
  if (existing.length > 0) return res.status(409).json({ error: "Slug already in use" });

  const now = new Date().toISOString();
  const org = { id: nanoid(), ...parsed.data, status: "active" as const, createdAt: now, updatedAt: now };

  await db.insert(schema.organizations).values(org);

  // Make creator an admin of the new org
  await db.insert(schema.orgMembers).values({
    userId: req.user!.id,
    organizationId: org.id,
    role: "admin",
    createdAt: now,
  });

  res.status(201).json(org);
});

// Update organization
router.patch("/:id", async (req, res) => {
  if (!(await requireOrgAccess(req.user!.id, req.params.id))) return res.status(403).json({ error: "Access denied" });
  const existing = await db.query.organizations.findFirst({ where: eq(schema.organizations.id, req.params.id) });
  if (!existing) return res.status(404).json({ error: "Organization not found" });

  const allowedFields = ["name", "slug", "description", "maxCostCentsMonthly", "maxTotalTokensMonthly", "status"] as const;
  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  await db.update(schema.organizations).set(updates).where(eq(schema.organizations.id, req.params.id));
  res.json({ ...existing, ...updates });
});

// Delete organization
router.delete("/:id", async (req, res) => {
  if (!(await requireOrgAccess(req.user!.id, req.params.id))) return res.status(403).json({ error: "Access denied" });
  await db.delete(schema.organizations).where(eq(schema.organizations.id, req.params.id));
  res.status(204).send();
});

// Get organization stats
router.get("/:id/stats", async (req, res) => {
  if (!(await requireOrgAccess(req.user!.id, req.params.id))) return res.status(403).json({ error: "Access denied" });
  const orgId = req.params.id;
  const org = await db.query.organizations.findFirst({ where: eq(schema.organizations.id, orgId) });
  if (!org) return res.status(404).json({ error: "Organization not found" });

  const workspaceRows = await db.select().from(schema.workspaces).where(eq(schema.workspaces.organizationId, orgId));
  const workspaceIds = workspaceRows.map(w => w.id);

  let agentCount = 0;
  let runCount = 0;
  if (workspaceIds.length > 0) {
    const agentResult = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(schema.agents)
      .where(sql`${schema.agents.workspaceId} IN (${sql.join(workspaceIds.map(id => sql`${id}`), sql`, `)})`);
    agentCount = agentResult[0]?.count ?? 0;

    const runResult = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(schema.runs)
      .where(sql`${schema.runs.workspaceId} IN (${sql.join(workspaceIds.map(id => sql`${id}`), sql`, `)})`);
    runCount = runResult[0]?.count ?? 0;
  }

  const monthlyTokens = await getOrgMonthlyTokens(orgId);
  const monthlyCostCents = await getOrgMonthlyCostCents(orgId);

  res.json({
    organization: org,
    workspaceCount: workspaceRows.length,
    agentCount,
    runCount,
    monthlyTokens,
    monthlyCostCents,
  });
});

// List workspaces in organization
router.get("/:id/workspaces", async (req, res) => {
  if (!(await requireOrgAccess(req.user!.id, req.params.id))) return res.status(403).json({ error: "Access denied" });
  const rows = await db.select().from(schema.workspaces).where(eq(schema.workspaces.organizationId, req.params.id));
  res.json(rows);
});

export default router;
