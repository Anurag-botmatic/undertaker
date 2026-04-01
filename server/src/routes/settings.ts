import { Router } from "express";
import { db, schema } from "../db/index.js";
import { eq } from "drizzle-orm";

const router = Router();

// Get all settings
router.get("/", async (_req, res) => {
  const rows = await db.select().from(schema.settings);
  const settingsMap: Record<string, string> = {};
  for (const row of rows) {
    settingsMap[row.key] = row.value;
  }
  res.json(settingsMap);
});

// Get setting by key
router.get("/:key", async (req, res) => {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, req.params.key) });
  if (!row) return res.status(404).json({ error: "Setting not found" });
  res.json(row);
});

// Upsert setting
router.put("/:key", async (req, res) => {
  const { value } = req.body;
  if (value === undefined) return res.status(400).json({ error: "value is required" });

  const now = new Date().toISOString();
  const existing = await db.query.settings.findFirst({ where: eq(schema.settings.key, req.params.key) });

  if (existing) {
    await db.update(schema.settings).set({ value: String(value), updatedAt: now }).where(eq(schema.settings.key, req.params.key));
  } else {
    await db.insert(schema.settings).values({ key: req.params.key, value: String(value), updatedAt: now });
  }

  res.json({ key: req.params.key, value: String(value), updatedAt: now });
});

export default router;
