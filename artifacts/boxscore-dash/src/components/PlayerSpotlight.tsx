import type { SpotlightPlayer } from "@/types";

const BADGE_STYLES: Record<string, string> = {
  "Impact Bat": "bg-blue-500/15 text-blue-400 border border-blue-500/20",
  "Power Night": "bg-orange-500/15 text-orange-400 border border-orange-500/20",
  "Dominant Start": "bg-purple-500/15 text-purple-400 border border-purple-500/20",
  "Lockdown Relief": "bg-green-500/15 text-green-400 border border-green-500/20",
};

function SpotlightCard({ player }: { player: SpotlightPlayer }) {
  const badgeStyle = BADGE_STYLES[player.badge] ?? "bg-gray-700 text-gray-400";
  return (
    <div className="flex items-start gap-4 py-4 border-b border-gray-700/25 last:border-0">
      {/* Avatar circle */}
      <div className="w-12 h-12 rounded-full bg-gray-700/60 flex items-center justify-center shrink-0">
        <span className="text-sm font-bold text-gray-400">{player.teamAbbr}</span>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[15px] font-bold text-white leading-tight">{player.name}</p>
            <p className="text-xs text-gray-500 mt-0.5">{player.teamAbbr}</p>
          </div>
          <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeStyle}`}>
            {player.badge}
          </span>
        </div>
        <p className="text-sm text-gray-300 mt-2 font-mono tabular-nums leading-snug">
          {player.statLine}
        </p>
        <p className="text-xs text-gray-600 mt-0.5">{player.reasonLine}</p>
      </div>
    </div>
  );
}

function SpotlightSkeleton() {
  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden animate-pulse">
      <div className="px-4 py-3 border-b border-gray-700/40">
        <div className="w-28 h-3 bg-gray-700 rounded" />
      </div>
      {[0, 1].map((i) => (
        <div key={i} className="flex items-start gap-4 px-4 py-4 border-b border-gray-700/25 last:border-0">
          <div className="w-12 h-12 rounded-full bg-gray-700 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="w-32 h-4 bg-gray-700 rounded" />
            <div className="w-24 h-3 bg-gray-700/60 rounded" />
            <div className="w-40 h-3 bg-gray-700/40 rounded mt-2" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface PlayerSpotlightProps {
  players: SpotlightPlayer[] | undefined;
  isLoading: boolean;
  dataSource: "today" | "yesterday" | "none";
}

export function PlayerSpotlight({ players, isLoading, dataSource }: PlayerSpotlightProps) {
  if (isLoading) return <SpotlightSkeleton />;

  if (!players || players.length === 0) {
    return (
      <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-700/40">
          <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">
            Player Spotlight
          </h3>
        </div>
        <div className="px-4 py-8 text-center">
          <p className="text-sm text-gray-500">No standout performances yet today</p>
          <p className="text-xs text-gray-700 mt-1">Check back after games complete</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-700/40 flex items-center justify-between">
        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">
          Player Spotlight
        </h3>
        <span className="text-[10px] text-gray-600 font-medium">
          {dataSource === "today" ? "Today" : dataSource === "yesterday" ? "Yesterday's Games" : ""}
        </span>
      </div>
      <div className="px-4">
        {players.map((p) => (
          <SpotlightCard key={p.id} player={p} />
        ))}
      </div>
    </div>
  );
}
