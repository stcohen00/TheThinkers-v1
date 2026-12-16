import { JsonFileStore } from "./jsonFileStore.js";
import { CosmosThinkerStore } from "./cosmosStore.js";
import type { ThinkerStore } from "./store.js";
import { config } from "../config.js";

export async function createStore(): Promise<ThinkerStore> {
  const driver = config.storage.driver;
  let store: ThinkerStore;
  if (driver === "cosmos") {
    if (!config.storage.cosmos?.endpoint) {
      throw new Error("STORAGE_DRIVER=cosmos requires COSMOS_ENDPOINT");
    }
    store = new CosmosThinkerStore(config.storage.cosmos);
  } else {
    store = new JsonFileStore(config.storage.jsonPath);
  }
  await store.init();
  return store;
}
