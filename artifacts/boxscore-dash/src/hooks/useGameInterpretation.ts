import { useQuery } from "@tanstack/react-query";
import { fetchPlayByPlay } from "@/api/gameDetail";
import { fetchAllTeamRecentForm } from "@/api/teamRecentForm";
import { interpretGame } from "@/utils/gameInterpretation";
import type { GameBoxscore } from "@/types";
import type { GameInterpretation } from "@/utils/gameInterpretation";

/**
 * Fetches play-by-play data and runs the full game interpretation engine.
 * Only active for final or live games (scheduled games return null).
 * Play-by-play failure degrades gracefully (interpretGame still runs, turning
 * point returns null). Recent form fetch failure is also silent — context
 * is optional and "why it mattered" simply omits form-dependent tags.
 */
export function useGameInterpretation(boxscore: GameBoxscore | undefined) {
  return useQuery<GameInterpretation | null, Error>({
    queryKey: ["gameInterpretation", boxscore?.gamePk],
    queryFn: async () => {
      if (!boxscore) return null;
      if (boxscore.status === "scheduled") return null;

      // Fetch play-by-play + cached recent form in parallel.
      // Both fallback silently — the engine handles empty arrays / undefined context.
      const [plays, allForm] = await Promise.all([
        fetchPlayByPlay(boxscore.gamePk),
        fetchAllTeamRecentForm().catch(() => []),
      ]);

      // Build per-team context from cached form data (fast — usually sessionStorage hit)
      const formMap = new Map(allForm.map((f) => [f.teamId, f]));
      const context = {
        awayRecentForm: formMap.get(boxscore.away.teamId),
        homeRecentForm: formMap.get(boxscore.home.teamId),
      };

      return interpretGame({ boxscore, plays, context });
    },
    enabled: !!boxscore && boxscore.status !== "scheduled",
    staleTime: 5 * 60_000,
    retry: 1,
  });
}
