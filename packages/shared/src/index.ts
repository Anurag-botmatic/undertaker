import { z } from "zod";

// ── Provider types ──────────────────────────────────────────────────────────
export const LLM_PROVIDERS = ["gemini", "openai", "anthropic", "ollama"] as const;
export type LLMProvider = (typeof LLM_PROVIDERS)[number];

// ── Agent status ────────────────────────────────────────────────────────────
export const AGENT_STATUSES = ["draft", "active", "paused", "archived"] as const;
export type AgentStatus = (typeof AGENT_STATUSES)[number];

// ── Run status ──────────────────────────────────────────────────────────────
export const RUN_STATUSES = ["pending", "running", "completed", "failed", "cancelled"] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

// ── Pipeline status ─────────────────────────────────────────────────────────
export const PIPELINE_STATUSES = ["draft", "active", "archived"] as const;
export type PipelineStatus = (typeof PIPELINE_STATUSES)[number];

// ── Tool types ──────────────────────────────────────────────────────────────
export const TOOL_TYPES = ["function", "mcp", "api"] as const;
export type ToolType = (typeof TOOL_TYPES)[number];

// ── Step types ──────────────────────────────────────────────────────────────
export const STEP_TYPES = ["llm_call", "tool_call", "thinking"] as const;
export type StepType = (typeof STEP_TYPES)[number];

// ── Organization status ─────────────────────────────────────────────────────
export const ORGANIZATION_STATUSES = ["active", "suspended"] as const;
export type OrganizationStatus = (typeof ORGANIZATION_STATUSES)[number];

// ── Org member roles ────────────────────────────────────────────────────────
export const ORG_MEMBER_ROLES = ["admin", "member"] as const;
export type OrgMemberRole = (typeof ORG_MEMBER_ROLES)[number];

// ── Eval status ─────────────────────────────────────────────────────────────
export const EVAL_STATUSES = ["pending", "running", "completed", "failed"] as const;
export type EvalStatus = (typeof EVAL_STATUSES)[number];

// ── Zod schemas for API validation ──────────────────────────────────────────

export const createOrganizationSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  description: z.string().max(500).optional(),
  maxCostCentsMonthly: z.number().min(0).optional(),
  maxTotalTokensMonthly: z.number().min(1).optional(),
});

export const createWorkspaceSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  organizationId: z.string().optional(),
});

export const createAgentSchema = z.object({
  workspaceId: z.string(),
  name: z.string().min(1).max(100),
  description: z.string().max(1000).optional(),
  systemPrompt: z.string().max(50000).optional(),
  model: z.string().default("gemini-3.1-pro-preview"),
  provider: z.enum(LLM_PROVIDERS).default("gemini"),
  temperature: z.number().min(0).max(2).default(0.7),
  maxTokens: z.number().min(1).max(1000000).default(8192),
  topP: z.number().min(0).max(1).optional(),
  topK: z.number().min(1).optional(),
  maxCostCents: z.number().min(0).optional(),
  maxTotalTokens: z.number().min(1).optional(),
});

export const createToolSchema = z.object({
  workspaceId: z.string(),
  name: z.string().min(1).max(100),
  description: z.string().max(1000).optional(),
  type: z.enum(TOOL_TYPES),
  config: z.record(z.unknown()).default({}),
});

export const createRunSchema = z.object({
  agentId: z.string(),
  input: z.string().min(1),
});

export const createPipelineSchema = z.object({
  workspaceId: z.string(),
  name: z.string().min(1).max(100),
  description: z.string().max(1000).optional(),
  graph: z.object({
    nodes: z.array(z.object({
      id: z.string(),
      agentId: z.string(),
      label: z.string().optional(),
    })),
    edges: z.array(z.object({
      from: z.string(),
      to: z.string(),
      condition: z.string().optional(),
    })),
  }),
  schedule: z.string().optional(),
});

export const createEvalSchema = z.object({
  agentId: z.string(),
  name: z.string().min(1).max(100),
  description: z.string().max(1000).optional(),
  testCases: z.array(z.object({
    input: z.string(),
    expectedOutput: z.string().optional(),
    criteria: z.string().optional(),
  })),
});

// ── Auth schemas ───────────────────────────────────────────────────────────
export const registerSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  orgName: z.string().min(1).max(100).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  organizations: Array<{ id: string; name: string; slug: string; role: OrgMemberRole }>;
}

// ── WebSocket event types ───────────────────────────────────────────────────
export type WSEventType =
  | "run:started"
  | "run:step"
  | "run:completed"
  | "run:failed"
  | "pipeline:started"
  | "pipeline:completed"
  | "eval:progress"
  | "eval:completed";

export interface WSEvent {
  type: WSEventType;
  payload: Record<string, unknown>;
  timestamp: string;
}

// ── Gemini models ───────────────────────────────────────────────────────────
export const GEMINI_MODELS = [
  "gemini-3.1-pro-preview",
  "gemini-2.5-pro",
  "gemini-2.5-flash",
  "gemini-2.5-flash-image",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
] as const;

export const DEFAULT_MODEL = "gemini-3.1-pro-preview";
export const DEFAULT_PROVIDER: LLMProvider = "gemini";

// ── Model pricing (cents per million tokens) ───────────────────────────────
export const MODEL_PRICING: Record<string, { inputPerMillion: number; outputPerMillion: number }> = {
  "gemini-3.1-pro-preview": { inputPerMillion: 125, outputPerMillion: 1000 },
  "gemini-2.5-pro":         { inputPerMillion: 125, outputPerMillion: 1000 },
  "gemini-2.5-flash":       { inputPerMillion: 15,  outputPerMillion: 60 },
  "gemini-2.5-flash-image": { inputPerMillion: 15,  outputPerMillion: 60 },
  "gemini-2.0-flash":       { inputPerMillion: 10,  outputPerMillion: 40 },
  "gemini-2.0-flash-lite":  { inputPerMillion: 7.5, outputPerMillion: 30 },
};

export function calculateCostCents(model: string, inputTokens: number, outputTokens: number): number {
  const pricing = MODEL_PRICING[model];
  if (!pricing) return 0;
  const inputCost = (inputTokens / 1_000_000) * pricing.inputPerMillion;
  const outputCost = (outputTokens / 1_000_000) * pricing.outputPerMillion;
  return Math.round((inputCost + outputCost) * 100) / 100;
}
