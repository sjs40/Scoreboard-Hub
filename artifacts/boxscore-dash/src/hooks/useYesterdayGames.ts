import { useQuery } from "@tanstack/react-query";
import { fetchYesterdayGames } from "@/api/mlb";
import type { Game } from "@/types";

export function useYesterdayGames() {
  return useQuery<Game[], Error>({
    queryKey: ["games", "yesterday"],
    queryFn: fetchYesterdayGames,
    // Yesterday's games don't change — cache for the session
    staleTime: 10 * 60_000,
    refetchInterval: false,
    retry: 2,
  });
}
