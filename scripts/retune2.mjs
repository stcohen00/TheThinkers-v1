// Round-2 axis fixes after first retune over-pulled Cooper.
import { spawn } from "node:child_process";
import { once } from "node:events";

const PATCHES = {
  // Drop structure_vs_flow from Holmes so the Holmes-vs-Jung distance (which
  // averaged 4 opposed axes) shrinks below Holmes-vs-Cooper.
  "sherlock-holmes": { axes: { deductive_vs_intuitive: 0.95, empirical_vs_revelatory: 0.7, formal_vs_pragmatic: 0.3 } },
  // Cooper: only the two axes that define his polarity with Holmes. Keeps
  // him from out-opposing Aristotle, Socrates, Ada, Tyson on broader axes.
  "dale-cooper":     { axes: { deductive_vs_intuitive: -0.95, empirical_vs_revelatory: -0.4 } },
};

const child = spawn(process.execPath, ["dist/bin/stdio.js"], {
  env: { ...process.env, LLM_PROVIDER: "stub", STORAGE_DRIVER: "json", JSON_STORE_PATH: "./data/thinkers.json" },
  stdio: ["pipe", "pipe", "inherit"],
});
let buf = ""; const responses = new Map(); let nextId = 1;
child.stdout.on("data", (chunk) => {
  buf += chunk.toString("utf8");
  let idx;
  while ((idx = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, idx).trim(); buf = buf.slice(idx + 1);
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
await rpc("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "retune2", version: "0" } });
child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

for (const [id, patch] of Object.entries(PATCHES)) {
  await call("update_thinker", { id, patch });
  console.log(`patched ${id}`);
}

const checks = [
  ["socrates", "feynman"], ["aristotle", "lao-tzu"], ["sun-tzu", "marcus-aurelius"],
  ["ada-lovelace", "machiavelli"], ["linus-torvalds", "alan-watts"], ["musashi", "linus-torvalds"],
  ["barack-obama", "patton"], ["neil-degrasse-tyson", "carl-jung"], ["sherlock-holmes", "dale-cooper"]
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
