import { spawn } from "node:child_process";
import { once } from "node:events";

const child = spawn(process.execPath, ["dist/bin/stdio.js"], {
  env: { ...process.env, LLM_PROVIDER: "stub", STORAGE_DRIVER: "json", JSON_STORE_PATH: "./data/smoke.json" },
  stdio: ["pipe", "pipe", "inherit"],
});

let buf = "";
const responses = [];
child.stdout.on("data", (chunk) => {
  buf += chunk.toString("utf8");
  let idx;
  while ((idx = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (line) {
      try { responses.push(JSON.parse(line)); } catch { /* ignore */ }
    }
  }
});

function send(obj) {
  child.stdin.write(JSON.stringify(obj) + "\n");
}

async function waitFor(id, timeoutMs = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const r = responses.find((r) => r.id === id);
    if (r) return r;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`Timeout waiting for id=${id}`);
}

await new Promise((r) => setTimeout(r, 300));

send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "smoke", version: "0" } } });
console.log("init:", JSON.stringify((await waitFor(1)).result?.serverInfo));

send({ jsonrpc: "2.0", method: "notifications/initialized" });

send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
const tools = (await waitFor(2)).result?.tools?.map((t) => t.name);
console.log("tools:", tools);

send({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "list_thinkers", arguments: {} } });
console.log("list (empty):", (await waitFor(3)).result?.content?.[0]?.text);

send({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "add_thinker", arguments: { name: "Test Sage", style: "terse, koan-like", characteristics: ["asks one question"], axes: { x: 0.9 } } } });
console.log("add:", (await waitFor(4)).result?.content?.[0]?.text?.slice(0, 120));

send({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "add_thinker", arguments: { name: "Test Skeptic", style: "rigorous, demands evidence", characteristics: ["challenges premises"], axes: { x: -0.9 } } } });
await waitFor(5);

send({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "pair_thinkers", arguments: { topic: "Should we ship on Friday?" } } });
console.log("pair:", (await waitFor(6)).result?.content?.[0]?.text);

send({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "convene_council", arguments: { topic: "Should we ship on Friday?", turnsPerThinker: 1, includeSynthesis: true } } });
const conv = (await waitFor(7, 15000)).result?.content?.[0]?.text;
console.log("convene (head):", conv?.slice(0, 600));

child.kill();
await once(child, "exit");
console.log("OK");
