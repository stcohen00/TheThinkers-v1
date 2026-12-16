#!/usr/bin/env node
import express, { type Request, type Response } from "express";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { ThinkerStore } from "../storage/store.js";
import { ThinkerSchema } from "../domain/thinker.js";
import { fileURLToPath } from "node:url";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { buildServer } from "../server/buildServer.js";
import { bearerAuth } from "../server/auth.js";
import { createRestRouter } from "../server/restApi.js";
import { createLlmProvider } from "../llm/factory.js";
import { createStore } from "../storage/factory.js";
import { config } from "../config.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

async function bootSeed(store: ThinkerStore): Promise<void> {
  if (config.storage.driver !== "cosmos") return;
  if (process.env.SEED_ON_START !== "true") return;

  const seedPath = join(__dirname, "..", "..", "data", "thinkers.json");
  const seeds = ThinkerSchema.array().min(2).parse(JSON.parse(await readFile(seedPath, "utf-8")));
  const existing = new Set((await store.list()).map(t => t.id));
  for (const thinker of seeds) {
    if (existing.has(thinker.id)) continue;
    try {
      await store.create(thinker);
    } catch (err) {
      // A concurrent replica may have inserted this same seed.
      if (!(await store.get(thinker.id))) throw err;
    }
  }
}

async function main(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // Shared store and LLM instances for both REST and MCP
  const store = await createStore();
  const llm = createLlmProvider();

  await bootSeed(store);

  // CORS for the web frontend
  app.use((_req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type, Authorization, Mcp-Session-Id");
    if (_req.method === "OPTIONS") { res.sendStatus(204); return; }
    next();
  });

  app.get("/healthz", (_req, res) => {
    res.json({ ok: true, service: "thethinkers", version: "0.1.0" });
  });

  // REST API for the web UI — auth + shared store/LLM
  app.use("/api", bearerAuth());
  const restRouter = createRestRouter(store, llm);
  app.use("/api", restRouter);

  // All /mcp traffic requires a bearer token (unless AUTH_DISABLED=true).
  app.use("/mcp", bearerAuth());

  // Per-session transports keyed by Mcp-Session-Id.
  const transports = new Map<string, StreamableHTTPServerTransport>();

  app.post("/mcp", async (req: Request, res: Response) => {
    const sessionId = req.header("mcp-session-id");
    let transport = sessionId ? transports.get(sessionId) : undefined;

    if (!transport) {
      if (!isInitializeRequest(req.body)) {
        res.status(400).json({
          jsonrpc: "2.0",
          error: {
            code: -32000,
            message: "No session: send an initialize request first.",
          },
          id: null,
        });
        return;
      }
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (id) => {
          transports.set(id, transport!);
        },
      });
      transport.onclose = () => {
        if (transport!.sessionId) transports.delete(transport!.sessionId);
      };
      const { server } = await buildServer(store, llm);
      await server.connect(transport);
    }

    await transport.handleRequest(req, res, req.body);
  });

  // GET (SSE stream) and DELETE (terminate session) reuse the same transport.
  const reuseSession = async (req: Request, res: Response) => {
    const sessionId = req.header("mcp-session-id");
    const transport = sessionId ? transports.get(sessionId) : undefined;
    if (!transport) {
      res.status(400).send("Unknown or missing Mcp-Session-Id");
      return;
    }
    await transport.handleRequest(req, res);
  };
  app.get("/mcp", reuseSession);
  app.delete("/mcp", reuseSession);

  // ---- Serve web UI ----
  const webDist = process.env.WEB_DIST || join(__dirname, "..", "..", "web-dist");
  app.use(express.static(webDist));

  // SPA fallback: route unmatched GETs to index.html (except /api, /mcp, /healthz)
  app.get(/^\/(?!api|mcp|healthz).*/, (_req, res) => {
    res.sendFile(join(webDist, "index.html"));
  });

  app.listen(config.port, () => {
    process.stdout.write(
      `[thethinkers] HTTP MCP server listening on :${config.port}\n`,
    );
  });
}

main().catch((err) => {
  process.stderr.write(`[thethinkers] fatal: ${err?.stack ?? err}\n`);
  process.exit(1);
});
