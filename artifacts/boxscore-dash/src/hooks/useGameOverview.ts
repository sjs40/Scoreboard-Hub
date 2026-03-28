import { useMemo } from "react";
import { buildGameOverview } from "@/lib/gameOverview";
import type { GameOverview } from "@/lib/gameOverview";
import type { GameBoxscore } from "@/types";

/**
 * Computes the full game overview analytics synchronously from already-fetched data.
 * Returns undefined if boxscore or linescore is not yet available.
 * Uses useMemo so re-computation only happens when boxscore/feelLabel change.
 */
export function useGameOverview(
  boxscore: GameBoxscore | undefined,
  feelLabel?: string,
): GameOverview | undefined {
  return useMemo(() => {
    if (!boxscore?.linescore) return undefined;
    return buildGameOverview({
      away:      boxscore.away,
      home:      boxscore.home,
      innings:   boxscore.linescore.innings,
      feelLabel,
    });
  }, [boxscore, feelLabel]);
}
