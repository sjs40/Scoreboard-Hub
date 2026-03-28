import { STANDINGS, StandingsEntry } from "@/data/mockData";

function DivisionTable({
  division,
}: {
  division: { name: string; teams: StandingsEntry[] };
}) {
  return (
    <div className="mb-4 rounded-2xl overflow-hidden border border-gray-700/40 bg-gray-800/70">
      <div className="px-4 py-3 border-b border-gray-700/40 flex items-center justify-between">
        <h2 className="text-xs font-bold text-gray-400 tracking-widest uppercase">
          {division.name}
        </h2>
        <div className="flex gap-4 pr-1">
          <span className="w-6 text-center text-[10px] font-bold text-gray-600 uppercase tracking-wide">W</span>
          <span className="w-6 text-center text-[10px] font-bold text-gray-600 uppercase tracking-wide">L</span>
          <span className="w-8 text-center text-[10px] font-bold text-gray-600 uppercase tracking-wide">GB</span>
        </div>
      </div>
      <div>
        {division.teams.map((entry, idx) => (
          <div
            key={entry.abbr}
            className={`flex items-center px-4 py-3 ${
              idx < division.teams.length - 1 ? "border-b border-gray-700/25" : ""
            } ${idx === 0 ? "bg-gray-800/40" : ""}`}
          >
            <div className="flex-1 flex items-center gap-3 min-w-0">
              <span className={`text-[11px] w-4 text-right shrink-0 ${idx === 0 ? "text-gray-500" : "text-gray-700"}`}>
                {idx + 1}
              </span>
              <div className="min-w-0 flex items-baseline gap-2">
                <span className={`text-[15px] font-bold tracking-wide ${idx === 0 ? "text-white" : "text-gray-300"}`}>
                  {entry.abbr}
                </span>
                <span className="text-xs text-gray-600 truncate">
                  {entry.team}
                </span>
              </div>
            </div>
            <div className="flex gap-4 pr-1 shrink-0">
              <span className={`w-6 text-center text-sm font-semibold tabular-nums ${idx === 0 ? "text-white" : "text-gray-300"}`}>
                {entry.wins}
              </span>
              <span className="w-6 text-center text-sm text-gray-500 tabular-nums">
                {entry.losses}
              </span>
              <span className="w-8 text-center text-sm text-gray-500 tabular-nums">
                {entry.gamesBack === "-" ? (
                  <span className="font-bold text-blue-400/70">—</span>
                ) : (
                  entry.gamesBack
                )}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StandingsScreen() {
  return (
    <div className="px-4 pb-6">
      <div className="pt-6 pb-5">
        <h1 className="text-[28px] font-bold text-white tracking-tight">Standings</h1>
        <p className="text-sm text-gray-500 mt-0.5">2025 MLB Season</p>
      </div>
      {STANDINGS.map((division) => (
        <DivisionTable key={division.name} division={division} />
      ))}
    </div>
  );
}
