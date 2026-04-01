import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema.js";
import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const DB_PATH = process.env.DATABASE_URL || "./data/undertaker.db";

// Ensure data directory exists
const dir = dirname(DB_PATH);
if (!existsSync(dir)) {
  mkdirSync(dir, { recursive: true });
}

const client = createClient({
  url: `file:${DB_PATH}`,
});

export const db = drizzle(client, { schema });

// Auto-create tables on first run
async function initializeDatabase() {
  const statements = [
    `CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT,
      max_cost_cents_monthly REAL,
      max_total_tokens_monthly INTEGER,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT,
      system_prompt TEXT,
      model TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
      provider TEXT NOT NULL DEFAULT 'gemini',
      temperature REAL NOT NULL DEFAULT 0.7,
      max_tokens INTEGER NOT NULL DEFAULT 8192,
      top_p REAL,
      top_k INTEGER,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS tools (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT,
      type TEXT NOT NULL,
      config TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS agent_tools (
      agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
      tool_id TEXT NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
      PRIMARY KEY (agent_id, tool_id)
    )`,
    `CREATE TABLE IF NOT EXISTS runs (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
      pipeline_run_id TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      input TEXT NOT NULL,
      output TEXT,
      error TEXT,
      token_usage TEXT,
      cost_cents REAL,
      started_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS run_steps (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      step_index INTEGER NOT NULL,
      type TEXT NOT NULL,
      input TEXT,
      output TEXT,
      token_usage TEXT,
      duration_ms INTEGER,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS pipelines (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT,
      graph TEXT NOT NULL DEFAULT '{}',
      schedule TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS pipeline_runs (
      id TEXT PRIMARY KEY,
      pipeline_id TEXT NOT NULL REFERENCES pipelines(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      input TEXT,
      output TEXT,
      started_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS evals (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT,
      test_cases TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS eval_runs (
      id TEXT PRIMARY KEY,
      eval_id TEXT NOT NULL REFERENCES evals(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      results TEXT,
      score REAL,
      started_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS org_members (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member',
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, organization_id)
    )`,
    `CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
  ];

  for (const sql of statements) {
    await client.execute(sql);
  }

  // Add new columns (wrapped in try-catch since ALTER TABLE fails if column already exists)
  const alterStatements = [
    `ALTER TABLE workspaces ADD COLUMN organization_id TEXT REFERENCES organizations(id) ON DELETE CASCADE`,
    `ALTER TABLE agents ADD COLUMN max_cost_cents REAL`,
    `ALTER TABLE agents ADD COLUMN max_total_tokens INTEGER`,
  ];

  for (const sql of alterStatements) {
    try {
      await client.execute(sql);
    } catch {
      // Column already exists — safe to ignore
    }
  }

  // Create default "Personal" organization if none exists, and backfill workspaces
  const orgs = await client.execute("SELECT id FROM organizations LIMIT 1");
  if (orgs.rows.length === 0) {
    const { nanoid } = await import("nanoid");
    const defaultOrgId = nanoid();
    const now = new Date().toISOString();
    await client.execute({
      sql: `INSERT INTO organizations (id, name, slug, description, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [defaultOrgId, "Personal", "personal", "Default organization", "active", now, now],
    });
    await client.execute({
      sql: `UPDATE workspaces SET organization_id = ? WHERE organization_id IS NULL`,
      args: [defaultOrgId],
    });
  }

  // Create default admin user if no users exist
  const usersExist = await client.execute("SELECT id FROM users LIMIT 1");
  if (usersExist.rows.length === 0) {
    const { nanoid } = await import("nanoid");
    const bcrypt = await import("bcryptjs");
    const defaultUserId = nanoid();
    const now = new Date().toISOString();
    const passwordHash = bcrypt.hashSync("admin123", 10);

    await client.execute({
      sql: `INSERT INTO users (id, name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
      args: [defaultUserId, "Admin", "admin@undertaker.dev", passwordHash, now, now],
    });

    // Link admin user to all existing organizations
    const allOrgs = await client.execute("SELECT id FROM organizations");
    for (const org of allOrgs.rows) {
      await client.execute({
        sql: `INSERT INTO org_members (user_id, organization_id, role, created_at) VALUES (?, ?, ?, ?)`,
        args: [defaultUserId, org.id as string, "admin", now],
      });
    }

    console.log("  Default admin created: admin@undertaker.dev / admin123");
  }
}

// Run initialization
await initializeDatabase();

export { schema };
