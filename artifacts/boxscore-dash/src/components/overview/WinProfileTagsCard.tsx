import type { WinProfileResult, WinProfileTag } from "@/lib/gameOverview";

const TAG_COLORS: Record<WinProfileTag, string> = {
  "Timely Hitting":    "bg-green-500/15 text-green-400 border border-green-500/20",
  "Power Driven":      "bg-orange-500/15 text-orange-400 border border-orange-500/20",
  "Starter Dominance": "bg-purple-500/15 text-purple-400 border border-purple-500/20",
  "Bullpen Win":       "bg-teal-500/15 text-teal-400 border border-teal-500/20",
  "Opponent Mistakes": "bg-red-500/15 text-red-400 border border-red-500/20",
  "Late Execution":    "bg-blue-500/15 text-blue-400 border border-blue-500/20",
  "Efficient Scoring": "bg-sky-500/15 text-sky-400 border border-sky-500/20",
  "Grinding Win":      "bg-gray-600/25 text-gray-400 border border-gray-600/30",
};

export function WinProfileTagsCard({ result }: { result: WinProfileResult }) {
  const { winnerTags, loserTags, winner } = result;
  if (winnerTags.length === 0) return null;

  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-700/40">
        <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
          Win Profile
        </h3>
      </div>
      <div className="px-4 py-3">
        {/* Winner tags */}
        <div className="flex items-center gap-2 flex-wrap mb-1.5">
          {winner && (
            <span className="text-[11px] font-bold text-white shrink-0 mr-0.5">
              {winner.abbr}
            </span>
          )}
          {winnerTags.map((tag) => (
            <span
              key={tag}
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg ${TAG_COLORS[tag] ?? "bg-gray-700/50 text-gray-400"}`}
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Loser tags — only if strong signal */}
        {loserTags.length > 0 && result.loser && (
          <div className="flex items-center gap-2 flex-wrap mt-1.5 pt-1.5 border-t border-gray-700/25">
            <span className="text-[11px] font-bold text-gray-600 shrink-0 mr-0.5">
              {result.loser.abbr}
            </span>
            {loserTags.map((tag) => (
              <span
                key={tag}
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg ${TAG_COLORS[tag] ?? "bg-gray-700/50 text-gray-400"}`}
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
