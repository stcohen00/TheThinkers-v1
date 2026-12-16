import type { Thinker } from "../types";
import { getColor, getInitials } from "./ThinkerCard";

interface ThinkerSidebarProps {
  thinkers: Thinker[];
  activeThinkerIds: string[];
}

export function ThinkerSidebar({ thinkers, activeThinkerIds }: ThinkerSidebarProps) {
  const active = thinkers.filter((t) => activeThinkerIds.includes(t.id));
  const bench = thinkers.filter((t) => !activeThinkerIds.includes(t.id));

  return (
    <div className="w-56 shrink-0 border-r border-slate-700 bg-slate-900 overflow-y-auto hidden lg:block">
      <div className="p-3">
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Active</h3>
        <div className="space-y-1">
          {active.map((t) => {
            const idx = thinkers.indexOf(t);
            return (
              <div key={t.id} className="flex items-center gap-2 p-2 rounded-lg bg-slate-800">
                <div className={`w-8 h-8 rounded-full ${getColor(idx)} flex items-center justify-center text-xs font-bold text-white`}>
                  {getInitials(t.name)}
                </div>
                <div className="min-w-0">
                  <div className="text-sm text-slate-200 truncate">{t.name}</div>
                  <div className="text-xs text-slate-500">{t.era}</div>
                </div>
                <div className="ml-auto w-2 h-2 rounded-full bg-green-500 shrink-0" />
              </div>
            );
          })}
        </div>
        {bench.length > 0 && (
          <>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mt-4 mb-2">Bench</h3>
            <div className="space-y-1">
              {bench.slice(0, 6).map((t) => {
                const idx = thinkers.indexOf(t);
                return (
                  <div key={t.id} className="flex items-center gap-2 p-2 rounded-lg opacity-50">
                    <div className={`w-8 h-8 rounded-full ${getColor(idx)} flex items-center justify-center text-xs font-bold text-white`}>
                      {getInitials(t.name)}
                    </div>
                    <div className="text-sm text-slate-400 truncate">{t.name}</div>
                  </div>
                );
              })}
              {bench.length > 6 && (
                <div className="text-xs text-slate-500 pl-2">+{bench.length - 6} more</div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
