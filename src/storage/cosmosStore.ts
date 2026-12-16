import {
  ThinkerSchema,
  type Thinker,
  type ThinkerCreate,
  type ThinkerPatch,
} from "../domain/thinker.js";
import { ConflictError, NotFoundError, type ThinkerStore } from "./store.js";

export interface CosmosStoreConfig {
  endpoint: string;
  database: string;
  container: string;
  /** Optional key. When omitted, DefaultAzureCredential is used. */
  key?: string;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Azure Cosmos DB (NoSQL) store. The Cosmos SDK is loaded lazily so that local
 * dev installations without the optional dependency still work.
 */
export class CosmosThinkerStore implements ThinkerStore {
  private container: any | undefined;

  constructor(private readonly config: CosmosStoreConfig) {}

  async init(): Promise<void> {
    const cosmosMod = await import("@azure/cosmos").catch(() => {
      throw new Error(
        "@azure/cosmos is not installed. Run `npm install @azure/cosmos`.",
      );
    });
    const { CosmosClient } = cosmosMod as typeof import("@azure/cosmos");

    let client: import("@azure/cosmos").CosmosClient;
    if (this.config.key) {
      client = new CosmosClient({
        endpoint: this.config.endpoint,
        key: this.config.key,
      });
    } else {
      const idMod = await import("@azure/identity").catch(() => {
        throw new Error(
          "@azure/identity is not installed. Run `npm install @azure/identity`.",
        );
      });
      const { DefaultAzureCredential } =
        idMod as typeof import("@azure/identity");
      client = new CosmosClient({
        endpoint: this.config.endpoint,
        aadCredentials: new DefaultAzureCredential(),
      });
    }

    if (!this.config.key) {
      // Bicep provisions these resources; the runtime identity has data-plane access only.
      this.container = client.database(this.config.database).container(this.config.container);
      return;
    }
    const { database } = await client.databases.createIfNotExists({
      id: this.config.database,
    });
    const { container } = await database.containers.createIfNotExists({
      id: this.config.container,
      partitionKey: { paths: ["/id"] },
    });
    this.container = container;
  }

  private requireContainer(): any {
    if (!this.container) throw new Error("CosmosThinkerStore not initialized");
    return this.container;
  }

  async list(): Promise<Thinker[]> {
    const c = this.requireContainer();
    const { resources } = await c.items
      .query({ query: "SELECT * FROM c" })
      .fetchAll();
    return (resources as unknown[])
      .map((r) => ThinkerSchema.parse(r))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async get(id: string): Promise<Thinker | undefined> {
    const c = this.requireContainer();
    try {
      const { resource } = await c.item(id, id).read();
      return resource ? ThinkerSchema.parse(resource) : undefined;
    } catch (err: any) {
      if (err?.code === 404) return undefined;
      throw err;
    }
  }

  async create(input: ThinkerCreate): Promise<Thinker> {
    const id = input.id ?? slugify(input.name);
    if (!id) throw new Error("Cannot derive id from name");
    if (await this.get(id)) throw new ConflictError(id);
    const now = new Date().toISOString();
    const thinker: Thinker = ThinkerSchema.parse({
      ...input,
      id,
      createdAt: now,
      updatedAt: now,
    });
    const c = this.requireContainer();
    await c.items.create(thinker);
    return thinker;
  }

  async update(id: string, patch: ThinkerPatch): Promise<Thinker> {
    const existing = await this.get(id);
    if (!existing) throw new NotFoundError(id);
    const merged: Thinker = ThinkerSchema.parse({
      ...existing,
      ...patch,
      id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    });
    const c = this.requireContainer();
    await c.item(id, id).replace(merged);
    return merged;
  }

  async delete(id: string): Promise<boolean> {
    const c = this.requireContainer();
    try {
      await c.item(id, id).delete();
      return true;
    } catch (err: any) {
      if (err?.code === 404) return false;
      throw err;
    }
  }
}
