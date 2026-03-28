import { Game } from "@/data/mockData";

interface GameCardProps {
  game: Game;
  isFavorite: boolean;
}

function StatusBadge({ status }: { status: Game["status"] }) {
  if (status === "live") {
    return (
      <span className="flex items-center gap-1.5 text-xs font-semibold text-green-400">
        <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
        LIVE
      </span>
    );
  }
  if (status === "final") {
    return <span className="text-xs font-medium text-gray-500">FINAL</span>;
  }
  return <span className="text-xs font-medium text-gray-400">SCHEDULED</span>;
}

export function GameCard({ game, isFavorite }: GameCardProps) {
  const isLive = game.status === "live";
  const isFinal = game.status === "final";
  const hasScore = game.awayScore !== undefined && game.homeScore !== undefined;

  return (
    <div
      className={`rounded-xl p-4 mb-3 border transition-colors ${
        isFavorite
          ? "bg-gray-800 border-blue-500/40"
          : "bg-gray-800/60 border-gray-700/50"
      }`}
    >
      {isFavorite && (
        <div className="flex items-center gap-1 mb-2">
          <span className="text-blue-400 text-xs font-medium">★ Favorite</span>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base font-bold text-white tracking-wide w-10 shrink-0">
                {game.awayTeamAbbr}
              </span>
              <span className="text-sm text-gray-400 truncate hidden sm:block">
                {game.awayTeam}
              </span>
            </div>
            {hasScore ? (
              <span
                className={`text-xl font-bold tabular-nums ${
                  isFinal && game.awayScore! < game.homeScore!
                    ? "text-gray-500"
                    : "text-white"
                }`}
              >
                {game.awayScore}
              </span>
            ) : (
              <span className="text-sm text-gray-500">{game.startTime}</span>
            )}
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base font-bold text-white tracking-wide w-10 shrink-0">
                {game.homeTeamAbbr}
              </span>
              <span className="text-sm text-gray-400 truncate hidden sm:block">
                {game.homeTeam}
              </span>
            </div>
            {hasScore ? (
              <span
                className={`text-xl font-bold tabular-nums ${
                  isFinal && game.homeScore! < game.awayScore!
                    ? "text-gray-500"
                    : "text-white"
                }`}
              >
                {game.homeScore}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-gray-700/50 flex items-center justify-between">
        <StatusBadge status={game.status} />
        {isLive && game.inning && (
          <span className="text-xs text-gray-400">{game.inning}</span>
        )}
        {isFinal && (
          <span className="text-xs text-gray-500">{game.startTime}</span>
        )}
      </div>
    </div>
  );
}
