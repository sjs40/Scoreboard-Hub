import { useQuery } from "@tanstack/react-query";
import {
  fetchScoringPlays,
  fetchGameHighlights,
  matchHighlightsToPlays,
} from "@/api/scoringPlays";
import type { MatchedScoringPlay, GameHighlight } from "@/api/scoringPlays";

export interface ScoringPlaysResult {
  plays: MatchedScoringPlay[];
  highlights: GameHighlight[];   // raw list — used for "Watch all highlights" link
  hasAnyVideo: boolean;
}

/**
 * Fetches scoring plays and highlights in parallel, then runs the matcher.
 * Only enabled for final or live games (pass enabled=false otherwise).
 */
export function useScoringPlays(
  gamePk: string | number | undefined,
  enabled = true,
): {
  data: ScoringPlaysResult | undefined;
  isLoading: boolean;
  isError: boolean;
} {
  return useQuery<ScoringPlaysResult>({
    queryKey: ["scoring-plays", String(gamePk)],
    enabled: enabled && !!gamePk,
    staleTime: 5 * 60 * 1000,   // 5 min — scoring plays don't change after final
    retry: 1,
    queryFn: async () => {
      const [rawPlays, highlights] = await Promise.all([
        fetchScoringPlays(gamePk!),
        fetchGameHighlights(gamePk!),
      ]);

      const plays = matchHighlightsToPlays(rawPlays, highlights);
      const hasAnyVideo = plays.some((p) => !!p.videoUrl);

      return { plays, highlights, hasAnyVideo };
    },
  });
}
