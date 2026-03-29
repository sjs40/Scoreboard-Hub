import type { GameSummaryStrip } from "@/lib/gameOverview";
import type { GameFeelResult } from "@/utils/gameInterpretation";

const FEEL_BADGE: Record<string, string> = {
  "Thriller":             "bg-orange-500/20 text-orange-400 border-orange-500/25",
  "Tight Game":           "bg-blue-500/15 text-blue-400 border-blue-500/20",
  "Competitive":          "bg-gray-600/25 text-gray-300 border-gray-600/30",
  "Mostly Controlled":    "bg-gray-700/30 text-gray-500 border-gray-700/40",
  "Not Really a Contest": "bg-gray-800/50 text-gray-600 border-gray-700/30",
};

const FLAG_CHIP: Record<string, string> = {
  "Late Pressure":           "bg-red-500/15 text-red-400 border border-red-500/20",
  "Closer Than Final Score": "bg-purple-500/15 text-purple-400 border border-purple-500/20",
  "Closer Score Than Game":  "bg-gray-600/25 text-gray-400 border border-gray-600/30",
};

const TENSION_BAR: (score: number) => string = (score) =>
  score >= 75 ? "bg-orange-500" :
  score >= 55 ? "bg-blue-500"   :
  score >= 35 ? "bg-gray-500"   : "bg-gray-700";

interface GameSummaryStripCardProps {
  strip: GameSummaryStrip;
  /** When present, folds flags + tension bar into this card and replaces the separate GameFeelCard. */
  feel?: GameFeelResult;
}

export function GameSummaryStripCard({ strip, feel }: GameSummaryStripCardProps) {
  const badgeClass =
    FEEL_BADGE[strip.feelLabel] ??
    "bg-gray-700/30 text-gray-500 border-gray-700/40";

  const flags = feel?.supportingFlags ?? [];
  const tensionScore = feel?.tensionScore ?? 0;

  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <div className="px-4 pt-3.5 pb-3">
        {/* Row 1: label + feel badge */}
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[10px] font-bold text-gray-600 uppercase tracking-widest">
            Game Summary
          </span>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badgeClass}`}>
            {strip.feelLabel}
          </span>
        </div>

        {/* Key stat — main headline */}
        <p className="text-[15px] font-bold text-white leading-snug mb-1.5">
          {strip.keyStat}
        </p>

        {/* Key takeaway */}
        <p className="text-[12px] text-gray-500 leading-snug mb-2">
          {strip.keyTakeaway}
        </p>

        {/* Supporting flags (from GameFeel) */}
        {flags.length > 0 && (
          <div className="flex gap-1.5 flex-wrap mb-2.5">
            {flags.map((flag) => (
              <span
                key={flag}
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${FLAG_CHIP[flag] ?? "bg-gray-700/50 text-gray-400"}`}
              >
                {flag}
              </span>
            ))}
          </div>
        )}

        {/* Tension bar — only when feel data is available */}
        {feel && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] text-gray-700 uppercase tracking-widest">Tension</span>
            </div>
            <div className="h-1 rounded-full bg-gray-700/60 overflow-hidden">
              <div
                className={`h-full rounded-full ${TENSION_BAR(tensionScore)}`}
                style={{ width: `${tensionScore}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
