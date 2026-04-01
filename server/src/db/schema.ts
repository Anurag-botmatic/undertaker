import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

// ── Organizations ──────────────────────────────────────────────────────────
export const organizations = sqliteTable("organizations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  maxCostCentsMonthly: real("max_cost_cents_monthly"),
  maxTotalTokensMonthly: integer("max_total_tokens_monthly"),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ── Workspaces ──────────────────────────────────────────────────────────────
export const workspaces = sqliteTable("workspaces", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ── Agents ──────────────────────────────────────────────────────────────────
export const agents = sqliteTable("agents", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  systemPrompt: text("system_prompt"),
  model: text("model").notNull().default("gemini-3.1-pro-preview"),
  provider: text("provider").notNull().default("gemini"),
  temperature: real("temperature").notNull().default(0.7),
  maxTokens: integer("max_tokens").notNull().default(8192),
  topP: real("top_p"),
  topK: integer("top_k"),
  maxCostCents: real("max_cost_cents"),
  maxTotalTokens: integer("max_total_tokens"),
  status: text("status").notNull().default("draft"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ── Tools ───────────────────────────────────────────────────────────────────
export const tools = sqliteTable("tools", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  type: text("type").notNull(), // function | mcp | api
  config: text("config").notNull().default("{}"), // JSON string
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ── Agent Tools (many-to-many) ──────────────────────────────────────────────
export const agentTools = sqliteTable("agent_tools", {
  agentId: text("agent_id").notNull().references(() => agents.id, { onDelete: "cascade" }),
  toolId: text("tool_id").notNull().references(() => tools.id, { onDelete: "cascade" }),
});

// ── Runs ────────────────────────────────────────────────────────────────────
export const runs = sqliteTable("runs", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  agentId: text("agent_id").notNull().references(() => agents.id, { onDelete: "cascade" }),
  pipelineRunId: text("pipeline_run_id"),
  status: text("status").notNull().default("pending"),
  input: text("input").notNull(),
  output: text("output"),
  error: text("error"),
  tokenUsage: text("token_usage"), // JSON: { inputTokens, outputTokens, totalTokens }
  costCents: real("cost_cents"),
  startedAt: text("started_at"),
  completedAt: text("completed_at"),
  createdAt: text("created_at").notNull(),
});

// ── Run Steps ───────────────────────────────────────────────────────────────
export const runSteps = sqliteTable("run_steps", {
  id: text("id").primaryKey(),
  runId: text("run_id").notNull().references(() => runs.id, { onDelete: "cascade" }),
  stepIndex: integer("step_index").notNull(),
  type: text("type").notNull(), // llm_call | tool_call | thinking
  input: text("input"),
  output: text("output"),
  tokenUsage: text("token_usage"), // JSON
  durationMs: integer("duration_ms"),
  createdAt: text("created_at").notNull(),
});

// ── Pipelines ───────────────────────────────────────────────────────────────
export const pipelines = sqliteTable("pipelines", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  graph: text("graph").notNull().default("{}"), // JSON: { nodes, edges }
  schedule: text("schedule"), // cron expression
  status: text("status").notNull().default("draft"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ── Pipeline Runs ───────────────────────────────────────────────────────────
export const pipelineRuns = sqliteTable("pipeline_runs", {
  id: text("id").primaryKey(),
  pipelineId: text("pipeline_id").notNull().references(() => pipelines.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("pending"),
  input: text("input"),
  output: text("output"),
  startedAt: text("started_at"),
  completedAt: text("completed_at"),
  createdAt: text("created_at").notNull(),
});

// ── Evals ───────────────────────────────────────────────────────────────────
export const evals = sqliteTable("evals", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  agentId: text("agent_id").notNull().references(() => agents.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  testCases: text("test_cases").notNull().default("[]"), // JSON array
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ── Eval Runs ───────────────────────────────────────────────────────────────
export const evalRuns = sqliteTable("eval_runs", {
  id: text("id").primaryKey(),
  evalId: text("eval_id").notNull().references(() => evals.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("pending"),
  results: text("results"), // JSON array of results
  score: real("score"),
  startedAt: text("started_at"),
  completedAt: text("completed_at"),
  createdAt: text("created_at").notNull(),
});

// ── Users ──────────────────────────────────────────────────────────────────
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ── Org Members (users <-> organizations) ──────────────────────────────────
export const orgMembers = sqliteTable("org_members", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  role: text("role").notNull().default("member"),
  createdAt: text("created_at").notNull(),
});

// ── Settings ────────────────────────────────────────────────────────────────
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});
