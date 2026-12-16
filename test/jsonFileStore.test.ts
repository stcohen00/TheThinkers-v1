import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { JsonFileStore } from "../src/storage/jsonFileStore.js";

let dir: string;
let store: JsonFileStore;

beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "thinkers-"));
  store = new JsonFileStore(path.join(dir, "thinkers.json"));
  await store.init();
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("JsonFileStore", () => {
  it("creates with id derived from name", async () => {
    const t = await store.create({ name: "Jane Doe", style: "x" });
    expect(t.id).toBe("jane-doe");
    expect(t.createdAt).toBeDefined();
  });

  it("rejects duplicate id", async () => {
    await store.create({ id: "x", name: "X", style: "s" });
    await expect(store.create({ id: "x", name: "X2", style: "s" })).rejects.toThrow(
      /already exists/i,
    );
  });

  it("updates and bumps updatedAt", async () => {
    const a = await store.create({ id: "x", name: "X", style: "s" });
    await new Promise((r) => setTimeout(r, 5));
    const b = await store.update("x", { tagline: "hi" });
    expect(b.tagline).toBe("hi");
    expect(b.updatedAt).not.toBe(a.updatedAt);
  });

  it("deletes and persists", async () => {
    await store.create({ id: "x", name: "X", style: "s" });
    expect(await store.delete("x")).toBe(true);
    expect(await store.delete("x")).toBe(false);
    expect(await store.list()).toHaveLength(0);
  });

  it("survives reload", async () => {
    await store.create({ id: "x", name: "X", style: "s", axes: { a: 0.5 } });
    const fresh = new JsonFileStore(path.join(dir, "thinkers.json"));
    await fresh.init();
    const got = await fresh.get("x");
    expect(got?.axes.a).toBe(0.5);
  });
});
