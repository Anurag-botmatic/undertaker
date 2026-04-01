import { Router } from "express";
import { runContentPipeline } from "../services/content-pipeline.js";
import { startScheduler, stopScheduler, getSchedulerStatus } from "../services/scheduler.js";

const router = Router();

// Trigger content pipeline manually
router.post("/generate", async (req, res) => {
  const { agentId } = req.body;
  if (!agentId) return res.status(400).json({ error: "agentId is required" });

  try {
    const result = await runContentPipeline(agentId);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : String(error) });
  }
});

// Start daily scheduler
router.post("/schedule/start", async (req, res) => {
  const { agentId, cron: cronExpr } = req.body;
  if (!agentId) return res.status(400).json({ error: "agentId is required" });

  startScheduler(agentId, cronExpr || "30 3 * * *"); // Default: 9:00 AM IST
  res.json({ status: "started", cron: cronExpr || "30 3 * * *", agentId });
});

// Stop scheduler
router.post("/schedule/stop", async (_req, res) => {
  stopScheduler();
  res.json({ status: "stopped" });
});

// Get scheduler status
router.get("/schedule/status", async (_req, res) => {
  res.json(getSchedulerStatus());
});

// Serve generated images
router.get("/images/:filename", (req, res) => {
  const filePath = `./data/images/${req.params.filename}`;
  res.sendFile(filePath, { root: "." });
});

export default router;
