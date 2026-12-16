import { promises as fs } from "node:fs";
import * as path from "node:path";
import {
  ThinkerSchema,
  type Thinker,
  type ThinkerCreate,
  type ThinkerPatch,
} from "../domain/thinker.js";
import { ConflictError, NotFoundError, type ThinkerStore } from "./store.js";

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Simple JSON-file backed store. Suitable for local dev and small deployments.
 * All writes serialize the full file under an in-process mutex.
 */
export class JsonFileStore implements ThinkerStore {
  private cache: Map<string, Thinker> = new Map();
  private writeChain: Promise<void> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async init(): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      const raw = await fs.readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) {
        throw new Error(`Expected array in ${this.filePath}`);
      }
      this.cache.clear();
      for (const item of parsed) {
        const t = ThinkerSchema.parse(item);
        this.cache.set(t.id, t);
      }
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") {
        await this.flush();
        return;
      }
      throw err;
    }
  }

  async list(): Promise<Thinker[]> {
    return [...this.cache.values()].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }

  async get(id: string): Promise<Thinker | undefined> {
    return this.cache.get(id);
  }

  async create(input: ThinkerCreate): Promise<Thinker> {
    const id = input.id ?? slugify(input.name);
    if (!id) throw new Error("Cannot derive id from name");
    if (this.cache.has(id)) throw new ConflictError(id);
    const now = new Date().toISOString();
    const thinker: Thinker = ThinkerSchema.parse({
      ...input,
      id,
      createdAt: now,
      updatedAt: now,
    });
    this.cache.set(id, thinker);
    await this.flush();
    return thinker;
  }

  async update(id: string, patch: ThinkerPatch): Promise<Thinker> {
    const existing = this.cache.get(id);
    if (!existing) throw new NotFoundError(id);
    const merged: Thinker = ThinkerSchema.parse({
      ...existing,
      ...patch,
      id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    });
    this.cache.set(id, merged);
    await this.flush();
    return merged;
  }

  async delete(id: string): Promise<boolean> {
    const existed = this.cache.delete(id);
    if (existed) await this.flush();
    return existed;
  }

  private flush(): Promise<void> {
    const next = this.writeChain.then(async () => {
      const data = JSON.stringify([...this.cache.values()], null, 2);
      const tmp = `${this.filePath}.tmp`;
      await fs.writeFile(tmp, data, "utf8");
      await fs.rename(tmp, this.filePath);
    });
    this.writeChain = next.catch(() => undefined);
    return next;
  }
}
