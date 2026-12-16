import type { Thinker, ThinkerCreate, ThinkerPatch } from "../domain/thinker.js";

export interface ThinkerStore {
  init(): Promise<void>;
  list(): Promise<Thinker[]>;
  get(id: string): Promise<Thinker | undefined>;
  create(input: ThinkerCreate): Promise<Thinker>;
  update(id: string, patch: ThinkerPatch): Promise<Thinker>;
  delete(id: string): Promise<boolean>;
}

export class NotFoundError extends Error {
  constructor(id: string) {
    super(`Thinker not found: ${id}`);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends Error {
  constructor(id: string) {
    super(`Thinker already exists: ${id}`);
    this.name = "ConflictError";
  }
}
