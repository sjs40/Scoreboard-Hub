import { useQueryClient } from "@tanstack/react-query";
import type { PreviewGameContext } from "@/lib/preview";

/**
 * Returns the cached PreviewGameContext for a specific game, or undefined if
 * not in cache.  Safe to call for any game status — returns undefined for
 * completed games that were not previewed in this session.
 */
export function usePreviewContext(gamePk: number): PreviewGameContext | undefined {
  const qc = useQueryClient();
  const contexts = qc.getQueryData<PreviewGameContext[]>(["previewContexts"]);
  return contexts?.find((c) => c.gamePk === gamePk);
}
