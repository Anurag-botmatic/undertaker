import { Router } from "express";
import { nanoid } from "nanoid";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db, schema } from "../db/index.js";
import { eq } from "drizzle-orm";
import { registerSchema, loginSchema } from "@undertaker/shared";
import { JWT_SECRET, authMiddleware } from "../middleware/auth.js";

const router = Router();

// Register
router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { name, email, password, orgName } = parsed.data;

  // Check email uniqueness
  const existing = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
  if (existing) return res.status(409).json({ error: "Email already registered" });

  const now = new Date().toISOString();
  const userId = nanoid();
  const passwordHash = bcrypt.hashSync(password, 10);

  await db.insert(schema.users).values({
    id: userId,
    name,
    email,
    passwordHash,
    createdAt: now,
    updatedAt: now,
  });

  // Optionally create an organization
  if (orgName) {
    const orgId = nanoid();
    const slug = orgName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    await db.insert(schema.organizations).values({
      id: orgId,
      name: orgName,
      slug: slug || nanoid(8),
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.orgMembers).values({
      userId,
      organizationId: orgId,
      role: "admin",
      createdAt: now,
    });
  }

  // Fetch user's orgs
  const orgs = await db
    .select({
      id: schema.organizations.id,
      name: schema.organizations.name,
      slug: schema.organizations.slug,
      role: schema.orgMembers.role,
    })
    .from(schema.orgMembers)
    .innerJoin(schema.organizations, eq(schema.orgMembers.organizationId, schema.organizations.id))
    .where(eq(schema.orgMembers.userId, userId));

  const token = jwt.sign({ sub: userId, email, name }, JWT_SECRET, { expiresIn: "7d" });

  res.status(201).json({
    token,
    user: { id: userId, name, email },
    organizations: orgs,
  });
});

// Login
router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { email, password } = parsed.data;

  const user = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const orgs = await db
    .select({
      id: schema.organizations.id,
      name: schema.organizations.name,
      slug: schema.organizations.slug,
      role: schema.orgMembers.role,
    })
    .from(schema.orgMembers)
    .innerJoin(schema.organizations, eq(schema.orgMembers.organizationId, schema.organizations.id))
    .where(eq(schema.orgMembers.userId, user.id));

  const token = jwt.sign({ sub: user.id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: "7d" });

  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email },
    organizations: orgs,
  });
});

// Get current user (protected)
router.get("/me", authMiddleware, async (req, res) => {
  const user = await db.query.users.findFirst({ where: eq(schema.users.id, req.user!.id) });
  if (!user) return res.status(404).json({ error: "User not found" });

  const orgs = await db
    .select({
      id: schema.organizations.id,
      name: schema.organizations.name,
      slug: schema.organizations.slug,
      role: schema.orgMembers.role,
    })
    .from(schema.orgMembers)
    .innerJoin(schema.organizations, eq(schema.orgMembers.organizationId, schema.organizations.id))
    .where(eq(schema.orgMembers.userId, user.id));

  res.json({
    user: { id: user.id, name: user.name, email: user.email },
    organizations: orgs,
  });
});

export default router;
