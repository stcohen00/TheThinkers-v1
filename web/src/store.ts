import { create } from "zustand";
import type { Thinker, DiscourseTurn, EngagementMode, Session } from "./types";
import * as api from "./api";

const SESSIONS_KEY = "thethinkers_sessions";

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function loadSessions(): Session[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveSessions(sessions: Session[]) {
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
}

export interface AppState {
  // Data
  thinkers: Thinker[];
  loading: boolean;
  requiresAccess: boolean;
  error: string | null;

  // Engagement configuration
  mode: EngagementMode;
  selectedIds: string[];
  autoOpponentId: string | null;
  finalReporterId: string;
  topic: string;
  inviteQuestions: boolean;
  pending?: DiscourseTurn;
  targetId: string;
  setTarget: (targetId: string) => void;
  setInviteQuestions: (enabled: boolean) => void;

  // Discourse state
  turns: DiscourseTurn[];
  synthesis: string | null;
  discoursing: boolean;
  activeSessionId: string | null;

  // Session management
  sessions: Session[];

  // Actions
  loadThinkers: () => Promise<void>;
  setMode: (mode: EngagementMode) => void;
  toggleThinker: (id: string) => void;
  setTopic: (topic: string) => void;
  setFinalReporter: (id: string) => void;
  startDiscourse: () => Promise<void>;
  sendFollowUp: (message?: string) => Promise<void>;
  requestSynthesis: () => Promise<void>;
  saveSession: (name?: string) => void;
  loadSession: (id: string) => void;
  deleteSession: (id: string) => void;
  newSession: () => void;
  clearError: () => void;
}

export const useStore = create<AppState>((set, get) => ({
  thinkers: [],
  loading: false,
  requiresAccess: false,
  error: null,
  mode: "pair",
  selectedIds: [],
  autoOpponentId: null,
  finalReporterId: "barack-obama",
  topic: "",
  inviteQuestions: false,
  targetId: "",
  setTarget: (targetId) => set({ targetId }),
  setInviteQuestions: (inviteQuestions) => set({ inviteQuestions }),
  turns: [],
  synthesis: null,
  discoursing: false,
  activeSessionId: null,
  sessions: loadSessions(),

  loadThinkers: async () => {
    set({ loading: true, error: null });
    try {
      const thinkers = await api.fetchThinkers();
      set({ thinkers, loading: false, requiresAccess: false });
    } catch (err) {
      set({ error: String(err), loading: false, requiresAccess: err instanceof api.AccessRequired });
    }
  },

  setMode: (mode) => set({ mode, selectedIds: [], autoOpponentId: null }),

  setFinalReporter: (id) => set({ finalReporterId: id }),

  toggleThinker: (id) => {
    const { selectedIds, mode, autoOpponentId } = get();
    if (selectedIds.includes(id)) {
      // Deselecting
      if (mode === "pair") {
        if (id === autoOpponentId) {
          // User deselects the auto-opponent — clear it but keep the seed
          set({ selectedIds: selectedIds.filter((x) => x !== id), autoOpponentId: null });
        } else {
          // User deselects the seed — clear everything
          set({ selectedIds: [], autoOpponentId: null });
        }
      } else {
        set({ selectedIds: selectedIds.filter((x) => x !== id) });
      }
    } else {
      if (mode === "pair") {
        if (selectedIds.length === 0) {
          // First pick in pair mode — auto-fetch the opponent
          set({ selectedIds: [id] });
          api.fetchPair({ seedId: id, topic: get().topic }).then((pair) => {
            const { selectedIds: current, mode: currentMode } = get();
            // Only apply if still in pair mode with this seed selected
            if (currentMode === "pair" && current.length === 1 && current[0] === id) {
              set({ selectedIds: [id, pair.b.id], autoOpponentId: pair.b.id });
            }
          }).catch((error) => set({ error: String(error) }));
        } else if (selectedIds.length === 1) {
          // User manually picks the second thinker (overriding auto-opponent)
          set({ selectedIds: [selectedIds[0], id], autoOpponentId: null });
        } else if (selectedIds.length === 2 && autoOpponentId) {
          // Two selected with auto-opponent — user clicks a different thinker to override
          const seed = selectedIds.find((x) => x !== autoOpponentId) ?? selectedIds[0];
          set({ selectedIds: [seed, id], autoOpponentId: null });
        }
        // length >= 2 without auto-opponent: do nothing
      } else {
        if (mode === "custom" && selectedIds.length >= 6) return;
        set({ selectedIds: [...selectedIds, id] });
      }
    }
  },

  setTopic: (topic) => set({ topic }),

  startDiscourse: async () => {
    const { topic, mode, selectedIds, thinkers, inviteQuestions, autoOpponentId } = get();
    if (!topic.trim()) { set({ error: "Enter a topic first" }); return; }

    set({ discoursing: true, error: null, turns: [], synthesis: null });

    try {
      const options: Parameters<typeof api.convene>[0] = { topic, inviteQuestions };
      if (mode === "pair") {
        if (selectedIds.length === 2 && !autoOpponentId) {
          [options.thinkerAId, options.thinkerBId] = selectedIds;
        } else options.seedId = selectedIds[0];
      } else if (mode === "council") {
        // Final reporter speaks last
        const { finalReporterId } = get();
        const allIds = thinkers.map((t) => t.id);
        const idx = allIds.indexOf(finalReporterId);
        if (idx >= 0) {
          allIds.splice(idx, 1);
          allIds.push(finalReporterId);
        }
        options.candidateIds = allIds;
        options.turnsPerThinker = 1;
      } else {
        if (selectedIds.length < 2) { set({ error: "Select at least 2 thinkers", discoursing: false }); return; }
        options.candidateIds = selectedIds;
      }
      const result = await api.convene(options);
      set({ turns: result.turns, synthesis: result.synthesis ?? null, discoursing: false,
        pending: result.turns.find(t => t.question), targetId: "",
        selectedIds: result.participants?.map(t => t.id) ?? selectedIds });
      // Auto-save
      get().saveSession();
    } catch (err) {
      set({ error: String(err), discoursing: false });
    }
  },

  sendFollowUp: async (message) => {
    const { topic, turns, targetId, pending, inviteQuestions } = get();
    const ids = [...new Set(turns.map(t => t.thinkerId).filter(id => id !== "user"))];
    set({ discoursing: true, error: null });
    try {
      const result = await api.continueDiscourse({
        topic,
        priorTurns: turns,
        userFollowUp: message,
        targetThinkerId: targetId || undefined,
        candidateIds: ids,
        includeSynthesis: true,
        inviteQuestions: inviteQuestions && !pending,
      });
      const history = message ? [...turns, { thinkerId: "user", thinkerName: "You", content: message }] : turns;
      set({
        turns: [...history, ...result.turns],
        pending: result.turns.find(t => t.question),
        synthesis: result.synthesis ?? null,
        discoursing: false,
      });
      get().saveSession();
    } catch (err) {
      set({ error: String(err), discoursing: false });
    }
  },

  requestSynthesis: async () => {
    const { topic, turns } = get();
    set({ discoursing: true, error: null });
    try {
      const result = await api.synthesize({ topic, turns });
      set({ synthesis: result.synthesis, discoursing: false });
      get().saveSession();
    } catch (err) {
      set({ error: String(err), discoursing: false });
    }
  },

  saveSession: (name?: string) => {
    const { topic, mode, selectedIds, turns, synthesis, activeSessionId, sessions } = get();
    if (!topic && turns.length === 0) return;

    const now = new Date().toISOString();
    const { pending, targetId, inviteQuestions } = get();
    if (activeSessionId) {
      const updated = sessions.map((s) =>
        s.id === activeSessionId
          ? { ...s, pending, targetId, inviteQuestions, topic, mode, selectedThinkerIds: selectedIds, turns, synthesis: synthesis ?? undefined, updatedAt: now, userFollowUps: [] }
          : s
      );
      set({ sessions: updated });
      saveSessions(updated);
    } else {
      const id = generateId();
      const session: Session = {
        id,
        name: name ?? topic.slice(0, 60),
        topic,
        mode,
        selectedThinkerIds: selectedIds,
        pending, targetId, inviteQuestions,
        turns,
        userFollowUps: [],
        synthesis: synthesis ?? undefined,
        createdAt: now,
        updatedAt: now,
      };
      const updated = [session, ...sessions];
      set({ sessions: updated, activeSessionId: id });
      saveSessions(updated);
    }
  },

  loadSession: (id) => {
    const { sessions } = get();
    const session = sessions.find((s) => s.id === id);
    if (!session) return;
    set({
      topic: session.topic,
      pending: session.pending,
      inviteQuestions: session.inviteQuestions ?? false,
      targetId: session.targetId ?? "",
      error: null,
      mode: session.mode,
      selectedIds: session.selectedThinkerIds,
      turns: session.turns,
      synthesis: session.synthesis ?? null,
      activeSessionId: session.id,
    });
  },

  deleteSession: (id) => {
    const { sessions, activeSessionId } = get();
    const updated = sessions.filter((s) => s.id !== id);
    set({
      sessions: updated,
      ...(activeSessionId === id ? { activeSessionId: null, turns: [], synthesis: null, topic: "" } : {}),
    });
    saveSessions(updated);
  },

  newSession: () => {
    set({
      pending: undefined, targetId: "", inviteQuestions: false, autoOpponentId: null,
      topic: "",
      selectedIds: [],
      turns: [],
      synthesis: null,
      activeSessionId: null,
      mode: "pair",
      error: null,
    });
  },

  clearError: () => set({ error: null }),
}));
