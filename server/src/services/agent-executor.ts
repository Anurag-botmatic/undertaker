import { nanoid } from "nanoid";
import { db, schema } from "../db/index.js";
import { eq } from "drizzle-orm";
import { chat, type LLMMessage } from "./gemini.js";
import { broadcast } from "../ws/index.js";
import { calculateCostCents } from "@undertaker/shared";
import { checkAgentCaps, checkOrgCaps } from "./cost-tracker.js";

export async function executeRun(runId: string): Promise<void> {
  // Fetch the run
  const run = await db.query.runs.findFirst({ where: eq(schema.runs.id, runId) });
  if (!run) throw new Error(`Run ${runId} not found`);

  // Fetch the agent
  const agent = await db.query.agents.findFirst({ where: eq(schema.agents.id, run.agentId) });
  if (!agent) throw new Error(`Agent ${agent} not found`);

  // Pre-run cap checks
  const agentCapCheck = await checkAgentCaps(agent);
  if (!agentCapCheck.allowed) {
    const failedAt = new Date().toISOString();
    await db.update(schema.runs).set({ status: "failed", error: agentCapCheck.reason, completedAt: failedAt }).where(eq(schema.runs.id, runId));
    broadcast({ type: "run:failed", payload: { runId, agentId: agent.id, error: agentCapCheck.reason }, timestamp: failedAt });
    return;
  }

  // Check org caps if workspace has an organization
  const workspace = await db.query.workspaces.findFirst({ where: eq(schema.workspaces.id, run.workspaceId) });
  if (workspace?.organizationId) {
    const orgCapCheck = await checkOrgCaps(workspace.organizationId);
    if (!orgCapCheck.allowed) {
      const failedAt = new Date().toISOString();
      await db.update(schema.runs).set({ status: "failed", error: orgCapCheck.reason, completedAt: failedAt }).where(eq(schema.runs.id, runId));
      broadcast({ type: "run:failed", payload: { runId, agentId: agent.id, error: orgCapCheck.reason }, timestamp: failedAt });
      return;
    }
  }

  // Mark as running
  const now = new Date().toISOString();
  await db.update(schema.runs).set({ status: "running", startedAt: now }).where(eq(schema.runs.id, runId));

  broadcast({ type: "run:started", payload: { runId, agentId: agent.id }, timestamp: now });

  try {
    const messages: LLMMessage[] = [{ role: "user", content: run.input }];

    // Create LLM call step
    const stepId = nanoid();
    await db.insert(schema.runSteps).values({
      id: stepId,
      runId,
      stepIndex: 0,
      type: "llm_call",
      input: run.input,
      createdAt: now,
    });

    const response = await chat({
      model: agent.model,
      provider: agent.provider as "gemini",
      systemPrompt: agent.systemPrompt ?? undefined,
      messages,
      temperature: agent.temperature,
      maxTokens: agent.maxTokens,
      topP: agent.topP ?? undefined,
      topK: agent.topK ?? undefined,
    });

    const tokenUsage = JSON.stringify({
      inputTokens: response.inputTokens,
      outputTokens: response.outputTokens,
      totalTokens: response.totalTokens,
    });

    const costCents = calculateCostCents(agent.model, response.inputTokens, response.outputTokens);

    // Update step
    await db.update(schema.runSteps).set({
      output: response.content,
      tokenUsage,
      durationMs: response.durationMs,
    }).where(eq(schema.runSteps.id, stepId));

    // Mark run as completed
    const completedAt = new Date().toISOString();
    await db.update(schema.runs).set({
      status: "completed",
      output: response.content,
      tokenUsage,
      costCents,
      completedAt,
    }).where(eq(schema.runs.id, runId));

    broadcast({
      type: "run:completed",
      payload: { runId, agentId: agent.id, output: response.content },
      timestamp: completedAt,
    });

    broadcast({
      type: "run:step",
      payload: { runId, stepId, type: "llm_call", output: response.content },
      timestamp: completedAt,
    });

  } catch (error) {
    const failedAt = new Date().toISOString();
    const errorMessage = error instanceof Error ? error.message : String(error);

    await db.update(schema.runs).set({
      status: "failed",
      error: errorMessage,
      completedAt: failedAt,
    }).where(eq(schema.runs.id, runId));

    broadcast({
      type: "run:failed",
      payload: { runId, agentId: agent.id, error: errorMessage },
      timestamp: failedAt,
    });
  }
}
