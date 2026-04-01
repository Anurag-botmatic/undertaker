import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "undertaker-dev-secret-change-in-production";

if (!process.env.JWT_SECRET) {
  console.warn("  WARNING: JWT_SECRET not set, using insecure default. Set JWT_SECRET env var in production.");
}

export { JWT_SECRET };

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; email: string; name: string };
    }
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const token = authHeader.slice(7);

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { sub: string; email: string; name: string };
    req.user = { id: decoded.sub, email: decoded.email, name: decoded.name };
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}
