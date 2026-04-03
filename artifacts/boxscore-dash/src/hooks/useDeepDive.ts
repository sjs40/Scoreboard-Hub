import { useQuery } from "@tanstack/react-query";
import { fetchPlayByPlay } from "@/api/gameDetail";
import { fetchGameHighlights, matchMissedOpportunitiesToHighlights } from "@/api/scoringPlays";
import { buildDeepDive } from "@/lib/deepDive";
import type { GameBoxscore } from "@/types";
import type { GameDeepDive } from "@/lib/deepDive";

/**
 * Fetches play-by-play + game highlights, runs the full deep-dive analytics
 * engine, then attaches video clips to any missed opportunities that have a
 * matching highlight (player_id or name-slug match).
 *
 * The highlights fetch shares the same URL as useScoringPlays so the browser
 * HTTP cache naturally deduplicates the network request.
 */
export function useDeepDive(boxscore: GameBoxscore | undefined) {
  return useQuery<GameDeepDive | null, Error>({
    queryKey: ["deepDive", boxscore?.gamePk],
    queryFn: async () => {
      if (!boxscore) return null;
      if (boxscore.status === "scheduled") return null;

      const innings = boxscore.linescore?.innings ?? [];

      const [plays, highlights] = await Promise.all([
        fetchPlayByPlay(boxscore.gamePk).catch(() => []),
        fetchGameHighlights(boxscore.gamePk).catch(() => []),
      ]);

      const deepDive = buildDeepDive({
        away: boxscore.away,
        home: boxscore.home,
        innings,
        plays,
        isLive: boxscore.status === "live",
      });

      // Attach video clips to missed opportunities
      const [awayMissed, homeMissed] = deepDive.missedOpportunities;
      const allOpps = [
        ...awayMissed.opportunities,
        ...homeMissed.opportunities,
      ];

      if (allOpps.length > 0 && highlights.length > 0) {
        const matches = matchMissedOpportunitiesToHighlights(
          allOpps.map((o) => ({
            batterId:    o.batterId,
            batterName:  o.batterName,
            inning:      o.inning,
          })),
          highlights,
        );

        allOpps.forEach((opp, i) => {
          const m = matches[i];
          if (m.videoUrl) {
            opp.videoUrl       = m.videoUrl;
            opp.thumbnailUrl   = m.thumbnailUrl;
            opp.videoTitle     = m.videoTitle;
          }
        });
      }

      return deepDive;
    },
    enabled: !!boxscore && boxscore.status !== "scheduled",
    staleTime: 5 * 60_000,
    retry: 1,
  });
}
