import { useQuery } from "@tanstack/react-query";
import { fetchBoxscore } from "@/api/gameDetail";
import type { GameBoxscore } from "@/types";

export function useBoxscore(gamePk: string | null) {
  return useQuery<GameBoxscore, Error>({
    queryKey: ["boxscore", gamePk],
    queryFn: () => fetchBoxscore(gamePk!),
    enabled: !!gamePk,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 2,
  });
}
