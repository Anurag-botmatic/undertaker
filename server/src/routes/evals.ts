import { Router } from "express";
import { nanoid } from "nanoid";
import { db, schema } from "../db/index.js";
import { eq, desc, sql } from "drizzle-orm";
import { createEvalSchema } from "@undertaker/shared";
import { chat } from "../services/gemini.js";
import { broadcast } from "../ws/index.js";
import { getUserOrgIds } from "../middleware/org-access.js";

const router = Router();

// List evals (scoped to user's orgs)
router.get("/", async (req, res) => {
  const { agentId, workspaceId } = req.query as Record<string, string>;
  const userOrgIds = await getUserOrgIds(req.user!.id);
  if (userOrgIds.length === 0) return res.json([]);

  if (agentId) {
    const rows = await db.select().from(schema.evals).where(eq(schema.evals.agentId, agentId));
    return res.json(rows);
  }
  if (workspaceId) {
    const rows = await db.select().from(schema.evals).where(eq(schema.evals.workspaceId, workspaceId));
    return res.json(rows);
  }

  const rows = await db
    .select({ evals: schema.evals })
    .from(schema.evals)
    .innerJoin(schema.workspaces, eq(schema.evals.workspaceId, schema.workspaces.id))
    .where(sql`${schema.workspaces.organizationId} IN (${sql.join(userOrgIds.map(id => sql`${id}`), sql`, `)})`);
  res.json(rows.map(r => r.evals));
});

// Get eval by ID
router.get("/:id", async (req, res) => {
  const row = await db.query.evals.findFirst({ where: eq(schema.evals.id, req.params.id) });
  if (!row) return res.status(404).json({ error: "Eval not found" });
  res.json(row);
});

// Create eval
router.post("/", async (req, res) => {
  const parsed = createEvalSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const agent = await db.query.agents.findFirst({ where: eq(schema.agents.id, parsed.data.agentId) });
  if (!agent) return res.status(404).json({ error: "Agent not found" });

  const now = new Date().toISOString();
  const evalDef = {
    id: nanoid(),
    workspaceId: agent.workspaceId,
    agentId: parsed.data.agentId,
    name: parsed.data.name,
    description: parsed.data.description ?? null,
    testCases: JSON.stringify(parsed.data.testCases),
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(schema.evals).values(evalDef);
  res.status(201).json({ ...evalDef, testCases: parsed.data.testCases });
});

// Run eval
router.post("/:id/run", async (req, res) => {
  const evalDef = await db.query.evals.findFirst({ where: eq(schema.evals.id, req.params.id) });
  if (!evalDef) return res.status(404).json({ error: "Eval not found" });

  const agent = await db.query.agents.findFirst({ where: eq(schema.agents.id, evalDef.agentId) });
  if (!agent) return res.status(404).json({ error: "Agent not found" });

  const now = new Date().toISOString();
  const evalRunId = nanoid();

  await db.insert(schema.evalRuns).values({
    id: evalRunId,
    evalId: evalDef.id,
    status: "running",
    startedAt: now,
    createdAt: now,
  });

  res.status(201).json({ id: evalRunId, status: "running" });

  (async () => {
    try {
      const testCases = JSON.parse(evalDef.testCases) as Array<{
        input: string;
        expectedOutput?: string;
        criteria?: string;
      }>;

      const results: Array<{
        input: string;
        output: string;
        expectedOutput?: string;
        passed: boolean;
        score: number;
      }> = [];

      for (let i = 0; i < testCases.length; i++) {
        const tc = testCases[i];

        const response = await chat({
          model: agent.model,
          provider: agent.provider as "gemini",
          systemPrompt: agent.systemPrompt ?? undefined,
          messages: [{ role: "user", content: tc.input }],
          temperature: agent.temperature,
          maxTokens: agent.maxTokens,
        });

        let passed = true;
        let score = 1.0;

        if (tc.expectedOutput) {
          const outputLower = response.content.toLowerCase();
          const expectedLower = tc.expectedOutput.toLowerCase();
          passed = outputLower.includes(expectedLower);
          score = passed ? 1.0 : 0.0;
        }

        results.push({
          input: tc.input,
          output: response.content,
          expectedOutput: tc.expectedOutput,
          passed,
          score,
        });

        broadcast({
          type: "eval:progress",
          payload: { evalRunId, progress: (i + 1) / testCases.length, current: i + 1, total: testCases.length },
          timestamp: new Date().toISOString(),
        });
      }

      const avgScore = results.reduce((sum, r) => sum + r.score, 0) / results.length;

      await db.update(schema.evalRuns).set({
        status: "completed",
        results: JSON.stringify(results),
        score: avgScore,
        completedAt: new Date().toISOString(),
      }).where(eq(schema.evalRuns.id, evalRunId));

      broadcast({
        type: "eval:completed",
        payload: { evalRunId, score: avgScore },
        timestamp: new Date().toISOString(),
      });

    } catch (error) {
      await db.update(schema.evalRuns).set({
        status: "failed",
        results: JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
        completedAt: new Date().toISOString(),
      }).where(eq(schema.evalRuns.id, evalRunId));
    }
  })();
});

// List eval runs
router.get("/:id/runs", async (req, res) => {
  const rows = await db.select().from(schema.evalRuns)
    .where(eq(schema.evalRuns.evalId, req.params.id))
    .orderBy(desc(schema.evalRuns.createdAt));
  res.json(rows);
});

// Delete eval
router.delete("/:id", async (req, res) => {
  await db.delete(schema.evals).where(eq(schema.evals.id, req.params.id));
  res.status(204).send();
});

export default router;
