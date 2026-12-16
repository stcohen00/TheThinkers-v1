import type { Thinker, DiscourseTurn, DiscourseResult } from "./types";

const BASE = "/api";
let accessKey = "";

export function setAccessKey(value: string) {
  accessKey = value.trim();
}

export class AccessRequired extends Error {}

function headers(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (accessKey) h["Authorization"] = `Bearer ${accessKey}`;
  return h;
}

async function json<T>(res: Response): Promise<T> {
  if (res.status === 401 || res.status === 403) {
    throw new AccessRequired(accessKey ? "Access key rejected." : "Access key required.");
  }
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchThinkers(): Promise<Thinker[]> {
  return json(await fetch(`${BASE}/thinkers`, { headers: headers() }));
}

export async function fetchPair(opts: {
  topic?: string;
  seedId?: string;
  candidateIds?: string[];
}): Promise<{ a: Thinker; b: Thinker; rationale: string; distance: number }> {
  return json(
    await fetch(`${BASE}/pair`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(opts),
    }),
  );
}

export async function convene(opts: {
  inviteQuestions?: boolean;
  topic: string;
  thinkerAId?: string;
  thinkerBId?: string;
  seedId?: string;
  candidateIds?: string[];
  turnsPerThinker?: number;
  includeSynthesis?: boolean;
}): Promise<DiscourseResult> {
  return json(
    await fetch(`${BASE}/convene`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(opts),
    }),
  );
}

export async function continueDiscourse(opts: {
  inviteQuestions?: boolean;
  includeSynthesis?: boolean;
  topic: string;
  thinkerAId?: string;
  thinkerBId?: string;
  candidateIds?: string[];
  targetThinkerId?: string;
  priorTurns: DiscourseTurn[];
  userFollowUp?: string;
}): Promise<DiscourseResult> {
  return json(
    await fetch(`${BASE}/continue`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(opts),
    }),
  );
}

export async function synthesize(opts: {
  topic: string;
  turns: DiscourseTurn[];
}): Promise<{ synthesis: string }> {
  return json(
    await fetch(`${BASE}/synthesize`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(opts),
    }),
  );
}
