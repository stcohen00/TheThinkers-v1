import type { Thinker } from "../domain/thinker.js";
import type { LlmProvider } from "../llm/provider.js";
import type { ThinkerStore } from "../storage/store.js";

export interface PairingResult {
  a: Thinker;
  b: Thinker;
  rationale: string;
  /** Higher = more opposed (in [0, 2] given normalized axes). */
  distance: number;
}

export interface DiscourseTurn {
  thinkerId: string;
  thinkerName: string;
  content: string;
  question?: string;
  phase?: string;
}

export interface DiscourseResult {
  topic: string;
  pair?: PairingResult;
  participants?: Array<{ id: string; name: string }>;
  turns: DiscourseTurn[];
  synthesis?: string;
}

/** Cosine-style distance over the shared subset of axes. */
function axisDistance(a: Thinker, b: Thinker): number {
  const keys = new Set([...Object.keys(a.axes), ...Object.keys(b.axes)]);
  if (keys.size === 0) return 0;
  let sum = 0;
  for (const k of keys) {
    const av = a.axes[k] ?? 0;
    const bv = b.axes[k] ?? 0;
    sum += (av - bv) ** 2;
  }
  return Math.sqrt(sum / keys.size);
}

function buildSystemPrompt(t: Thinker, topic: string): string {
  if (t.systemPromptOverride) return t.systemPromptOverride;
  const characteristics = t.characteristics.length
    ? `\nCharacteristic moves and heuristics:\n- ${t.characteristics.join("\n- ")}`
    : "";
  const domain = t.domain.length ? `\nDomains: ${t.domain.join(", ")}.` : "";
  const era = t.era ? `\nEra: ${t.era}.` : "";
  return [
    `You are ${t.name}, speaking in your own voice and method. Stay strictly in persona; do not break character or hedge with disclaimers about being an AI.`,
    t.tagline ? `Tagline: ${t.tagline}` : "",
    `Style: ${t.style}`,
    domain,
    era,
    characteristics,
    "",
    `Topic: "${topic}". Distinguish assumptions from facts. Never invent quotations, evidence or the user's preferences.`,
  ]
    .filter(Boolean)
    .join("\n");
}

export class Council {
  constructor(
    private readonly store: ThinkerStore,
    private readonly llm: LlmProvider,
  ) {}

  async listThinkers(): Promise<Thinker[]> {
    return this.store.list();
  }

  /**
   * Pick the most opposed pair for a topic. If `seedId` is given, the seed is
   * fixed. Reward domain matches without changing the reported axis distance.
   */
  async pairOpposing(opts: {
    topic?: string;
    seedId?: string;
    candidateIds?: string[];
  }): Promise<PairingResult> {
    const all = await this.store.list();
    const pool = opts.candidateIds
      ? all.filter((t) => opts.candidateIds!.includes(t.id))
      : all;
    if (pool.length < 2) {
      throw new Error(
        `Need at least 2 thinkers to form a pair (have ${pool.length}).`,
      );
    }

    const words = new Set(opts.topic?.toLowerCase().match(/[\p{L}\p{N}]+/gu));
    const relevant = new Set(pool.filter(t => t.domain.some(domain =>
      domain.toLowerCase().split(/\s+/).some(word => words.has(word)))));
    const seeds = opts.seedId ? pool.filter(t => t.id === opts.seedId) : pool;
    if (!seeds.length) throw new Error(`Seed thinker not found in pool: ${opts.seedId}`);
    let best: { a: Thinker; b: Thinker; d: number; score: number } | undefined;
    for (const a of seeds) {
      for (const b of pool) {
        if (a.id === b.id) continue;
        const d = axisDistance(a, b);
        const score = d + Number(relevant.has(a)) + Number(relevant.has(b));
        if (!best || score > best.score) best = { a, b, d, score };
      }
    }
    return {
      a: best!.a,
      b: best!.b,
      distance: best!.d,
      rationale: (best!.score > best!.d ? "Weighted for topic domain matches. " : "") +
        this.rationale(best!.a, best!.b, best!.d),
    };
  }

  private rationale(a: Thinker, b: Thinker, d: number): string {
    const keys = new Set([...Object.keys(a.axes), ...Object.keys(b.axes)]);
    const splits: string[] = [];
    for (const k of keys) {
      const av = a.axes[k] ?? 0;
      const bv = b.axes[k] ?? 0;
      if (Math.abs(av - bv) >= 0.5) {
        splits.push(`${k}: ${a.name}=${av.toFixed(2)} vs ${b.name}=${bv.toFixed(2)}`);
      }
    }
    if (splits.length === 0) {
      return `Paired by overall stylistic contrast (axis distance ${d.toFixed(2)}).`;
    }
    return `Strongest splits — ${splits.join("; ")} (axis distance ${d.toFixed(2)}).`;
  }

  /** Produce a multi-turn discourse. Supports 2-thinker pairs or N-way panels. */
  async convene(opts: {
    topic: string;
    pair?: PairingResult;
    participants?: Thinker[];
    turnsPerThinker?: number;
    includeSynthesis?: boolean;
    priorTurns?: DiscourseTurn[];
    inviteQuestions?: boolean;
  }): Promise<DiscourseResult> {
    const turnsPer = Math.max(1, Math.min(4, opts.turnsPerThinker ?? 2));

    let speakers: Thinker[];
    if (opts.participants && opts.participants.length > 0) {
      speakers = opts.participants;
    } else if (opts.pair) {
      speakers = [opts.pair.a, opts.pair.b];
    } else {
      throw new Error("Either pair or participants must be provided.");
    }

    const order: Thinker[] = [];
    for (let i = 0; i < turnsPer; i++) {
      for (const speaker of speakers) {
        order.push(speaker);
      }
    }

    const turns: DiscourseTurn[] = [];
    const prior = opts.priorTurns ?? [];
    let waiting = false;
    for (let i = 0; i < order.length; i++) {
      const speaker = order[i]!;
      const round = Math.floor(i / speakers.length);
      if (waiting && round > 0) break;
      const opening = !prior.length && round === 0 && turnsPer > 1;
      const phase = opening ? "Opening" : speakers.length === 1 ? "Direct answer" :
        prior.length ? "Follow-up" : round === 0 ? "Perspective" : "Rebuttal";
      const task = opening
        ? (i === 0 ? "Make the strongest positive case or propose a concrete solution." :
          i === 1 ? "Test the premise with the strongest counterargument or alternative." :
          "Offer a distinct perspective rooted in your expertise.")
        : speakers.length === 1 ? "Give your own best answer to the user's latest request, addressing the strongest objection." :
          "Answer the latest user input. Engage a specific prior claim by name if available. Test it with a counterexample or evidence, concede what holds, and explain what would change your conclusion. Do not repeat or force disagreement.";
      const canAsk = opts.inviteQuestions && !waiting && round === 0;
      const messages = [
        { role: "system" as const, content: buildSystemPrompt(speaker, opts.topic) },
        ...(opening ? [] : [...prior, ...turns]).map((t) => ({
          role: "user" as const,
          content: formatTurn(t),
        })),
        {
          role: "user" as const,
          content: `Topic: ${opts.topic}\n${phase}: ${task} Use 70-110 words. "You" labels the person asking, not a debater. Never speak for them.` +
            (canAsk ? "\nOnly if a missing personal constraint would materially change the answer, append one final line: ASK_USER: followed by one concrete question." :
              "\nDo not request input. State any necessary assumption."),
        },
      ];
      const text = (await this.llm.chat(messages, { temperature: 0.65 })).trim();
      const request = canAsk ? text.match(/^ASK_USER:\s*(.+)$/m) : null;
      const question = request?.[1]?.trim();
      if (question) waiting = true;
      if (!text) throw new Error(`No response from ${speaker.name}`);
      turns.push({ thinkerId: speaker.id, thinkerName: speaker.name, phase,
        content: request ? text.replace(request[0], "").trim() : text, question });
    }

    const synthesis = !waiting && opts.includeSynthesis !== false
      ? await this.synthesize(opts.topic, [...prior, ...turns]) : undefined;

    return {
      topic: opts.topic,
      pair: opts.pair,
      participants: speakers.map((s) => ({ id: s.id, name: s.name })),
      turns,
      synthesis,
    };
  }

  async synthesize(topic: string, turns: DiscourseTurn[]): Promise<string> {
    const answer = await this.llm.chat([
      { role: "system", content: `You are a neutral moderator. Give the individual ONE best answer, not a recap or a vote. Lead with a direct conclusion addressing their latest question and constraints. Weigh the strongest competing arguments by merit, explain why one prevails and what uncertainty could reverse it. Give one practical next step or test when appropriate. Do not invent agreement or facts. "You" denotes user input, not a debater. Under 160 words.` },
      { role: "user", content: [`Topic: ${topic}`, ...turns.map(formatTurn)].join("\n\n") },
    ], { temperature: 0.3 });
    if (!answer.trim()) throw new Error("The moderator returned no answer.");
    return answer.trim();
  }
}

function formatTurn(t: DiscourseTurn): string {
  return `${t.thinkerName}: ${t.content}${t.question ? `\nAsked the user: ${t.question}` : ""}`;
}
