import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let child: ChildProcessWithoutNullStreams;
let dir: string;
let buf = "";
const responses = new Map<number, any>();
let nextId = 1;

function send(obj: any) {
  child.stdin.write(JSON.stringify(obj) + "\n");
}

async function rpc(method: string, params?: any): Promise<any> {
  const id = nextId++;
  send({ jsonrpc: "2.0", id, method, params });
  const start = Date.now();
  while (Date.now() - start < 8000) {
    const r = responses.get(id);
    if (r) {
      responses.delete(id);
      return r;
    }
    await new Promise((r) => setTimeout(r, 15));
  }
  throw new Error(`Timeout on ${method}`);
}

async function call(name: string, args: any) {
  const r = await rpc("tools/call", { name, arguments: args });
  if (r.error) throw new Error(r.error.message);
  return JSON.parse(r.result.content[0].text);
}

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "mcp-stdio-"));
  child = spawn(process.execPath, ["dist/bin/stdio.js"], {
    env: {
      ...process.env,
      LLM_PROVIDER: "stub",
      STORAGE_DRIVER: "json",
      JSON_STORE_PATH: path.join(dir, "thinkers.json"),
    },
    stdio: ["pipe", "pipe", "ignore"],
  });
  child.stdout.on("data", (chunk: Buffer) => {
    buf += chunk.toString("utf8");
    let idx;
    while ((idx = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line) continue;
      try {
        const m = JSON.parse(line);
        if (m.id != null) responses.set(m.id, m);
      } catch {
        /* ignore */
      }
    }
  });
  await new Promise((r) => setTimeout(r, 200));
  await rpc("initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "test", version: "0" },
  });
  send({ jsonrpc: "2.0", method: "notifications/initialized" });
});

afterAll(() => {
  child.kill();
  rmSync(dir, { recursive: true, force: true });
});

describe("MCP stdio integration", () => {
  it("lists tools", async () => {
    const r = await rpc("tools/list");
    const names = r.result.tools.map((t: any) => t.name).sort();
    expect(names).toEqual(
      [
        "add_thinker",
        "convene_council",
        "delete_thinker",
        "get_thinker",
        "list_thinkers",
        "pair_thinkers",
        "update_thinker",
      ].sort(),
    );
  });

  it("round-trips add/list/get/update/delete", async () => {
    const created = await call("add_thinker", {
      name: "Test One",
      style: "s",
      axes: { a: 0.5 },
    });
    expect(created.id).toBe("test-one");

    const list = await call("list_thinkers", {});
    expect(list.find((t: any) => t.id === "test-one")).toBeTruthy();

    const got = await call("get_thinker", { id: "test-one" });
    expect(got.name).toBe("Test One");

    const updated = await call("update_thinker", {
      id: "test-one",
      patch: { tagline: "hi" },
    });
    expect(updated.tagline).toBe("hi");

    const del = await call("delete_thinker", { id: "test-one" });
    expect(del.deleted).toBe(true);
  });

  it("pairs and convenes", async () => {
    await call("add_thinker", { name: "Pos", style: "s", axes: { x: 0.9 } });
    await call("add_thinker", { name: "Neg", style: "s", axes: { x: -0.9 } });
    const pair = await call("pair_thinkers", { topic: "anything" });
    const ids = [pair.a.id, pair.b.id].sort();
    expect(ids).toEqual(["neg", "pos"]);

    const result = await call("convene_council", {
      topic: "anything",
      turnsPerThinker: 1,
      includeSynthesis: false,
    });
    expect(result.turns).toHaveLength(2);
  });
});
