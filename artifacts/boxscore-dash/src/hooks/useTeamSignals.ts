import { useQuery } from "@tanstack/react-query";
import { fetchTeamSignalData } from "@/api/mlb";
import type { TeamSignalData } from "@/types";

export function useTeamSignals() {
  return useQuery<TeamSignalData[], Error>({
    queryKey: ["teamSignals"],
    queryFn: fetchTeamSignalData,
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
    retry: 2,
  });
}
