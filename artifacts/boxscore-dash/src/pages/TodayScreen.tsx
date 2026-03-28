import { GameCard } from "@/components/GameCard";
import { useGames } from "@/hooks/useGames";
import type { Game } from "@/types";

interface TodayScreenProps {
  favorites: string[];
}

function sortGames(games: Game[]): Game[] {
  const order = { live: 0, scheduled: 1, final: 2 };
  return [...games].sort((a, b) => order[a.status] - order[b.status]);
}

function GameSkeleton() {
  return (
    <div className="rounded-2xl mb-3 border border-gray-700/40 bg-gray-800/70 overflow-hidden animate-pulse">
      <div className="px-4 pt-4 pb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-4 bg-gray-700 rounded" />
            <div className="w-32 h-3 bg-gray-700/60 rounded" />
          </div>
          <div className="w-8 h-4 bg-gray-700 rounded" />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-4 bg-gray-700 rounded" />
            <div className="w-28 h-3 bg-gray-700/60 rounded" />
          </div>
          <div className="w-8 h-4 bg-gray-700 rounded" />
        </div>
      </div>
      <div className="px-4 py-2.5 border-t border-gray-700/40 bg-gray-900/30">
        <div className="w-20 h-3 bg-gray-700 rounded" />
      </div>
    </div>
  );
}

export function TodayScreen({ favorites }: TodayScreenProps) {
  const { data: games, isLoading, isError, refetch } = useGames();

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "America/New_York",
  });

  const sorted = games ? sortGames(games) : [];
  const liveCount = sorted.filter((g) => g.status === "live").length;

  return (
    <div className="px-4 pb-6">
      <div className="pt-6 pb-5">
        <div className="flex items-baseline justify-between">
          <h1 className="text-[28px] font-bold text-white tracking-tight">Today</h1>
          {liveCount > 0 && (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-green-400">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              {liveCount} Live
            </span>
          )}
        </div>
        <p className="text-sm text-gray-500 mt-0.5">{today}</p>
      </div>

      {isLoading && (
        <div>
          {[...Array(6)].map((_, i) => <GameSkeleton key={i} />)}
        </div>
      )}

      {isError && (
        <div className="text-center py-16">
          <p className="text-gray-400 text-base mb-1">Couldn't load games</p>
          <p className="text-gray-600 text-sm mb-5">Check your connection and try again</p>
          <button
            onClick={() => refetch()}
            className="px-5 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-sm text-gray-300 active:opacity-70"
          >
            Retry
          </button>
        </div>
      )}

      {!isLoading && !isError && sorted.length === 0 && (
        <div className="text-center py-16 text-gray-500">
          <p className="text-lg">No games today</p>
        </div>
      )}

      {!isLoading && !isError && sorted.length > 0 && (
        <div>
          {sorted.map((game) => {
            const isFavorite =
              favorites.includes(game.awayTeam) ||
              favorites.includes(game.homeTeam);
            return (
              <GameCard key={game.id} game={game} isFavorite={isFavorite} />
            );
          })}
        </div>
      )}
    </div>
  );
}
