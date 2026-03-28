import { useQuery } from "@tanstack/react-query";
import { fetchStandings } from "@/api/mlb";
import type { Division } from "@/types";

export function useStandings() {
  return useQuery<Division[], Error>({
    queryKey: ["standings"],
    queryFn: fetchStandings,
    staleTime: 5 * 60_000,
    retry: 2,
  });
}
