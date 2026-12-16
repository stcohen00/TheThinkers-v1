import type { Thinker } from "../types";

const COLORS = [
  "bg-indigo-600", "bg-emerald-600", "bg-amber-600", "bg-rose-600",
  "bg-cyan-600", "bg-purple-600", "bg-pink-600", "bg-teal-600",
  "bg-orange-600", "bg-lime-600", "bg-sky-600", "bg-fuchsia-600",
  "bg-red-600", "bg-violet-600", "bg-blue-600", "bg-green-600",
];

export function getColor(index: number): string {
  return COLORS[index % COLORS.length];
}

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

interface ThinkerCardProps {
  thinker: Thinker;
  index: number;
  selected: boolean;
  onToggle: (id: string) => void;
  disabled?: boolean;
  autoSuggested?: boolean;
}

export function ThinkerCard({ thinker, index, selected, onToggle, disabled, autoSuggested }: ThinkerCardProps) {
  return (
    <button
      onClick={() => onToggle(thinker.id)}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={`${thinker.name}${thinker.era ? `, ${thinker.era}` : ""}. ${thinker.tagline ?? ""}${autoSuggested ? ". Suggested opponent" : ""}`}
      className={`
        w-full text-left p-4 rounded-xl border-2 transition-all duration-200
        ${selected && autoSuggested
          ? "border-amber-400 bg-amber-950/30 shadow-lg shadow-amber-500/20"
          : selected
            ? "border-indigo-400 bg-indigo-950/50 shadow-lg shadow-indigo-500/20"
            : "border-slate-600 bg-slate-800 hover:border-slate-500 hover:bg-slate-750"}
        ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
      `}
    >
      <div className="flex items-center gap-3 mb-2">
        <div className={`w-10 h-10 rounded-full ${getColor(index)} flex items-center justify-center text-sm font-bold text-white shrink-0`}>
          {getInitials(thinker.name)}
        </div>
        <div className="min-w-0">
          <div className="font-semibold text-slate-100 truncate">{thinker.name}</div>
          {thinker.era && <div className="text-xs text-slate-400">{thinker.era}</div>}
        </div>
        {selected && (
          <div className={`ml-auto shrink-0 w-5 h-5 rounded-full ${autoSuggested ? "bg-amber-500" : "bg-indigo-500"} flex items-center justify-center`}>
            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
        )}
      </div>
      {autoSuggested && selected && (
        <p className="text-xs text-amber-400 mb-1">Suggested opponent — click another to override</p>
      )}
      {thinker.tagline && (
        <p className="text-sm text-slate-400 italic mb-1">"{thinker.tagline}"</p>
      )}
      <div className="flex flex-wrap gap-1 mt-2">
        {thinker.domain.map((d) => (
          <span key={d} className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">{d}</span>
        ))}
      </div>
    </button>
  );
}
