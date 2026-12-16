import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { Council } from "../council/council.js";
import type { ThinkerStore } from "../storage/store.js";
import type { LlmProvider } from "../llm/provider.js";

const transcript = z.array(z.object({
  thinkerId: z.string(), thinkerName: z.string(), content: z.string(), question: z.string().optional(),
})).min(1);

export function createRestRouter(store: ThinkerStore, llm: LlmProvider): Router {
  const council = new Council(store, llm);
  const router = Router();

  // ---- List thinkers ----
  router.get("/thinkers", async (_req: Request, res: Response) => {
    try {
      const list = await store.list();
      res.json(list);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // ---- Get thinker ----
  router.get("/thinkers/:id", async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const t = await store.get(id);
      if (!t) { res.status(404).json({ error: "Not found" }); return; }
      res.json(t);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // ---- Pair thinkers ----
  router.post("/pair", async (req: Request, res: Response) => {
    try {
      const { topic, seedId, candidateIds } = req.body;
      const pair = await council.pairOpposing({ topic, seedId, candidateIds });
      res.json(pair);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // ---- Convene council ----
  router.post("/convene", async (req: Request, res: Response) => {
    try {
      const { topic, thinkerAId, thinkerBId, seedId, candidateIds, turnsPerThinker, includeSynthesis, inviteQuestions } = req.body;
      if (!topic) { res.status(400).json({ error: "topic is required" }); return; }

      // N-way panel: 3+ candidateIds → round-robin discourse (no pairing)
      if (candidateIds && candidateIds.length > 2 && !thinkerAId && !thinkerBId) {
        const all = await store.list();
        const lookup = new Map(all.map((t) => [t.id, t]));
        // Preserve candidateIds order so callers control speaking sequence
        const participants = candidateIds
          .map((id: string) => lookup.get(id))
          .filter(Boolean);
        if (participants.length < 2) {
          res.status(400).json({ error: `Need at least 2 matching thinkers (found ${participants.length})` }); return;
        }
        const result = await council.convene({ topic, participants, turnsPerThinker, includeSynthesis, inviteQuestions });
        res.json(result);
        return;
      }

      // Pair mode: explicit pair or auto-opposing
      let pair;
      if (thinkerAId && thinkerBId) {
        const a = await store.get(thinkerAId);
        const b = await store.get(thinkerBId);
        if (!a) { res.status(404).json({ error: `thinkerAId not found: ${thinkerAId}` }); return; }
        if (!b) { res.status(404).json({ error: `thinkerBId not found: ${thinkerBId}` }); return; }
        pair = { a, b, distance: 0, rationale: "Pair specified explicitly." };
      } else {
        pair = await council.pairOpposing({ topic, seedId, candidateIds });
      }

      const result = await council.convene({ topic, pair, turnsPerThinker, includeSynthesis, inviteQuestions });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // ---- Continue discourse (follow-up) ----
  router.post("/continue", async (req: Request, res: Response) => {
    try {
      const { topic, thinkerAId, thinkerBId, priorTurns, userFollowUp, candidateIds, targetThinkerId } = req.body;
      if (!topic) { res.status(400).json({ error: "topic is required" }); return; }
      const history = transcript.safeParse(priorTurns);
      if (!history.success) {
        res.status(400).json({ error: "A debate transcript is required" }); return;
      }

      // Determine which thinkers participate
      let participants;
      if (targetThinkerId) {
        // Ask a specific thinker
        const t = await store.get(targetThinkerId);
        if (!t) { res.status(404).json({ error: `Thinker not found: ${targetThinkerId}` }); return; }
        participants = [t];
      } else if (candidateIds && candidateIds.length > 0) {
        const all = await store.list();
        participants = all.filter(t => candidateIds.includes(t.id) && t.id !== "user")
          .sort((a, b) => candidateIds.indexOf(a.id) - candidateIds.indexOf(b.id));
        if (participants.length !== candidateIds.length) {
          res.status(400).json({ error: "Some selected thinkers are unavailable" }); return;
        }
      } else if (thinkerAId && thinkerBId) {
        const a = await store.get(thinkerAId);
        const b = await store.get(thinkerBId);
        if (!a || !b) { res.status(404).json({ error: "Thinker not found" }); return; }
        participants = [a, b];
      } else {
        res.status(400).json({ error: "Provide targetThinkerId, thinkerAId+thinkerBId, or candidateIds" }); return;
      }

      if (userFollowUp) {
        history.data.push({ thinkerId: "user", thinkerName: "You", content: userFollowUp });
      }
      res.json(await council.convene({
        topic, participants, priorTurns: history.data, turnsPerThinker: 1,
        includeSynthesis: participants.length > 1 && req.body.includeSynthesis === true,
        inviteQuestions: req.body.inviteQuestions === true,
      }));
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // ---- Synthesize ----
  router.post("/synthesize", async (req: Request, res: Response) => {
    try {
      const { topic, turns } = req.body;
      if (!topic || !turns) { res.status(400).json({ error: "topic and turns required" }); return; }

      const synthesis = await council.synthesize(topic, turns);
      res.json({ synthesis });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  return router;
}
