import type { DiscourseTurn, Thinker } from "../types";
import { getColor, getInitials } from "./ThinkerCard";
import { useRef, useEffect } from "react";

interface DiscourseThreadProps {
  turns: DiscourseTurn[];
  thinkers: Thinker[];
  synthesis: string | null;
  discoursing: boolean;
}

function speakText(text: string, index: number) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = 0.9 + (index % 3) * 0.1;
  utter.pitch = 0.8 + (index % 4) * 0.15;
  utter.lang = "en-US";
  window.speechSynthesis.speak(utter);
}

export function DiscourseThread({ turns, thinkers, synthesis, discoursing }: DiscourseThreadProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns.length, synthesis]);

  const thinkerIndex = (id: string) => thinkers.findIndex((t) => t.id === id);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4" aria-live="polite" aria-label="Discourse thread">
      {turns.map((turn, i) => {
        const idx = thinkerIndex(turn.thinkerId);
        const isUser = turn.thinkerId === "user";
        return (
          <div
            key={i}
            className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}
          >
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0 ${
                isUser ? "bg-slate-500" : getColor(idx >= 0 ? idx : i)
              }`}
            >
              {isUser ? "You" : getInitials(turn.thinkerName)}
            </div>
            <div
              className={`max-w-[75%] rounded-xl p-4 ${
                isUser
                  ? "bg-indigo-900/60 border border-indigo-700"
                  : "bg-slate-700/80 border border-slate-600"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-sm text-slate-200">
                  {turn.thinkerName}
                  {turn.phase && <span className="ml-2 text-xs font-normal text-indigo-300">{turn.phase}</span>}
                </span>
                {!isUser && (
                  <button
                    onClick={() => speakText(turn.content, idx)}
                    className="ml-2 p-1 rounded hover:bg-slate-600 transition-colors"
                    aria-label={`Read ${turn.thinkerName}'s response aloud`}
                    title="Read aloud"
                  >
                    <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072M17.95 6.05a8 8 0 010 11.9M11 5L6 9H2v6h4l5 4V5z" />
                    </svg>
                  </button>
                )}
              </div>
              <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                {turn.content}
                {turn.question && <strong className="block mt-2 text-indigo-200">Asked you: {turn.question}</strong>}
              </p>
            </div>
          </div>
        );
      })}

      {discoursing && (
        <div className="flex gap-3">
          <div className="w-10 h-10 rounded-full bg-slate-600 flex items-center justify-center animate-pulse">
            <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01" />
            </svg>
          </div>
          <div className="bg-slate-700/80 border border-slate-600 rounded-xl p-4 max-w-[75%]">
            <p className="text-sm text-slate-400 animate-pulse">The thinkers are deliberating...</p>
          </div>
        </div>
      )}

      {synthesis && (
        <div className="border-2 border-amber-600/50 bg-amber-950/30 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <svg className="w-5 h-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            <span className="font-semibold text-amber-300">Best answer from the debate</span>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{synthesis}</p>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
