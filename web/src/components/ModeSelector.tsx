import type { EngagementMode } from "../types";

interface ModeSelectorProps {
  mode: EngagementMode;
  onSelect: (mode: EngagementMode) => void;
}

const MODES: { value: EngagementMode; label: string; desc: string }[] = [
  { value: "pair", label: "Opposing Pair", desc: "Two thinkers, maximum tension" },
  { value: "council", label: "Full Council", desc: "All thinkers weigh in" },
  { value: "custom", label: "Custom Panel", desc: "Pick 2–6 thinkers" },
];

export function ModeSelector({ mode, onSelect }: ModeSelectorProps) {
  return (
    <div role="radiogroup" aria-label="Engagement mode" className="flex gap-3">
      {MODES.map((m) => (
        <button
          key={m.value}
          role="radio"
          aria-checked={mode === m.value}
          onClick={() => onSelect(m.value)}
          className={`
            flex-1 p-3 rounded-lg border-2 transition-all text-left
            ${mode === m.value
              ? "border-indigo-400 bg-indigo-950/50"
              : "border-slate-600 bg-slate-800 hover:border-slate-500"}
          `}
        >
          <div className="font-semibold text-sm text-slate-100">{m.label}</div>
          <div className="text-xs text-slate-400 mt-1">{m.desc}</div>
        </button>
      ))}
    </div>
  );
}
