import { useMemo } from "react";
import { buildPregameIntelligence } from "@/lib/decisionLoop";
import type { PreviewGameContext } from "@/lib/preview";
import type { PregameIntelligence } from "@/lib/decisionLoop";

/**
 * Synchronously builds PregameIntelligence from a PreviewGameContext using
 * useMemo so it only recomputes when ctx reference changes.
 *
 * Returns undefined when ctx is not available (no cache hit, scheduled game
 * from a prior session, or any final/live game whose context is gone).
 */
export function usePregameIntelligence(
  ctx: PreviewGameContext | undefined
): PregameIntelligence | undefined {
  return useMemo(() => {
    if (!ctx) return undefined;
    try {
      return buildPregameIntelligence(ctx);
    } catch {
      return undefined;
    }
  }, [ctx]);
}
