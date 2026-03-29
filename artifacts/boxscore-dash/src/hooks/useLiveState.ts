import { useMemo } from "react";
import { buildLiveState, buildLiveGameRawFromBoxscore } from "@/lib/decisionLoop";
import type { GameBoxscore } from "@/types";
import type { PreviewGameContext } from "@/lib/preview";
import type { PregameIntelligence, LiveState } from "@/lib/decisionLoop";

/**
 * Builds LiveState from a GameBoxscore + pregame context.
 * The Live State Engine degrades gracefully — it always produces all 7
 * components even when Tier-2 pitcher/inning data is absent.
 *
 * Returns undefined when any required input is missing.
 */
export function useLiveState(
  boxscore: GameBoxscore | undefined,
  ctx:      PreviewGameContext | undefined,
  pregame:  PregameIntelligence | undefined
): LiveState | undefined {
  return useMemo(() => {
    if (!boxscore || !ctx || !pregame) return undefined;
    try {
      const raw = buildLiveGameRawFromBoxscore(boxscore);
      return buildLiveState(raw, ctx, pregame);
    } catch {
      return undefined;
    }
  }, [boxscore, ctx, pregame]);
}
