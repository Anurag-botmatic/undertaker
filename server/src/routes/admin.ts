import { Router } from "express";
import { db, schema } from "../db/index.js";
import { sql, eq } from "drizzle-orm";
import { getOrgMonthlyCostCents, getOrgMonthlyTokens } from "../services/cost-tracker.js";

const router = Router();

// Global platform overview
router.get("/overview", async (_req, res) => {
  const [orgCount] = await db.select({ count: sql<number>`COUNT(*)` }).from(schema.organizations);
  const [wsCount] = await db.select({ count: sql<number>`COUNT(*)` }).from(schema.workspaces);
  const [agentCount] = await db.select({ count: sql<number>`COUNT(*)` }).from(schema.agents);
  const [runCount] = await db.select({ count: sql<number>`COUNT(*)` }).from(schema.runs);
  const [totalCost] = await db.select({ total: sql<number>`COALESCE(SUM(${schema.runs.costCents}), 0)` }).from(schema.runs);
  const [totalTokens] = await db.select({ total: sql<number>`COALESCE(SUM(json_extract(${schema.runs.tokenUsage}, '$.totalTokens')), 0)` }).from(schema.runs);

  res.json({
    organizations: orgCount.count,
    workspaces: wsCount.count,
    agents: agentCount.count,
    runs: runCount.count,
    totalCostCents: totalCost.total,
    totalTokens: totalTokens.total,
  });
});

// All organizations with inline stats
router.get("/organizations", async (_req, res) => {
  const orgs = await db.select().from(schema.organizations).orderBy(schema.organizations.createdAt);

  const result = await Promise.all(orgs.map(async (org) => {
    const workspaceRows = await db.select().from(schema.workspaces).where(eq(schema.workspaces.organizationId, org.id));
    const workspaceIds = workspaceRows.map(w => w.id);

    let agentCount = 0;
    let runCount = 0;
    if (workspaceIds.length > 0) {
      const [agents] = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(schema.agents)
        .where(sql`${schema.agents.workspaceId} IN (${sql.join(workspaceIds.map(id => sql`${id}`), sql`, `)})`);
      agentCount = agents.count;

      const [runs] = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(schema.runs)
        .where(sql`${schema.runs.workspaceId} IN (${sql.join(workspaceIds.map(id => sql`${id}`), sql`, `)})`);
      runCount = runs.count;
    }

    const monthlyTokens = await getOrgMonthlyTokens(org.id);
    const monthlyCostCents = await getOrgMonthlyCostCents(org.id);

    return {
      ...org,
      workspaceCount: workspaceRows.length,
      agentCount,
      runCount,
      monthlyTokens,
      monthlyCostCents,
    };
  }));

  res.json(result);
});

export default router;
