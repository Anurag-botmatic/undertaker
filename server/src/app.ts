import express from "express";
import cors from "cors";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";

import authRouter from "./routes/auth.js";
import workspacesRouter from "./routes/workspaces.js";
import agentsRouter from "./routes/agents.js";
import runsRouter from "./routes/runs.js";
import toolsRouter from "./routes/tools.js";
import pipelinesRouter from "./routes/pipelines.js";
import evalsRouter from "./routes/evals.js";
import settingsRouter from "./routes/settings.js";
import marketingRouter from "./routes/marketing.js";
import organizationsRouter from "./routes/organizations.js";
import adminRouter from "./routes/admin.js";
import { authMiddleware } from "./middleware/auth.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "10mb" }));

  // ── Public routes (no auth required) ───────────────────────────────────
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", version: "0.1.0", timestamp: new Date().toISOString() });
  });
  app.use("/api/auth", authRouter);

  // ── Auth middleware (all routes below require a valid JWT) ──────────────
  app.use("/api", authMiddleware);

  // ── Protected API routes ───────────────────────────────────────────────
  app.use("/api/workspaces", workspacesRouter);
  app.use("/api/agents", agentsRouter);
  app.use("/api/runs", runsRouter);
  app.use("/api/tools", toolsRouter);
  app.use("/api/pipelines", pipelinesRouter);
  app.use("/api/evals", evalsRouter);
  app.use("/api/settings", settingsRouter);
  app.use("/api/marketing", marketingRouter);
  app.use("/api/organizations", organizationsRouter);
  app.use("/api/admin", adminRouter);

  // ── Serve UI in production ──────────────────────────────────────────────
  const uiDist = resolve(__dirname, "../../ui/dist");
  if (existsSync(uiDist)) {
    app.use(express.static(uiDist));
    app.get("*", (_req, res) => {
      res.sendFile(resolve(uiDist, "index.html"));
    });
  }

  return app;
}
