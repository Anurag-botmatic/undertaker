import { db, schema } from "../db/index.js";
import { eq, sql, and, gte } from "drizzle-orm";

// ── Agent-level aggregates ─────────────────────────────────────────────────

export async function getAgentTotalTokens(agentId: string): Promise<number> {
  const result = await db
    .select({ total: sql<number>`COALESCE(SUM(json_extract(${schema.runs.tokenUsage}, '$.totalTokens')), 0)` })
    .from(schema.runs)
    .where(and(eq(schema.runs.agentId, agentId), eq(schema.runs.status, "completed")));
  return result[0]?.total ?? 0;
}

export async function getAgentTotalCostCents(agentId: string): Promise<number> {
  const result = await db
    .select({ total: sql<number>`COALESCE(SUM(${schema.runs.costCents}), 0)` })
    .from(schema.runs)
    .where(and(eq(schema.runs.agentId, agentId), eq(schema.runs.status, "completed")));
  return result[0]?.total ?? 0;
}

// ── Org-level monthly aggregates ───────────────────────────────────────────

function getMonthStart(): string {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
}

export async function getOrgMonthlyTokens(orgId: string): Promise<number> {
  const monthStart = getMonthStart();
  const result = await db
    .select({ total: sql<number>`COALESCE(SUM(json_extract(${schema.runs.tokenUsage}, '$.totalTokens')), 0)` })
    .from(schema.runs)
    .innerJoin(schema.workspaces, eq(schema.runs.workspaceId, schema.workspaces.id))
    .where(and(
      eq(schema.workspaces.organizationId, orgId),
      eq(schema.runs.status, "completed"),
      gte(schema.runs.createdAt, monthStart),
    ));
  return result[0]?.total ?? 0;
}

export async function getOrgMonthlyCostCents(orgId: string): Promise<number> {
  const monthStart = getMonthStart();
  const result = await db
    .select({ total: sql<number>`COALESCE(SUM(${schema.runs.costCents}), 0)` })
    .from(schema.runs)
    .innerJoin(schema.workspaces, eq(schema.runs.workspaceId, schema.workspaces.id))
    .where(and(
      eq(schema.workspaces.organizationId, orgId),
      eq(schema.runs.status, "completed"),
      gte(schema.runs.createdAt, monthStart),
    ));
  return result[0]?.total ?? 0;
}

// ── Cap checking ───────────────────────────────────────────────────────────

interface CapCheckResult {
  allowed: boolean;
  reason?: string;
}

export async function checkAgentCaps(agent: {
  id: string;
  maxCostCents: number | null;
  maxTotalTokens: number | null;
}): Promise<CapCheckResult> {
  if (agent.maxTotalTokens != null) {
    const totalTokens = await getAgentTotalTokens(agent.id);
    if (totalTokens >= agent.maxTotalTokens) {
      return { allowed: false, reason: `Agent token cap exceeded (${totalTokens}/${agent.maxTotalTokens} tokens used)` };
    }
  }

  if (agent.maxCostCents != null) {
    const totalCost = await getAgentTotalCostCents(agent.id);
    if (totalCost >= agent.maxCostCents) {
      return { allowed: false, reason: `Agent cost cap exceeded (${totalCost.toFixed(2)}/${agent.maxCostCents} cents used)` };
    }
  }

  return { allowed: true };
}

export async function checkOrgCaps(orgId: string): Promise<CapCheckResult> {
  const org = await db.query.organizations.findFirst({
    where: eq(schema.organizations.id, orgId),
  });
  if (!org) return { allowed: true };

  if (org.maxTotalTokensMonthly != null) {
    const monthlyTokens = await getOrgMonthlyTokens(orgId);
    if (monthlyTokens >= org.maxTotalTokensMonthly) {
      return { allowed: false, reason: `Organization monthly token cap exceeded (${monthlyTokens}/${org.maxTotalTokensMonthly} tokens)` };
    }
  }

  if (org.maxCostCentsMonthly != null) {
    const monthlyCost = await getOrgMonthlyCostCents(orgId);
    if (monthlyCost >= org.maxCostCentsMonthly) {
      return { allowed: false, reason: `Organization monthly cost cap exceeded (${monthlyCost.toFixed(2)}/${org.maxCostCentsMonthly} cents)` };
    }
  }

  return { allowed: true };
}
