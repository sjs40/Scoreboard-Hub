/**
 * LiveScreen — leverage-ranked live games with per-game intel indicators.
 *
 * Data flow:
 *   useGames() → filter status === "live" → sort by closeness/leverage
 *   usePreviewContexts() → check if ctx cached per game → show intel badge
 *
 * Tapping a game card opens GameDetailScreen which automatically routes to
 * the "Intel" tab when live state is available.
 */

import { useQueryClient } from "@tanstack/react-query";
import { useGames } from "@/hooks/useGames";
import { usePreviewContexts } from "@/hooks/usePreviewContexts";
import { usePregameIntelligence } from "@/hooks/usePregameIntelligence";
import { isCloseLateGame } from "@/utils/sorting";
import type { Game } from "@/types";
import type { PreviewGameContext } from "@/lib/preview";

// ─── Live game card with intel strip ─────────────────────────────────────────

function LiveGameCard({
  game,
  ctx,
  onClick,
}: {
  game: Game;
  ctx: PreviewGameContext | undefined;
  onClick: () => void;
}) {
  // Build pregame intel synchronously to get thesis/confidence label
  const pregame = usePregameIntelligence(ctx);

  const isCloseLate = isCloseLateGame(game);
  const hasIntel = !!pregame;

  const awayWinning = (game.awayScore ?? 0) > (game.homeScore ?? 0);
  const homeWinning = (game.homeScore ?? 0) > (game.awayScore ?? 0);

  return (
    <div
      onClick={onClick}
      className={`rounded-2xl mb-3 border overflow-hidden cursor-pointer active:scale-[0.99] transition-transform ${
        isCloseLate
          ? "bg-gray-800 border-orange-500/25 border-l-2 border-l-orange-500/60"
          : "bg-gray-800 border-l-2 border-l-green-500/60 border-gray-700/40"
      }`}
    >
      {/* Score rows */}
      <div className="px-4 pt-4 pb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[15px] font-bold text-white tracking-wider w-11 shrink-0">
              {game.awayTeamAbbr}
            </span>
            <span className="text-sm text-gray-400 truncate">{game.awayTeam}</span>
          </div>
          <span className={`text-2xl font-bold tabular-nums leading-none ${awayWinning ? "text-white" : "text-gray-500"}`}>
            {game.awayScore ?? "—"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[15px] font-bold text-white tracking-wider w-11 shrink-0">
              {game.homeTeamAbbr}
            </span>
            <span className="text-sm text-gray-400 truncate">{game.homeTeam}</span>
          </div>
          <span className={`text-2xl font-bold tabular-nums leading-none ${homeWinning ? "text-white" : "text-gray-500"}`}>
            {game.homeScore ?? "—"}
          </span>
        </div>
      </div>

      {/* Status bar */}
      <div className="px-4 py-2.5 border-t border-gray-700/40 bg-gray-900/30 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
          <span className="text-xs font-bold text-green-400 uppercase tracking-widest">Live</span>
          {game.inning && (
            <span className="text-xs text-gray-500">{game.inning}</span>
          )}
        </div>

        {/* Right side: intel badge or close-late alert */}
        <div className="flex items-center gap-2">
          {isCloseLate && (
            <span className="px-1.5 py-0.5 rounded-md bg-orange-500/20 border border-orange-500/30 text-[10px] font-bold text-orange-400 uppercase tracking-wide">
              Close Late
            </span>
          )}
          {hasIntel ? (
            <span className="flex items-center gap-1 text-[10px] font-semibold text-blue-400">
              <span className="w-1 h-1 rounded-full bg-blue-400" />
              Intel
            </span>
          ) : (
            <span className="text-[10px] text-gray-700">Tap →</span>
          )}
        </div>
      </div>

      {/* Mini pregame thesis strip (only when intel available) */}
      {pregame && (
        <div className="px-4 py-2.5 border-t border-gray-700/30 bg-gray-900/50">
          <p className="text-[11px] text-gray-500 leading-snug line-clamp-2">
            {pregame.thesis.coreThesis}
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function NoLiveGames({ scheduledCount }: { scheduledCount: number }) {
  return (
    <div className="py-16 text-center">
      <div className="w-12 h-12 rounded-full bg-gray-800 border border-gray-700/40 flex items-center justify-center mx-auto mb-4">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
          stroke="#4b5563" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="2" fill="#4b5563" stroke="none" />
          <path d="M16.24 7.76a6 6 0 0 1 0 8.49" />
          <path d="M7.76 7.76a6 6 0 0 0 0 8.49" />
        </svg>
      </div>
      <p className="text-[15px] font-semibold text-gray-500 mb-1">No live games right now</p>
      {scheduledCount > 0 ? (
        <p className="text-[12px] text-gray-700">
          {scheduledCount} game{scheduledCount > 1 ? "s" : ""} still to come today
        </p>
      ) : (
        <p className="text-[12px] text-gray-700">Check back when the next game starts</p>
      )}
    </div>
  );
}

// ─── Loading skeleton ─────────────────────────────────────────────────────────

function LiveSkeleton() {
  return (
    <div className="rounded-2xl mb-3 border border-gray-700/40 bg-gray-800/70 overflow-hidden animate-pulse border-l-2 border-l-green-500/40">
      <div className="px-4 pt-4 pb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-4 bg-gray-700 rounded" />
            <div className="w-28 h-3 bg-gray-700/60 rounded" />
          </div>
          <div className="w-6 h-6 bg-gray-700 rounded" />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-4 bg-gray-700 rounded" />
            <div className="w-24 h-3 bg-gray-700/60 rounded" />
          </div>
          <div className="w-6 h-6 bg-gray-700 rounded" />
        </div>
      </div>
      <div className="px-4 py-2.5 border-t border-gray-700/40 bg-gray-900/30">
        <div className="w-24 h-3 bg-gray-700 rounded" />
      </div>
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

interface LiveScreenProps {
  onSelectGame: (game: Game) => void;
}

export function LiveScreen({ onSelectGame }: LiveScreenProps) {
  const { data: games, isLoading, refetch } = useGames();
  const { data: contexts = [] } = usePreviewContexts();
  const qc = useQueryClient();

  const liveGames  = games?.filter((g) => g.status === "live") ?? [];
  const scheduled  = games?.filter((g) => g.status === "scheduled") ?? [];

  // Sort live games: close-late first, then by inning desc (later innings = higher leverage)
  const sorted = [...liveGames].sort((a, b) => {
    const aClose = isCloseLateGame(a) ? 1 : 0;
    const bClose = isCloseLateGame(b) ? 1 : 0;
    if (bClose !== aClose) return bClose - aClose;
    return 0;
  });

  // Build context map for quick lookup
  const ctxByPk = new Map<number, PreviewGameContext>();
  contexts.forEach((c) => ctxByPk.set(c.gamePk, c));

  const now = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });

  return (
    <div>
      {/* Header */}
      <div className="px-4 pt-6 pb-4">
        <div className="flex items-baseline justify-between">
          <h1 className="text-[28px] font-bold text-white tracking-tight">Live</h1>
          {liveGames.length > 0 && (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-green-400">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              {liveGames.length} game{liveGames.length > 1 ? "s" : ""}
            </span>
          )}
        </div>
        <p className="text-sm text-gray-500 mt-0.5">{now} ET</p>
      </div>

      {/* Content */}
      <div className="px-4 pb-8">
        {isLoading && (
          <>
            <LiveSkeleton />
            <LiveSkeleton />
          </>
        )}

        {!isLoading && sorted.length === 0 && (
          <NoLiveGames scheduledCount={scheduled.length} />
        )}

        {!isLoading && sorted.length > 0 && (
          <>
            <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest mb-3">
              Ranked by leverage
            </p>
            {sorted.map((game) => {
              const gamePk = parseInt(game.id, 10);
              const ctx = ctxByPk.get(gamePk);
              return (
                <LiveGameCard
                  key={game.id}
                  game={game}
                  ctx={ctx}
                  onClick={() => onSelectGame(game)}
                />
              );
            })}
          </>
        )}

        {!isLoading && (
          <button
            onClick={() => refetch()}
            className="mt-2 w-full py-2.5 rounded-2xl border border-gray-700/40 text-[11px] font-medium text-gray-600 active:opacity-60"
          >
            Refresh
          </button>
        )}
      </div>
    </div>
  );
}
