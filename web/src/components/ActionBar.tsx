import { useStore } from "../store";

export function ActionBar() {
  const { turns, pending, targetId, setTarget, sendFollowUp, discoursing,
    inviteQuestions, setInviteQuestions } = useStore();
  const speakers = new Map(turns.filter(t => t.thinkerId !== "user").map(t => [t.thinkerId, t.thinkerName]));

  return (
    <fieldset disabled={discoursing} className="flex flex-wrap items-center gap-3 px-4 py-2 border-t border-slate-700 bg-slate-800 text-sm">
      {pending ? (
        <p role="status" className="flex-1 min-w-48 text-indigo-200">
          <strong>{pending.thinkerName} asks you:</strong> {pending.question}
        </p>
      ) : (
        <>
          <label>Ask
            <select value={targetId} onChange={e => setTarget(e.target.value)}
              className="ml-2 rounded-lg bg-slate-900 p-2 max-w-52">
              <option value="">All debaters</option>
              {[...speakers].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={inviteQuestions} onChange={e => setInviteQuestions(e.target.checked)} />
            Let them ask me
          </label>
        </>
      )}
      <button onClick={() => sendFollowUp()} className="ml-auto rounded-lg bg-indigo-600 px-3 py-2 hover:bg-indigo-500 disabled:opacity-50">
        {pending ? "Skip and finish" : targetId ? "Get their answer" : "Continue debate"}
      </button>
    </fieldset>
  );
}
