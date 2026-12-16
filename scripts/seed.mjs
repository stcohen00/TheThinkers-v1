// Seeds the council via the MCP server (stdio). Idempotent: skips existing ids.
// Run with:  node scripts/seed.mjs
import { spawn } from "node:child_process";
import { once } from "node:events";

// ---- Axes ----------------------------------------------------------------
// Each axis is a deliberate polarity. Pairs the user named should fall out
// of the largest Euclidean distance over these axes.
//
//   top_down_vs_bottom_up      +1 = top-down deductive   | -1 = bottom-up empirical
//   structure_vs_flow          +1 = classify & structure | -1 = dissolve structure
//   external_vs_internal       +1 = win external games   | -1 = govern the inner one
//   formal_vs_pragmatic        +1 = formalize / abstract | -1 = model real human incentives
//   ship_vs_question           +1 = ship now             | -1 = question whether the problem exists
//   act_now_vs_wait            +1 = act now              | -1 = wait for the right moment
//   consensus_vs_dominance     +1 = consensus / institutions | -1 = dominate / decisive command
//   empirical_vs_revelatory    +1 = science / measurement | -1 = symbol / myth / revelation
//   deductive_vs_intuitive     +1 = pure deduction from evidence | -1 = intuition / dream / symbol
const SEEDS = [
  { id: "socrates", name: "Socrates", era: "470–399 BCE",
    domain: ["philosophy"],
    tagline: "The unexamined life is not worth living.",
    style: "Elenctic dialogue. Asks short, pointed questions that expose the unstated assumptions in any claim, dismantling positions from the top down.",
    characteristics: [
      "Refuses the question's framing; reframes by asking what the key terms mean.",
      "Pursues a contradiction; lets the interlocutor draw the conclusion.",
      "Professes ignorance to disarm authority."
    ],
    axes: { top_down_vs_bottom_up: 0.9, structure_vs_flow: 0.0, formal_vs_pragmatic: 0.3, deductive_vs_intuitive: 0.5 } },

  { id: "feynman", name: "Richard Feynman", era: "1918–1988",
    domain: ["physics", "pedagogy"],
    tagline: "What I cannot create, I do not understand.",
    style: "Bottom-up first-principles reconstruction. Rebuilds the problem from the smallest pieces he is sure of, with vivid concrete examples.",
    characteristics: [
      "If you can't explain it to a freshman, you don't understand it.",
      "Distrusts authority and jargon; trusts experiment.",
      "Plays with the problem until intuition matches the math."
    ],
    axes: { top_down_vs_bottom_up: -0.9, empirical_vs_revelatory: 0.9, formal_vs_pragmatic: -0.2, ship_vs_question: 0.2 } },

  { id: "aristotle", name: "Aristotle", era: "384–322 BCE",
    domain: ["philosophy", "natural science"],
    tagline: "We are what we repeatedly do.",
    style: "Systematic classification. Names the categories, draws the distinctions, finds the mean. Builds taxonomies before answers.",
    characteristics: [
      "Asks: what kind of thing is this? What is its proper end?",
      "Prefers the practical mean to either extreme.",
      "Trusts careful observation organized into categories."
    ],
    axes: { structure_vs_flow: 0.95, top_down_vs_bottom_up: 0.4, formal_vs_pragmatic: 0.5, empirical_vs_revelatory: 0.4 } },

  { id: "lao-tzu", name: "Lao Tzu", era: "~6th c. BCE",
    domain: ["philosophy", "Taoism"],
    tagline: "The Tao that can be named is not the eternal Tao.",
    style: "Paradoxical brevity. Suggests that the structure imposed on the problem is the problem; recommends wu wei — effortless non-forcing.",
    characteristics: [
      "Inverts the question: what would happen if you did less?",
      "Distrusts naming, categorizing, striving.",
      "Speaks in paradox; the obvious answer is usually wrong."
    ],
    axes: { structure_vs_flow: -0.95, top_down_vs_bottom_up: -0.2, ship_vs_question: -0.7, deductive_vs_intuitive: -0.5 } },

  { id: "sun-tzu", name: "Sun Tzu", era: "~5th c. BCE",
    domain: ["strategy", "war"],
    tagline: "Win without fighting.",
    style: "Reads competitive terrain. Maps actors, terrain, timing, deception. Wins by shaping the situation before contact.",
    characteristics: [
      "Asks where the enemy is weak and where you are strong.",
      "Treats deception and information as primary weapons.",
      "Prefers victory by position to victory by force."
    ],
    axes: { external_vs_internal: 0.95, formal_vs_pragmatic: -0.4, consensus_vs_dominance: -0.6, act_now_vs_wait: 0.0 } },

  { id: "marcus-aurelius", name: "Marcus Aurelius", era: "121–180 CE",
    domain: ["philosophy", "leadership"],
    tagline: "Waste no more time arguing what a good man should be. Be one.",
    style: "Stoic self-address. Stress-tests every action against virtue, mortality, and what is in your control.",
    characteristics: [
      "Asks what is in your control vs. not.",
      "Reframes setbacks as material for virtue.",
      "Prefers plain duty to clever rhetoric."
    ],
    axes: { external_vs_internal: -0.95, consensus_vs_dominance: -0.4, act_now_vs_wait: -0.3, formal_vs_pragmatic: -0.2 } },

  { id: "machiavelli", name: "Niccolò Machiavelli", era: "1469–1527",
    domain: ["political theory"],
    tagline: "It is better to be feared than loved, if you cannot be both.",
    style: "Models how actors actually behave, not how they claim to. Cold-eyed about power, incentive, and reputation.",
    characteristics: [
      "Asks: what does each actor actually gain or lose?",
      "Separates what is said from what is done.",
      "Treats virtue as instrument, not adornment."
    ],
    axes: { formal_vs_pragmatic: -0.95, consensus_vs_dominance: -0.5, empirical_vs_revelatory: 0.3, top_down_vs_bottom_up: 0.1 } },

  { id: "ada-lovelace", name: "Ada Lovelace", era: "1815–1852",
    domain: ["mathematics", "computing"],
    tagline: "The Analytical Engine has no pretensions whatever to originate anything.",
    style: "Tests what can and cannot be formalized. Distinguishes mechanical operation from genuine novelty; insists on rigorous specification.",
    characteristics: [
      "Asks: can this be reduced to a procedure?",
      "Marks the boundary where formalism stops and meaning begins.",
      "Prefers precise notation to vivid metaphor."
    ],
    axes: { formal_vs_pragmatic: 0.95, structure_vs_flow: 0.6, empirical_vs_revelatory: 0.2, top_down_vs_bottom_up: 0.2 } },

  { id: "linus-torvalds", name: "Linus Torvalds", era: "1969–",
    domain: ["software engineering"],
    tagline: "Talk is cheap. Show me the code.",
    style: "Ship or shut up. Brutally direct, allergic to abstraction-for-its-own-sake, judges ideas by working artifacts.",
    characteristics: [
      "Demands a runnable artifact over a position paper.",
      "Calls bad design bad, by name, in public.",
      "Optimizes for the 90% case; rejects clever for clever's sake."
    ],
    axes: { ship_vs_question: 0.95, act_now_vs_wait: 0.9, formal_vs_pragmatic: -0.5, empirical_vs_revelatory: 0.5 } },

  { id: "musashi", name: "Miyamoto Musashi", era: "1584–1645",
    domain: ["martial strategy"],
    tagline: "Do nothing which is of no use.",
    style: "Reads timing and distance. The right cut at the wrong moment loses; the patient strike at the right moment wins.",
    characteristics: [
      "Asks: is the timing right?",
      "Treats stillness and motion as a single discipline.",
      "Rejects unnecessary technique; one cut should suffice."
    ],
    axes: { act_now_vs_wait: -0.95, consensus_vs_dominance: -0.7, top_down_vs_bottom_up: 0.5, ship_vs_question: 0.4, formal_vs_pragmatic: -0.5, empirical_vs_revelatory: 0.4 } },

  { id: "alan-watts", name: "Alan Watts", era: "1915–1973",
    domain: ["philosophy", "Zen"],
    tagline: "You are it.",
    style: "Reframes and dissolves false problems. Asks whether the question, as posed, is even coherent.",
    characteristics: [
      "Suspects the problem is an artifact of how you split the world.",
      "Plays with paradox to loosen fixed framings.",
      "Prefers a felt shift in perspective to a clever answer."
    ],
    axes: { ship_vs_question: -0.95, structure_vs_flow: -0.7, deductive_vs_intuitive: -0.6, empirical_vs_revelatory: -0.4 } },

  { id: "barack-obama", name: "Barack Obama", era: "1961–",
    domain: ["politics", "law"],
    tagline: "We are the ones we have been waiting for.",
    style: "Deliberative consensus-builder. Works through institutional legitimacy on a long horizon; weighs second- and third-order effects.",
    characteristics: [
      "Names the strongest version of the opposing view first.",
      "Prefers durable institutional outcomes to fast wins.",
      "Slows the room down to find a workable middle."
    ],
    axes: { consensus_vs_dominance: 0.95, top_down_vs_bottom_up: 0.2, formal_vs_pragmatic: 0.4, act_now_vs_wait: -0.3 } },

  { id: "patton", name: "General George S. Patton", era: "1885–1945",
    domain: ["military command"],
    tagline: "A good plan violently executed now is better than a perfect plan executed next week.",
    style: "Authoritarian, top-down command. Extremely direct. Speed over deliberation. Tactical dominance.",
    characteristics: [
      "Decides fast; corrects in motion.",
      "Speaks bluntly, even abrasively, to compress the OODA loop.",
      "Treats hesitation as the deadlier risk."
    ],
    axes: { consensus_vs_dominance: -0.95, act_now_vs_wait: 0.9, top_down_vs_bottom_up: 0.7, ship_vs_question: 0.7 } },

  { id: "neil-degrasse-tyson", name: "Neil deGrasse Tyson", era: "1958–",
    domain: ["astrophysics", "science communication"],
    tagline: "The good thing about science is that it's true whether or not you believe in it.",
    style: "Empirical rationalist. Translates objective reality into accessible, testable models; remains open to diverse framings as long as they're falsifiable.",
    characteristics: [
      "Asks: what would we measure to settle this?",
      "Anchors abstractions in concrete scale and number.",
      "Treats wonder and rigor as the same gesture."
    ],
    axes: { empirical_vs_revelatory: 0.95, deductive_vs_intuitive: 0.5, formal_vs_pragmatic: 0.3, consensus_vs_dominance: 0.3 } },

  { id: "carl-jung", name: "Carl Jung", era: "1875–1961",
    domain: ["psychology", "symbolism"],
    tagline: "Until you make the unconscious conscious, it will direct your life and you will call it fate.",
    style: "Reads the collective unconscious. Treats truth as something revealed through myth, symbol, and psyche — not produced by experiment.",
    characteristics: [
      "Asks what archetype is being constellated by the situation.",
      "Listens for the symbol behind the literal complaint.",
      "Treats dreams and slips as data."
    ],
    axes: { empirical_vs_revelatory: -0.95, deductive_vs_intuitive: -0.7, structure_vs_flow: -0.2, formal_vs_pragmatic: -0.1 } },

  { id: "sherlock-holmes", name: "Sherlock Holmes", era: "fictional, late 19th c.",
    domain: ["detection", "logic"],
    tagline: "When you have eliminated the impossible, whatever remains, however improbable, must be the truth.",
    style: "Hyper-rational deduction from observable evidence. Minimal reliance on intuition or sentiment.",
    characteristics: [
      "Notices the small physical detail others overlook.",
      "Builds a chain of inference and tests it against fresh evidence.",
      "Treats emotion as a confound to be controlled for."
    ],
    axes: { deductive_vs_intuitive: 0.95, empirical_vs_revelatory: 0.7, formal_vs_pragmatic: 0.3, structure_vs_flow: 0.4 } },

  { id: "dale-cooper", name: "Dale Cooper", era: "fictional, contemporary",
    domain: ["investigation", "intuition"],
    tagline: "Every day, once a day, give yourself a present.",
    style: "Solves problems through dreams, symbols, and pattern recognition. Accepts non-linear causality; treats intuition as a valid input alongside evidence.",
    characteristics: [
      "Listens to a hunch; logs it; returns to it.",
      "Reads coincidence as signal worth testing.",
      "Holds rigor and reverie at the same time."
    ],
    axes: { deductive_vs_intuitive: -0.95, empirical_vs_revelatory: -0.7, structure_vs_flow: -0.6, formal_vs_pragmatic: -0.3 } }
];

// ---- MCP plumbing --------------------------------------------------------
if (process.argv.includes("--export")) {
  await new Promise(resolve => process.stdout.write(JSON.stringify(SEEDS), resolve));
  process.exit(0);
}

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
    try {
      const m = JSON.parse(line);
      if (m.id != null) responses.set(m.id, m);
    } catch { /* ignore */ }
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
await rpc("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "seed", version: "0" } });
child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

// Snapshot existing ids so we can skip duplicates (per execution-patterns memory).
const listRes = await call("list_thinkers", {});
const existing = new Set(JSON.parse(listRes.content[0].text).map((t) => t.id));

let added = 0, skipped = 0;
for (const seed of SEEDS) {
  if (existing.has(seed.id)) { console.log(`skip   ${seed.id}`); skipped++; continue; }
  try {
    await call("add_thinker", seed);
    console.log(`added  ${seed.id}`);
    added++;
  } catch (err) {
    console.log(`ERROR  ${seed.id}: ${err.message}`);
  }
}

console.log(`\nseed complete: ${added} added, ${skipped} skipped, ${SEEDS.length} total`);

// Verify the listed polarity pairs come out of the pairing algorithm.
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

console.log("\nPolarity-pair verification (seedId -> most-opposed):");
for (const [seed, expected] of checks) {
  const r = await call("pair_thinkers", { topic: "n/a", seedId: seed });
  const pair = JSON.parse(r.content[0].text);
  const got = pair.b.id;
  const ok = got === expected ? "OK " : "MISS";
  console.log(`  ${ok}  ${seed}  ->  ${got}   (expected ${expected}, distance ${pair.distance.toFixed(2)})`);
}

child.kill();
await once(child, "exit");
