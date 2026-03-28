import type { TeamComparison, TeamComparisonRow } from "@/lib/gameOverview";

interface StatRowProps {
  label: string;
  away: string | number;
  home: string | number;
  higherIsBetter?: boolean;    // true = higher value is green; false = lower is green
  awayWins?: boolean;          // explicit override when computed
}

function StatRow({ label, away, home, higherIsBetter = true }: StatRowProps) {
  const awayNum = parseFloat(String(away).split("-")[0]);
  const homeNum = parseFloat(String(home).split("-")[0]);
  const awayBetter = higherIsBetter ? awayNum > homeNum : awayNum < homeNum;
  const homeBetter = higherIsBetter ? homeNum > awayNum : homeNum < awayNum;
  const tied      = awayNum === homeNum;

  return (
    <div className="flex items-center py-1.5 border-b border-gray-700/15 last:border-0">
      {/* Away value */}
      <span
        className={`w-14 text-right text-[12px] font-semibold tabular-nums ${
          !tied && awayBetter ? "text-white" : "text-gray-500"
        }`}
      >
        {away}
      </span>

      {/* Center label */}
      <span className="flex-1 text-center text-[10px] text-gray-600 mx-2">{label}</span>

      {/* Home value */}
      <span
        className={`w-14 text-left text-[12px] font-semibold tabular-nums ${
          !tied && homeBetter ? "text-white" : "text-gray-500"
        }`}
      >
        {home}
      </span>
    </div>
  );
}

export function TeamComparisonCard({ comparison }: { comparison: TeamComparison }) {
  const { away, home, insight } = comparison;

  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-700/40 flex items-center justify-between">
        <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
          Team Comparison
        </h3>
      </div>

      <div className="px-4 pt-2 pb-1">
        {/* Team labels */}
        <div className="flex items-center mb-1">
          <span className="w-14 text-right text-[11px] font-bold text-gray-400">{away.abbr}</span>
          <div className="flex-1 mx-2" />
          <span className="w-14 text-left text-[11px] font-bold text-gray-400">{home.abbr}</span>
        </div>

        {/* Stat rows */}
        <StatRow label="Runs"   away={away.runs}   home={home.runs}   />
        <StatRow label="Hits"   away={away.hits}   home={home.hits}   />
        <StatRow label="HR"     away={away.homeRuns}  home={home.homeRuns}  />
        <StatRow label="BB"     away={away.walks}  home={home.walks}  />
        <StatRow label="K"      away={away.strikeOuts} home={home.strikeOuts} higherIsBetter={false} />
        <StatRow label="LOB"    away={away.lob}    home={home.lob}    higherIsBetter={false} />
        <StatRow label="RISP"   away={away.risp}   home={home.risp}   />
        <StatRow label="Errors" away={away.errors}  home={home.errors}  higherIsBetter={false} />
      </div>

      {/* Insight footer */}
      <div className="px-4 pb-3 pt-1.5 border-t border-gray-700/20">
        <p className="text-[11px] text-gray-500 leading-snug">{insight}</p>
      </div>
    </div>
  );
}
