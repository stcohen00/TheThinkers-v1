import { useEffect, useState, useCallback } from "react";
import { useStore } from "./store";
import { setAccessKey } from "./api";
import { ThinkerCard } from "./components/ThinkerCard";
import { ModeSelector } from "./components/ModeSelector";
import { DiscourseThread } from "./components/DiscourseThread";
import { InputBar } from "./components/InputBar";
import { ThinkerSidebar } from "./components/ThinkerSidebar";
import { SessionDrawer } from "./components/SessionDrawer";
import { ActionBar } from "./components/ActionBar";

type View = "home" | "discourse";

export default function App() {
  const store = useStore();
  const [view, setView] = useState<View>("home");
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    store.loadThinkers();
  }, []);

  // Derive active thinker IDs for sidebar
  const activeThinkerIds = store.turns.length > 0
    ? [...new Set(store.turns.filter((t) => t.thinkerId !== "user").map((t) => t.thinkerId))]
    : store.selectedIds;

  const handleStart = useCallback(async () => {
    await store.startDiscourse();
    if (useStore.getState().turns.length) setView("discourse");
  }, [store]);

  const handleExport = useCallback((sessionId: string) => {
    const session = store.sessions.find((s) => s.id === sessionId);
    if (!session) return;
    const lines = [
      `# ${session.topic}`,
      `_Mode: ${session.mode} | Date: ${new Date(session.createdAt).toLocaleDateString()}_`,
      "",
      ...session.turns.map((t) => `**${t.thinkerName}:** ${t.content}${t.question ? `\n\nAsked you: ${t.question}` : ""}`),
    ];
    if (session.synthesis) {
      lines.push("", "---", "", `**Best answer:** ${session.synthesis}`);
    }
    const blob = new Blob([lines.join("\n\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `thinkers-${session.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [store.sessions]);

  const handleBack = useCallback(() => {
    store.newSession();
    setView("home");
  }, [store]);

  if (store.requiresAccess) {
    return (
      <main className="max-w-md mx-auto px-6 py-20">
        <h1 className="text-2xl font-semibold mb-4">TheThinkers</h1>
        <form className="space-y-4" onSubmit={event => {
          event.preventDefault();
          setAccessKey(String(new FormData(event.currentTarget).get("accessKey")));
          event.currentTarget.reset();
          void store.loadThinkers();
        }}>
          <label htmlFor="accessKey">Enter your private access key</label>
          <input id="accessKey" name="accessKey" type="password" required autoComplete="off"
            className="block w-full rounded-lg bg-slate-800 p-3" />
          {store.error && <p role="alert">{store.error}</p>}
          <button disabled={store.loading} className="bg-indigo-600 rounded-lg px-4 py-2">Continue</button>
          <p className="text-sm text-slate-400">Reload to clear access. Saved discussions remain in this browser.</p>
        </form>
      </main>
    );
  }

  // ---- HOME VIEW ----
  if (view === "home") {
    return (
      <div className="min-h-screen flex flex-col">
        {/* Header */}
        <header className="border-b border-slate-700 bg-slate-900 px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-100">
              <span className="text-indigo-400">The</span>Thinkers
            </h1>
            <p className="text-sm text-slate-400">Explore a question with simulated thinkers</p>
          </div>
          <button
            disabled={store.discoursing}
            onClick={() => setDrawerOpen(true)}
            className="px-4 py-2 rounded-lg bg-slate-800 border border-slate-600 text-sm text-slate-300 hover:bg-slate-700 transition-colors"
          >
            Sessions ({store.sessions.length})
          </button>
        </header>

        <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-8 space-y-8">
          {/* Error */}
          {store.error && (
            <div className="bg-red-900/50 border border-red-700 rounded-lg p-3 flex items-center justify-between">
              <span className="text-sm text-red-300">{store.error}</span>
              <button onClick={store.clearError} className="text-red-400 hover:text-red-300 text-sm">Dismiss</button>
            </div>
          )}

          <fieldset disabled={store.discoursing} className="space-y-6 min-w-0">
          <section>
            <label htmlFor="topic-input" className="block text-2xl font-semibold mb-2">
              What are you thinking about?
            </label>
            <p className="text-slate-400 mb-4">Ask a question or test an idea. Get contrasting perspectives and one best answer, then pick a thinker to go deeper.</p>
            <div className="flex flex-col sm:flex-row gap-3 items-start">
              <textarea
                id="topic-input"
                value={store.topic}
                onChange={(e) => store.setTopic(e.target.value)}
                placeholder="e.g., Is decentralized decision-making better for tech organizations?"
                rows={3}
                className="w-full sm:flex-1 bg-slate-800 border border-slate-600 rounded-xl px-4 py-3 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none text-base"
              />
              <button
                onClick={handleStart}
                disabled={store.discoursing || store.loading || !store.topic.trim() || (store.mode === "custom" && store.selectedIds.length < 2)}
                className="px-6 py-3 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/25 whitespace-nowrap self-end"
              >
                {store.discoursing ? "Debating..." : "Ask the thinkers"}
              </button>
            </div>
            <label className="mt-4 flex gap-2 items-center text-sm">
              <input type="checkbox" checked={store.inviteQuestions} onChange={e => store.setInviteQuestions(e.target.checked)} />
              Let thinkers pause to ask me for context before they answer
            </label>
            {store.discoursing && <p role="status" className="mt-4 text-indigo-300">The thinkers are weighing different views. Your discussion will open when ready.</p>}
          </section>

          <details className="space-y-5">
          <summary className="cursor-pointer text-indigo-300">Choose your thinkers (optional) · {store.mode}</summary>
          <section>
            <h2 className="text-sm font-semibold text-slate-300 mb-3">Choose your engagement mode</h2>
            <ModeSelector mode={store.mode} onSelect={store.setMode} />
          </section>

          {/* Step 3: Thinker selection (for pair/custom modes) */}
          {store.mode !== "council" && (
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-300">
                  {store.mode === "pair"
                    ? "Select up to 2 thinkers (or let the system choose)"
                    : "Select 2–6 thinkers for your panel"}
                </h2>
                {store.selectedIds.length > 0 && (
                  <span className="text-xs text-indigo-400">
                    {store.selectedIds.length} selected
                  </span>
                )}
              </div>
              {store.loading ? (
                <div className="text-center py-8 text-slate-500">Loading thinkers...</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {store.thinkers.map((t, i) => (
                    <ThinkerCard
                      key={t.id}
                      thinker={t}
                      index={i}
                      selected={store.selectedIds.includes(t.id)}
                      onToggle={store.toggleThinker}
                      autoSuggested={store.mode === "pair" && t.id === store.autoOpponentId}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {store.mode === "council" && (
            <section>
              <p className="text-sm text-slate-400 mb-3">
                All {store.thinkers.length} thinkers will participate in the discourse.
              </p>
              <div className="flex items-center gap-3">
                <label htmlFor="final-reporter" className="text-sm text-slate-300 whitespace-nowrap">
                  Last speaker:
                </label>
                <select
                  id="final-reporter"
                  value={store.finalReporterId}
                  onChange={(e) => store.setFinalReporter(e.target.value)}
                  className="bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  {store.thinkers.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
            </section>
          )}

          </details>
          </fieldset>
        </main>

        <SessionDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          sessions={store.sessions}
          activeSessionId={store.activeSessionId}
          onLoad={(id) => { store.loadSession(id); setView("discourse"); }}
          onDelete={(id) => {
            store.deleteSession(id);
            if (id === store.activeSessionId) handleBack();
          }}
          onNew={() => { store.newSession(); setDrawerOpen(false); }}
          onExport={handleExport}
        />
      </div>
    );
  }

  // ---- DISCOURSE VIEW ----
  return (
    <div className="h-dvh flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-700 bg-slate-900 px-4 py-3 flex flex-wrap items-center gap-2">
        <button
          disabled={store.discoursing}
          onClick={handleBack}
          className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 transition-colors"
          aria-label="Back to home"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="min-w-32 flex-1">
          <h1 className="text-lg font-semibold text-slate-100 truncate">{store.topic}</h1>
          <p className="text-xs text-slate-400">{store.mode} · {store.turns.length} turns</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={() => store.requestSynthesis()}
            disabled={store.discoursing || !!store.pending || store.turns.length === 0}
            className="px-3 py-1.5 text-sm rounded-lg bg-amber-700 text-amber-100 hover:bg-amber-600 transition-colors disabled:opacity-50"
          >
            Refresh answer
          </button>
          <button
            onClick={() => store.saveSession()}
            className="px-3 py-1.5 text-sm rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors"
          >
            Save
          </button>
          <button
            disabled={store.discoursing}
            onClick={() => setDrawerOpen(true)}
            className="px-3 py-1.5 text-sm rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors"
          >
            Sessions
          </button>
        </div>
      </header>

      {/* Error */}
      {store.error && (
        <div className="bg-red-900/50 border-b border-red-700 px-4 py-2 flex items-center justify-between">
          <span className="text-sm text-red-300">{store.error}</span>
          <button onClick={store.clearError} className="text-red-400 hover:text-red-300 text-sm">Dismiss</button>
        </div>
      )}

      {/* Main content area */}
      <div className="flex flex-1 overflow-hidden">
        <ThinkerSidebar thinkers={store.thinkers} activeThinkerIds={activeThinkerIds} />
        <div className="flex-1 min-w-0 flex flex-col">
          <DiscourseThread
            turns={store.turns}
            thinkers={store.thinkers}
            synthesis={store.synthesis}
            discoursing={store.discoursing}
          />
          <ActionBar />
          <InputBar
            key={store.activeSessionId}
            onSend={store.sendFollowUp}
            disabled={store.discoursing}
            placeholder={store.pending ? "Answer in your own words…" : "Ask a follow-up, add context or redirect…"}
          />
        </div>
      </div>

      <SessionDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        sessions={store.sessions}
        activeSessionId={store.activeSessionId}
        onLoad={(id) => { store.loadSession(id); }}
        onDelete={store.deleteSession}
        onNew={() => { store.newSession(); setView("home"); setDrawerOpen(false); }}
        onExport={handleExport}
      />
    </div>
  );
}
