import { STANDINGS, StandingsEntry } from "@/data/mockData";

function DivisionTable({
  division,
}: {
  division: { name: string; teams: StandingsEntry[] };
}) {
  return (
    <div className="mb-5 rounded-xl overflow-hidden border border-gray-700/50 bg-gray-800/60">
      <div className="px-4 py-3 bg-gray-800 border-b border-gray-700/50">
        <h2 className="text-sm font-bold text-gray-300 tracking-wide uppercase">
          {division.name}
        </h2>
      </div>
      <div>
        <div className="flex items-center px-4 py-2 border-b border-gray-700/30">
          <span className="flex-1 text-xs text-gray-500 font-medium">TEAM</span>
          <span className="w-8 text-center text-xs text-gray-500 font-medium">W</span>
          <span className="w-8 text-center text-xs text-gray-500 font-medium">L</span>
          <span className="w-10 text-center text-xs text-gray-500 font-medium">GB</span>
        </div>
        {division.teams.map((entry, idx) => (
          <div
            key={entry.abbr}
            className={`flex items-center px-4 py-3 ${
              idx < division.teams.length - 1
                ? "border-b border-gray-700/20"
                : ""
            }`}
          >
            <div className="flex-1 flex items-center gap-2.5 min-w-0">
              <span className="text-xs text-gray-600 w-4">{idx + 1}</span>
              <div className="min-w-0">
                <span className="text-sm font-semibold text-white">{entry.abbr}</span>
                <span className="ml-2 text-xs text-gray-500 truncate hidden sm:inline">
                  {entry.team}
                </span>
              </div>
            </div>
            <span className="w-8 text-center text-sm font-medium text-white">
              {entry.wins}
            </span>
            <span className="w-8 text-center text-sm font-medium text-gray-400">
              {entry.losses}
            </span>
            <span className="w-10 text-center text-sm text-gray-400">
              {entry.gamesBack === "-" ? (
                <span className="font-medium text-white">—</span>
              ) : (
                entry.gamesBack
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StandingsScreen() {
  return (
    <div className="px-4 pb-6">
      <div className="pt-5 pb-4">
        <h1 className="text-2xl font-bold text-white">Standings</h1>
        <p className="text-sm text-gray-500 mt-0.5">2025 MLB Season</p>
      </div>
      {STANDINGS.map((division) => (
        <DivisionTable key={division.name} division={division} />
      ))}
    </div>
  );
}
