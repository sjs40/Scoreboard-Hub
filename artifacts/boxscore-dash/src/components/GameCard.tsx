import type { Game } from "@/types";

interface GameCardProps {
  game: Game;
  isFavorite: boolean;
  isCloseLate?: boolean;
  onClick?: () => void;
}

function StatusBadge({
  status,
  isCloseLate,
}: {
  status: Game["status"];
  isCloseLate?: boolean;
}) {
  if (status === "live") {
    return (
      <span className="flex items-center gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold tracking-widest text-green-400 uppercase">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
          Live
        </span>
        {isCloseLate && (
          <span className="px-1.5 py-0.5 rounded-md bg-orange-500/20 border border-orange-500/30 text-[10px] font-bold text-orange-400 uppercase tracking-wide">
            Close Late
          </span>
        )}
      </span>
    );
  }
  if (status === "final") {
    return (
      <span className="text-xs font-medium tracking-widest text-gray-500 uppercase">
        Final
      </span>
    );
  }
  return (
    <span className="text-xs font-medium tracking-widest text-gray-500 uppercase">
      Scheduled
    </span>
  );
}

export function GameCard({ game, isFavorite, isCloseLate, onClick }: GameCardProps) {
  const isLive = game.status === "live";
  const isFinal = game.status === "final";
  const hasScore = game.awayScore !== undefined && game.homeScore !== undefined;

  return (
    <div
      onClick={onClick}
      className={`rounded-2xl mb-3 border overflow-hidden ${onClick ? "cursor-pointer active:scale-[0.99] transition-transform" : ""} ${
        isCloseLate
          ? "bg-gray-800 border-orange-500/25 border-l-2 border-l-orange-500/60"
          : isFavorite
          ? "bg-gray-800 border-blue-500/30"
          : "bg-gray-800/70 border-gray-700/40"
      } ${isLive && !isCloseLate ? "border-l-2 border-l-green-500/60" : ""}`}
    >
      {(isFavorite || isCloseLate) && (
        <div className="px-4 pt-3 pb-0 flex items-center gap-2">
          {isFavorite && (
            <span className="text-blue-400 text-[10px] font-bold tracking-widest uppercase">
              ★ Favorite
            </span>
          )}
        </div>
      )}

      <div
        className={`px-4 ${isFavorite || isCloseLate ? "pt-2.5 pb-4" : "pt-4 pb-4"}`}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[15px] font-bold text-white tracking-wider w-11 shrink-0">
              {game.awayTeamAbbr}
            </span>
            <span className="text-sm text-gray-400 truncate">{game.awayTeam}</span>
          </div>
          {hasScore ? (
            <span
              className={`text-2xl font-bold tabular-nums leading-none ${
                isFinal && game.awayScore! < game.homeScore!
                  ? "text-gray-600"
                  : "text-white"
              }`}
            >
              {game.awayScore}
            </span>
          ) : (
            <span className="text-sm font-medium text-gray-400">
              {game.startTime}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[15px] font-bold text-white tracking-wider w-11 shrink-0">
              {game.homeTeamAbbr}
            </span>
            <span className="text-sm text-gray-400 truncate">{game.homeTeam}</span>
          </div>
          {hasScore ? (
            <span
              className={`text-2xl font-bold tabular-nums leading-none ${
                isFinal && game.homeScore! < game.awayScore!
                  ? "text-gray-600"
                  : "text-white"
              }`}
            >
              {game.homeScore}
            </span>
          ) : null}
        </div>
      </div>

      <div className="px-4 py-2.5 border-t border-gray-700/40 flex items-center justify-between bg-gray-900/30">
        <StatusBadge status={game.status} isCloseLate={isCloseLate} />
        {isLive && game.inning && (
          <span className="text-xs font-medium text-gray-400">{game.inning}</span>
        )}
        {isFinal && (
          <span className="text-xs text-gray-600">{game.startTime}</span>
        )}
      </div>
    </div>
  );
}
