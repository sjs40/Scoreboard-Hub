import { useQuery } from "@tanstack/react-query";
import { fetchPreviewContexts } from "@/lib/preview";
import type { PreviewGameContext } from "@/lib/preview";

/**
 * Fetches and assembles preview context for all of today's upcoming (scheduled) games.
 *
 * Caches for 10 minutes — preview data (team strength, starters, bullpen) is
 * stable over short windows and the underlying fetches are expensive.
 *
 * Returns [] (not null) when there are no upcoming games today, so consumers
 * can cleanly hide the section with `previews.length === 0`.
 */
export function usePreviewContexts() {
  return useQuery<PreviewGameContext[], Error>({
    queryKey: ["previewContexts"],
    queryFn: () => fetchPreviewContexts(),
    staleTime:  10 * 60_000,  // 10 min — rarely changes within a session
    gcTime:     20 * 60_000,  // keep in memory for 20 min after unmount
    retry: 1,
  });
}
