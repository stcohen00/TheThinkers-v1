import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { Council } from "../council/council.js";
import {
  ThinkerCreateSchema,
  ThinkerPatchSchema,
} from "../domain/thinker.js";
import { createLlmProvider } from "../llm/factory.js";
import type { LlmProvider } from "../llm/provider.js";
import { createStore } from "../storage/factory.js";
import type { ThinkerStore } from "../storage/store.js";

function asJson(value: unknown): { content: Array<{ type: "text"; text: string }> } {
  return {
    content: [
      { type: "text", text: JSON.stringify(value, null, 2) },
    ],
  };
}

function asError(err: unknown): {
  isError: true;
  content: Array<{ type: "text"; text: string }>;
} {
  const message = err instanceof Error ? err.message : String(err);
  return { isError: true, content: [{ type: "text", text: message }] };
}

export interface BuiltServer {
  server: McpServer;
}

export async function buildServer(existingStore?: ThinkerStore, existingLlm?: LlmProvider): Promise<BuiltServer> {
  const store = existingStore ?? await createStore();
  const llm = existingLlm ?? createLlmProvider();
  const council = new Council(store, llm);

  const server = new McpServer(
    { name: "thethinkers", version: "0.1.0" },
    { capabilities: { tools: {} } },
  );

  // ---- list_thinkers ----
  server.registerTool(
    "list_thinkers",
    {
      title: "List thinkers",
      description: "Return all thinkers currently registered in the council.",
      inputSchema: {},
    },
    async () => {
      try {
        return asJson(await council.listThinkers());
      } catch (err) {
        return asError(err);
      }
    },
  );

  // ---- get_thinker ----
  server.registerTool(
    "get_thinker",
    {
      title: "Get thinker",
      description: "Fetch a single thinker by id.",
      inputSchema: { id: z.string().min(1) },
    },
    async ({ id }) => {
      try {
        const t = await store.get(id);
        if (!t) return asError(`Thinker not found: ${id}`);
        return asJson(t);
      } catch (err) {
        return asError(err);
      }
    },
  );

  // ---- add_thinker ----
  server.registerTool(
    "add_thinker",
    {
      title: "Add thinker",
      description:
        "Create a new thinker. `id` is optional; if omitted it is derived from `name`.",
      inputSchema: ThinkerCreateSchema.shape,
    },
    async (input) => {
      try {
        const created = await store.create(input);
        return asJson(created);
      } catch (err) {
        return asError(err);
      }
    },
  );

  // ---- update_thinker ----
  server.registerTool(
    "update_thinker",
    {
      title: "Update thinker",
      description: "Partially update an existing thinker.",
      inputSchema: {
        id: z.string().min(1),
        patch: z.object(ThinkerPatchSchema.shape),
      },
    },
    async ({ id, patch }) => {
      try {
        const updated = await store.update(id, patch);
        return asJson(updated);
      } catch (err) {
        return asError(err);
      }
    },
  );

  // ---- delete_thinker ----
  server.registerTool(
    "delete_thinker",
    {
      title: "Delete thinker",
      description: "Remove a thinker from the council.",
      inputSchema: { id: z.string().min(1) },
    },
    async ({ id }) => {
      try {
        const ok = await store.delete(id);
        return asJson({ deleted: ok, id });
      } catch (err) {
        return asError(err);
      }
    },
  );

  // ---- pair_thinkers ----
  server.registerTool(
    "pair_thinkers",
    {
      title: "Pair opposing thinkers",
      description:
        "Suggest a strongly opposed pair of thinkers for a topic. Optionally fix one seed thinker, or restrict to a candidate subset.",
      inputSchema: {
        topic: z.string().min(1).describe("The question, issue, or challenge."),
        seedId: z.string().optional(),
        candidateIds: z.array(z.string()).optional(),
      },
    },
    async ({ topic, seedId, candidateIds }) => {
      try {
        const pair = await council.pairOpposing({ topic, seedId, candidateIds });
        return asJson(pair);
      } catch (err) {
        return asError(err);
      }
    },
  );

  // ---- convene_council ----
  server.registerTool(
    "convene_council",
    {
      title: "Convene the council",
      description:
        "Run a multi-turn discourse between an opposing pair on the given topic, with an optional moderator synthesis.",
      inputSchema: {
        topic: z.string().min(1),
        seedId: z.string().optional(),
        candidateIds: z.array(z.string()).optional(),
        thinkerAId: z.string().optional().describe("Override: explicit first thinker."),
        thinkerBId: z.string().optional().describe("Override: explicit second thinker."),
        turnsPerThinker: z.number().int().min(1).max(4).optional(),
        includeSynthesis: z.boolean().optional(),
      },
    },
    async (input) => {
      try {
        let pair;
        if (input.thinkerAId && input.thinkerBId) {
          const a = await store.get(input.thinkerAId);
          const b = await store.get(input.thinkerBId);
          if (!a) return asError(`thinkerAId not found: ${input.thinkerAId}`);
          if (!b) return asError(`thinkerBId not found: ${input.thinkerBId}`);
          pair = {
            a,
            b,
            distance: 0,
            rationale: "Pair specified explicitly by caller.",
          };
        } else {
          pair = await council.pairOpposing({
            topic: input.topic,
            seedId: input.seedId,
            candidateIds: input.candidateIds,
          });
        }
        const result = await council.convene({
          topic: input.topic,
          pair,
          turnsPerThinker: input.turnsPerThinker,
          includeSynthesis: input.includeSynthesis,
        });
        return asJson(result);
      } catch (err) {
        return asError(err);
      }
    },
  );

  return { server };
}
