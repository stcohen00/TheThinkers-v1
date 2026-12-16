import type { Session } from "../types";

interface SessionDrawerProps {
  open: boolean;
  onClose: () => void;
  sessions: Session[];
  activeSessionId: string | null;
  onLoad: (id: string) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
  onExport: (id: string) => void;
}

export function SessionDrawer({
  open,
  onClose,
  sessions,
  activeSessionId,
  onLoad,
  onDelete,
  onNew,
  onExport,
}: SessionDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      {/* Drawer */}
      <div className="relative ml-auto w-full max-w-md bg-slate-900 border-l border-slate-700 h-full overflow-y-auto">
        <div className="p-4 border-b border-slate-700 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-100">Sessions</h2>
          <div className="flex gap-2">
            <button
              onClick={onNew}
              className="px-3 py-1.5 text-sm rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition-colors"
            >
              + New
            </button>
            <button
              onClick={onClose}
              aria-label="Close sessions drawer"
              className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {sessions.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            <p>No saved sessions yet.</p>
            <p className="text-sm mt-1">Start a discourse to create one.</p>
          </div>
        ) : (
          <div role="listbox" className="p-2 space-y-1">
            {sessions.map((s) => (
              <div
                key={s.id}
                role="option"
                aria-selected={s.id === activeSessionId}
                className={`p-3 rounded-lg border transition-colors ${
                  s.id === activeSessionId
                    ? "border-indigo-500 bg-indigo-950/40"
                    : "border-slate-700 bg-slate-800 hover:bg-slate-750"
                }`}
              >
                <button
                  onClick={() => { onLoad(s.id); onClose(); }}
                  className="w-full text-left"
                >
                  <div className="font-medium text-sm text-slate-200 truncate">
                    {s.name || s.topic.slice(0, 60)}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {s.mode} · {s.turns.length} turns · {new Date(s.updatedAt).toLocaleDateString()}
                  </div>
                </button>
                <div className="flex gap-1 mt-2">
                  <button
                    onClick={() => onExport(s.id)}
                    className="text-xs px-2 py-1 rounded bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors"
                  >
                    Export
                  </button>
                  <button
                    onClick={() => {
                      if (confirm("Delete this session?")) onDelete(s.id);
                    }}
                    className="text-xs px-2 py-1 rounded bg-red-900/50 text-red-300 hover:bg-red-900 transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
