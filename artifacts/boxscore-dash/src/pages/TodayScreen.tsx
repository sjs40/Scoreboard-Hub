import { GameCard } from "@/components/GameCard";
import { TODAY_GAMES, Game } from "@/data/mockData";

interface TodayScreenProps {
  favorites: string[];
}

function sortGames(games: Game[]): Game[] {
  const order = { live: 0, scheduled: 1, final: 2 };
  return [...games].sort((a, b) => order[a.status] - order[b.status]);
}

export function TodayScreen({ favorites }: TodayScreenProps) {
  const sorted = sortGames(TODAY_GAMES);
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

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

      {sorted.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p className="text-lg">No games today</p>
        </div>
      ) : (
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
