#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { buildServer } from "../server/buildServer.js";

async function main(): Promise<void> {
  const { server } = await buildServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // stderr is safe; stdout is reserved for MCP framing on stdio.
  process.stderr.write("[thethinkers] stdio MCP server ready\n");
}

main().catch((err) => {
  process.stderr.write(`[thethinkers] fatal: ${err?.stack ?? err}\n`);
  process.exit(1);
});
