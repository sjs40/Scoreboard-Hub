import type { GameSummaryStrip } from "@/lib/gameOverview";

const FEEL_BADGE: Record<string, string> = {
  "Thriller":             "bg-orange-500/20 text-orange-400 border-orange-500/25",
  "Tight Game":           "bg-blue-500/15 text-blue-400 border-blue-500/20",
  "Competitive":          "bg-gray-600/25 text-gray-300 border-gray-600/30",
  "Mostly Controlled":    "bg-gray-700/30 text-gray-500 border-gray-700/40",
  "Not Really a Contest": "bg-gray-800/50 text-gray-600 border-gray-700/30",
};

export function GameSummaryStripCard({ strip }: { strip: GameSummaryStrip }) {
  const badgeClass =
    FEEL_BADGE[strip.feelLabel] ??
    "bg-gray-700/30 text-gray-500 border-gray-700/40";

  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <div className="px-4 pt-3.5 pb-3">
        {/* Row 1: feel badge */}
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[10px] font-bold text-gray-600 uppercase tracking-widest">
            Game Summary
          </span>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badgeClass}`}
          >
            {strip.feelLabel}
          </span>
        </div>

        {/* Key stat — main headline */}
        <p className="text-[15px] font-bold text-white leading-snug mb-1.5">
          {strip.keyStat}
        </p>

        {/* Key takeaway */}
        <p className="text-[12px] text-gray-500 leading-snug">
          {strip.keyTakeaway}
        </p>
      </div>
    </div>
  );
}
