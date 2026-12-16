import { timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/** Express middleware that enforces bearer-token auth using `API_KEYS`. */
export function bearerAuth() {
  const keys = config.auth.apiKeys;
  const disabled = config.auth.disabled;

  return (req: Request, res: Response, next: NextFunction): void => {
    if (disabled) return next();

    if (keys.length === 0) {
      res.status(503).json({
        jsonrpc: "2.0",
        error: {
          code: -32000,
          message:
            "Server misconfigured: no API_KEYS set and AUTH_DISABLED is not true.",
        },
        id: null,
      });
      return;
    }

    const header = req.header("authorization") ?? "";
    const m = /^Bearer\s+(.+)$/i.exec(header);
    if (!m) {
      res.set("WWW-Authenticate", 'Bearer realm="thethinkers"');
      res.status(401).json({
        jsonrpc: "2.0",
        error: { code: -32001, message: "Missing bearer token." },
        id: null,
      });
      return;
    }
    const presented = m[1]!.trim();
    const ok = keys.some((k) => safeEqual(k, presented));
    if (!ok) {
      res.status(403).json({
        jsonrpc: "2.0",
        error: { code: -32002, message: "Invalid bearer token." },
        id: null,
      });
      return;
    }
    next();
  };
}
