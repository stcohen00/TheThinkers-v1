// Re-syncs axes/text from scripts/seed.mjs into the live store via update_thinker.
import { spawn } from "node:child_process";
import { once } from "node:events";

// Re-import the SEEDS array by reading the seed file as a module-style array.
// Easiest: dynamic import after temporarily loading via file:// URL. Because
// the seed file does work at top level, we just inline the corrected axes
// for the three thinkers we changed.
const PATCHES = {
  "marcus-aurelius": { axes: { external_vs_internal: -0.95, consensus_vs_dominance: -0.4, act_now_vs_wait: -0.3, formal_vs_pragmatic: -0.2 } },
  "musashi":         { axes: { act_now_vs_wait: -0.95, consensus_vs_dominance: -0.7, top_down_vs_bottom_up: 0.5, ship_vs_question: 0.4, formal_vs_pragmatic: -0.5, empirical_vs_revelatory: 0.4 } },
  "dale-cooper":     { axes: { deductive_vs_intuitive: -0.95, empirical_vs_revelatory: -0.7, structure_vs_flow: -0.6, formal_vs_pragmatic: -0.3 } },
};

const child = spawn(process.execPath, ["dist/bin/stdio.js"], {
  env: { ...process.env, LLM_PROVIDER: "stub", STORAGE_DRIVER: "json", JSON_STORE_PATH: "./data/thinkers.json" },
  stdio: ["pipe", "pipe", "inherit"],
});

let buf = "";
const responses = new Map();
let nextId = 1;
child.stdout.on("data", (chunk) => {
  buf += chunk.toString("utf8");
  let idx;
  while ((idx = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    try { const m = JSON.parse(line); if (m.id != null) responses.set(m.id, m); } catch {}
  }
});
function rpc(method, params) {
  const id = nextId++;
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      const r = responses.get(id);
      if (r) { responses.delete(id); resolve(r); return; }
      if (Date.now() - start > 10000) { reject(new Error(`Timeout on ${method}`)); return; }
      setTimeout(tick, 20);
    };
    tick();
  });
}
async function call(name, args) {
  const r = await rpc("tools/call", { name, arguments: args });
  if (r.error) throw new Error(r.error.message);
  return r.result;
}

await new Promise((r) => setTimeout(r, 250));
await rpc("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "retune", version: "0" } });
child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

for (const [id, patch] of Object.entries(PATCHES)) {
  await call("update_thinker", { id, patch });
  console.log(`patched ${id}`);
}

const checks = [
  ["socrates", "feynman"],
  ["aristotle", "lao-tzu"],
  ["sun-tzu", "marcus-aurelius"],
  ["ada-lovelace", "machiavelli"],
  ["linus-torvalds", "alan-watts"],
  ["musashi", "linus-torvalds"],
  ["barack-obama", "patton"],
  ["neil-degrasse-tyson", "carl-jung"],
  ["sherlock-holmes", "dale-cooper"]
];
console.log("\nPolarity-pair verification:");
let pass = 0;
for (const [seed, expected] of checks) {
  const r = await call("pair_thinkers", { topic: "n/a", seedId: seed });
  const pair = JSON.parse(r.content[0].text);
  const got = pair.b.id;
  const ok = got === expected;
  if (ok) pass++;
  console.log(`  ${ok ? "OK " : "MISS"}  ${seed}  ->  ${got}   (expected ${expected}, distance ${pair.distance.toFixed(2)})`);
}
console.log(`\n${pass}/${checks.length} pairs match user's polarity table`);

child.kill();
await once(child, "exit");
