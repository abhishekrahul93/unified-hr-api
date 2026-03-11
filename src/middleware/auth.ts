import { Request, Response, NextFunction } from "express";

/**
 * Simple API key authentication middleware.
 * In production, this would validate against a database and
 * scope permissions to specific connections/providers.
 */
const VALID_API_KEY = process.env.API_KEY ?? "test_api_key_123";

export function authenticateApiKey(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      status: "error",
      data: { message: "Missing or invalid Authorization header. Use: Bearer <api_key>" },
    });
    return;
  }

  const apiKey = authHeader.slice(7);

  if (apiKey !== VALID_API_KEY) {
    res.status(403).json({
      status: "error",
      data: { message: "Invalid API key" },
    });
    return;
  }

  next();
}
