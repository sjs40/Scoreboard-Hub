import { useQuery } from "@tanstack/react-query";
import { fetchPlayByPlay } from "@/api/gameDetail";
import { buildDeepDive } from "@/lib/deepDive";
import type { GameBoxscore } from "@/types";
import type { GameDeepDive } from "@/lib/deepDive";

/**
 * Fetches play-by-play data and runs the full deep-dive analytics engine.
 * Shares the play-by-play network call with useGameInterpretation via browser
 * cache deduplication. Only active for final/live games.
 */
export function useDeepDive(boxscore: GameBoxscore | undefined) {
  return useQuery<GameDeepDive | null, Error>({
    queryKey: ["deepDive", boxscore?.gamePk],
    queryFn: async () => {
      if (!boxscore) return null;
      if (boxscore.status === "scheduled") return null;

      const innings = boxscore.linescore?.innings ?? [];
      const plays = await fetchPlayByPlay(boxscore.gamePk).catch(() => []);

      return buildDeepDive({
        away: boxscore.away,
        home: boxscore.home,
        innings,
        plays,
      });
    },
    enabled: !!boxscore && boxscore.status !== "scheduled",
    staleTime: 5 * 60_000,
    retry: 1,
  });
}
