import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Council } from "../src/council/council.js";
import { JsonFileStore } from "../src/storage/jsonFileStore.js";
import { StubLlmProvider } from "../src/llm/stubProvider.js";
import type { ChatMessage } from "../src/llm/provider.js";
import { createRestRouter } from "../src/server/restApi.js";
import express from "express";
import request from "supertest";

let dir: string;
let council: Council;
let store: JsonFileStore;

beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "council-"));
  store = new JsonFileStore(path.join(dir, "thinkers.json"));
  await store.init();
  council = new Council(store, new StubLlmProvider());
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

async function seed(): Promise<void> {
  await store.create({ id: "a", name: "A", style: "s", axes: { x: 1, y: 0 } });
  await store.create({ id: "b", name: "B", style: "s", axes: { x: -1, y: 0 } });
  await store.create({ id: "c", name: "C", style: "s", axes: { x: 0.1, y: 1 } });
}

describe("Council.pairOpposing", () => {
  it("requires at least two", async () => {
    await store.create({ id: "only", name: "Only", style: "s", axes: { x: 1 } });
    await expect(council.pairOpposing({})).rejects.toThrow(/at least 2/);
  });

  it("returns the most distant pair globally", async () => {
    await seed();
    const r = await council.pairOpposing({});
    const ids = [r.a.id, r.b.id].sort();
    expect(ids).toEqual(["a", "b"]);
    expect(r.distance).toBeGreaterThan(0.5);
  });

  it("respects seedId", async () => {
    await seed();
    const r = await council.pairOpposing({ seedId: "c" });
    expect(r.a.id).toBe("c");
    expect(["a", "b"]).toContain(r.b.id);
  });

  it("uses topic expertise while keeping a fixed speaker", async () => {
    await seed();
    await store.create({ id: "d", name: "D", style: "s", domain: ["physics"], axes: { x: -0.8 } });
    const result = await council.pairOpposing({ seedId: "a", topic: "Why study physics?" });
    expect(result.b.id).toBe("d");
  });

  it("respects candidateIds", async () => {
    await seed();
    const r = await council.pairOpposing({ candidateIds: ["a", "c"] });
    const ids = [r.a.id, r.b.id].sort();
    expect(ids).toEqual(["a", "c"]);
  });
});

describe("Council.convene", () => {
  it("gives independent openings, then shares rebuttals with the next speaker and moderator", async () => {
    await seed();
    const calls: ChatMessage[][] = [];
    const debate = new Council(store, { id: "test", async chat(messages) {
      calls.push(messages);
      return `argument ${calls.length}`;
    } });
    const result = await debate.convene({ topic: "Test", pair: await council.pairOpposing({}) });
    expect(JSON.stringify(calls[1])).not.toContain("argument 1");
    expect(JSON.stringify(calls[2])).toContain("argument 2");
    expect(JSON.stringify(calls[3])).toContain("argument 3");
    expect(JSON.stringify(calls[4])).toContain("argument 4");
    expect(result.synthesis).toBe("argument 5");
  });

  it("pauses for the user, incorporates their answer, and supports a direct response", async () => {
    await seed();
    const calls: string[] = [];
    const app = express().use(express.json()).use(createRestRouter(store, {
      id: "test", async chat(messages) {
        calls.push(messages.map(m => m.content).join("\n"));
        return calls.length === 1 ? "I suggest a trial.\nASK_USER: What is your budget?" : `reply ${calls.length}`;
      },
    }));
    const topic = "Should I start a business?";
    const first = await request(app).post("/convene").send({ topic, inviteQuestions: true }).expect(200);
    expect(first.body.turns).toHaveLength(2);
    expect(first.body.turns[0].question).toBe("What is your budget?");
    expect(first.body.synthesis).toBeUndefined();
    const second = await request(app).post("/continue").send({
      topic, priorTurns: first.body.turns, candidateIds: ["b", "a"], userFollowUp: "Only $500", includeSynthesis: true,
    }).expect(200);
    expect(second.body.turns[0].thinkerId).toBe("b");
    expect(calls[2]).toContain("What is your budget?");
    expect(calls[3]).toContain("reply 3");
    expect(calls[4]).toContain("You: Only $500");
    expect(second.body.synthesis).toBe("reply 5");
    const direct = await request(app).post("/continue").send({
      topic, priorTurns: second.body.turns, targetThinkerId: "a", includeSynthesis: true,
    }).expect(200);
    expect(direct.body.turns).toHaveLength(1);
    expect(direct.body.turns[0].thinkerId).toBe("a");
    expect(direct.body.synthesis).toBeUndefined();
  });

  it("alternates turns and produces synthesis", async () => {
    await seed();
    const pair = await council.pairOpposing({});
    const result = await council.convene({
      topic: "test topic",
      pair,
      turnsPerThinker: 2,
      includeSynthesis: true,
    });
    expect(result.turns).toHaveLength(4);
    expect(result.turns[0]!.thinkerId).toBe(pair.a.id);
    expect(result.turns[1]!.thinkerId).toBe(pair.b.id);
    expect(result.turns[2]!.thinkerId).toBe(pair.a.id);
    expect(result.turns[3]!.thinkerId).toBe(pair.b.id);
    expect(result.synthesis).toBeTruthy();
  });

  it("can skip synthesis", async () => {
    await seed();
    const pair = await council.pairOpposing({});
    const result = await council.convene({
      topic: "t",
      pair,
      turnsPerThinker: 1,
      includeSynthesis: false,
    });
    expect(result.synthesis).toBeUndefined();
  });
});
