import { useQuery } from "@tanstack/react-query";
import { fetchTodayGames } from "@/api/mlb";
import type { Game } from "@/types";

export function useGames() {
  return useQuery<Game[], Error>({
    queryKey: ["games", "today"],
    queryFn: fetchTodayGames,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 2,
  });
}
