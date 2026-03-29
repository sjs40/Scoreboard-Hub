import { useMemo } from "react";
import { buildOutcomeReview, buildFinalGameRaw } from "@/lib/decisionLoop";
import type { GameBoxscore } from "@/types";
import type { PreviewGameContext } from "@/lib/preview";
import type { PregameIntelligence, OutcomeReview } from "@/lib/decisionLoop";

/**
 * Builds the post-game OutcomeReview from a completed boxscore + pregame context.
 * Returns undefined when any required input is missing (e.g. context not cached,
 * game from prior session, or boxscore not yet loaded).
 */
export function useOutcomeReview(
  boxscore: GameBoxscore | undefined,
  ctx:      PreviewGameContext | undefined,
  pregame:  PregameIntelligence | undefined
): OutcomeReview | undefined {
  return useMemo(() => {
    if (!boxscore || !ctx || !pregame) return undefined;
    try {
      const date = new Date().toISOString().slice(0, 10);
      const raw  = buildFinalGameRaw(boxscore, date);
      return buildOutcomeReview(raw, ctx, pregame);
    } catch {
      return undefined;
    }
  }, [boxscore, ctx, pregame]);
}
