import { useQuery } from "@tanstack/react-query";
import { fetchMultipleBoxscores } from "@/api/gameDetail";
import { selectSpotlightPlayers } from "@/utils/spotlight";
import type { Game, SpotlightPlayer } from "@/types";

/**
 * Selects completed games from today, falls back to yesterday if none found.
 * Fetches their boxscores and returns spotlight player selections.
 */
async function computeSpotlight(
  todayGames: Game[],
  yesterdayGames: Game[]
): Promise<SpotlightPlayer[]> {
  const completedToday = todayGames.filter((g) => g.status === "final");
  const source = completedToday.length > 0 ? completedToday : yesterdayGames;
  const gamePks = source.slice(0, 6).map((g) => g.id);

  if (gamePks.length === 0) return [];

  const boxscores = await fetchMultipleBoxscores(gamePks);
  return selectSpotlightPlayers(boxscores);
}

export function useSpotlight(todayGames: Game[] | undefined, yesterdayGames: Game[] | undefined) {
  const today = todayGames ?? [];
  const yesterday = yesterdayGames ?? [];

  return useQuery<SpotlightPlayer[], Error>({
    queryKey: ["spotlight", today.map((g) => g.id).join(",")],
    queryFn: () => computeSpotlight(today, yesterday),
    enabled: todayGames !== undefined || yesterdayGames !== undefined,
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
    retry: 1,
  });
}
