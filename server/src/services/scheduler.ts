import cron from "node-cron";
import { runContentPipeline } from "./content-pipeline.js";

let scheduledTask: cron.ScheduledTask | null = null;
let marketingAgentId: string | null = null;

/**
 * Start the daily marketing content scheduler.
 * Runs every day at the specified hour (default: 9:00 AM IST = 3:30 UTC)
 */
export function startScheduler(agentId: string, cronExpression = "30 3 * * *") {
  if (scheduledTask) {
    scheduledTask.stop();
  }

  marketingAgentId = agentId;

  scheduledTask = cron.schedule(cronExpression, async () => {
    console.log(`[Scheduler] Running daily content pipeline for agent ${agentId}`);
    try {
      const result = await runContentPipeline(agentId);
      console.log(`[Scheduler] Content pipeline completed. Theme: ${result.theme}`);
      if (result.linkedInResult?.success) {
        console.log(`[Scheduler] Posted to LinkedIn: ${result.linkedInResult.postUrl}`);
      } else {
        console.log(`[Scheduler] LinkedIn post skipped/failed: ${result.linkedInResult?.error}`);
      }
    } catch (err) {
      console.error("[Scheduler] Content pipeline failed:", err);
    }
  });

  console.log(`[Scheduler] Daily content pipeline scheduled: "${cronExpression}" for agent ${agentId}`);
}

/**
 * Stop the scheduler.
 */
export function stopScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
    marketingAgentId = null;
    console.log("[Scheduler] Stopped.");
  }
}

/**
 * Get scheduler status.
 */
export function getSchedulerStatus() {
  return {
    running: scheduledTask !== null,
    agentId: marketingAgentId,
  };
}
