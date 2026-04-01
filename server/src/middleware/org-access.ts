import { db, schema } from "../db/index.js";
import { eq, and } from "drizzle-orm";

export async function getUserOrgIds(userId: string): Promise<string[]> {
  const rows = await db
    .select({ organizationId: schema.orgMembers.organizationId })
    .from(schema.orgMembers)
    .where(eq(schema.orgMembers.userId, userId));
  return rows.map(r => r.organizationId);
}

export async function requireOrgAccess(userId: string, organizationId: string): Promise<boolean> {
  const row = await db
    .select({ userId: schema.orgMembers.userId })
    .from(schema.orgMembers)
    .where(and(
      eq(schema.orgMembers.userId, userId),
      eq(schema.orgMembers.organizationId, organizationId),
    ))
    .limit(1);
  return row.length > 0;
}
