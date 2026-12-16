export interface Thinker {
  id: string;
  name: string;
  era?: string;
  domain: string[];
  tagline?: string;
  style: string;
  characteristics: string[];
  axes: Record<string, number>;
}

export interface PairingResult {
  a: Thinker;
  b: Thinker;
  rationale: string;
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

export type EngagementMode = "pair" | "council" | "custom";

export interface Session {
  id: string;
  name: string;
  topic: string;
  mode: EngagementMode;
  selectedThinkerIds: string[];
  inviteQuestions?: boolean;
  pending?: DiscourseTurn;
  targetId?: string;
  turns: DiscourseTurn[];
  userFollowUps: string[];
  synthesis?: string;
  createdAt: string;
  updatedAt: string;
}
