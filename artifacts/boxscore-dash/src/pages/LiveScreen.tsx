/**
 * LiveScreen — leverage-ranked live games with per-game intel strips.
 *
 * Each live game card shows:
 *   - Score + inning
 *   - Close-late / leverage badge
 *   - Pre-game edge lean (which side the model favored going in)
 *   - Game script archetype (Pitching Duel, Volatile, etc.)
 *   - Key matchup spotlight if available
 *   - Bullpen differential if available
 *
 * Empty state: shows top signal upcoming games from tonight's board
 * so the tab still feels useful when nothing is live.
 */

import { useMemo } from "react";
import { useGames } from "@/hooks/useGames";
import { usePreviewContexts } from "@/hooks/usePreviewContexts";
import { usePregameIntelligence } from "@/hooks/usePregameIntelligence";
import { buildDailyFrontDoor } from "@/lib/decisionLoop";
import { isCloseLateGame } from "@/utils/sorting";
import type { Game } from "@/types";
import type { PreviewGameContext } from "@/lib/preview";

// ─── Style maps ───────────────────────────────────────────────────────────────

const SCRIPT_STYLE: Record<string, { bg: string; text: string }> = {
  "Pitching Duel":         { bg: "bg-purple-500/10", text: "text-purple-400" },
  "Balanced / Coin Flip":  { bg: "bg-gray-700/40",   text: "text-gray-500"  },
  "Bullpen Decider":       { bg: "bg-yellow-500/10", text: "text-yellow-400" },
  "Strong Favorite":       { bg: "bg-green-500/10",  text: "text-green-400" },
  "Volatile Scoring Spot": { bg: "bg-red-500/10",    text: "text-red-400"   },
  "Upset Watch":           { bg: "bg-orange-500/10", text: "text-orange-400" },
};

// ─── Intel strip row ──────────────────────────────────────────────────────────

function IntelRow({ icon, label, value, valueClass = "text-gray-400" }: {
  icon: string;
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center gap-2 py-1.5 border-b border-gray-800/50 last:border-0">
      <span className="text-[11px] w-4 shrink-0">{icon}</span>
      <span className="text-[10px] font-bold text-gray-600 uppercase tracking-wide w-[68px] shrink-0">{label}</span>
      <span className={`text-[11px] font-medium leading-snug flex-1 min-w-0 truncate ${valueClass}`}>{value}</span>
    </div>
  );
}

// ─── Live game card ───────────────────────────────────────────────────────────

function LiveGameCard({
  game,
  ctx,
  onClick,
}: {
  game: Game;
  ctx: PreviewGameContext | undefined;
  onClick: () => void;
}) {
  const pregame = usePregameIntelligence(ctx);
  const isCloseLate = isCloseLateGame(game);

  const awayWinning = (game.awayScore ?? 0) > (game.homeScore ?? 0);
  const homeWinning = (game.homeScore ?? 0) > (game.awayScore ?? 0);

  // Compute display values from context
  const leanAbbr = ctx
    ? ctx.edgeIndicator.leanTeamId === ctx.homeTeamId
      ? ctx.homeTeamAbbr
      : ctx.edgeIndicator.leanTeamId === ctx.awayTeamId
      ? ctx.awayTeamAbbr
      : null
    : null;
  const edgeScore  = ctx?.edgeIndicator.edgeScore ?? 0;
  const archetype  = ctx?.predictedGameScript?.archetype ?? null;
  const scriptText = ctx?.predictedGameScript?.script ?? null;
  const keyMatchup = ctx?.keyMatchupSpotlight?.title ?? null;
  const bpEdge     = ctx?.bullpenDifferential?.edgeLabel ?? null;
  const bpExpl     = ctx?.bullpenDifferential?.explanation ?? null;

  const scriptStyle = archetype ? (SCRIPT_STYLE[archetype] ?? SCRIPT_STYLE["Balanced / Coin Flip"]) : null;

  const hasIntelStrip = !!ctx;

  return (
    <div
      onClick={onClick}
      className={`rounded-2xl mb-4 border overflow-hidden cursor-pointer active:scale-[0.99] transition-transform ${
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
        <div className="flex items-center gap-2">
          {isCloseLate && (
            <span className="px-1.5 py-0.5 rounded-md bg-orange-500/20 border border-orange-500/30 text-[10px] font-bold text-orange-400 uppercase tracking-wide">
              Close Late
            </span>
          )}
          {archetype && scriptStyle && (
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${scriptStyle.bg} ${scriptStyle.text}`}>
              {archetype}
            </span>
          )}
        </div>
      </div>

      {/* Intel strip */}
      {hasIntelStrip && (
        <div className="px-4 py-1 border-t border-gray-800/50 bg-gray-900/50">
          {leanAbbr && edgeScore > 2 && (
            <IntelRow
              icon="↗"
              label="Pre-game lean"
              value={`${leanAbbr} (edge ${edgeScore.toFixed(0)})`}
              valueClass={edgeScore >= 10 ? "text-green-400" : "text-gray-400"}
            />
          )}
          {pregame?.thesis?.whatToWatchEarly && (
            <IntelRow
              icon="👁"
              label="Script"
              value={pregame.thesis.whatToWatchEarly}
            />
          )}
          {keyMatchup && (
            <IntelRow
              icon="🔎"
              label="Matchup"
              value={keyMatchup}
              valueClass="text-blue-400/80"
            />
          )}
          {bpEdge && bpEdge !== "Even" && bpExpl && (
            <IntelRow
              icon="🔥"
              label="Bullpen"
              value={bpExpl}
              valueClass="text-yellow-400/80"
            />
          )}
        </div>
      )}

      {/* Thesis note */}
      {pregame && (
        <div className="px-4 py-2 border-t border-gray-800/30 bg-gray-900/60">
          <p className="text-[10px] text-gray-600 leading-snug line-clamp-1 italic">
            {pregame.thesis.coreThesis}
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Empty state — show top signal upcoming games ─────────────────────────────

function NoLiveGames({
  scheduledCount,
  contexts,
}: {
  scheduledCount: number;
  contexts: PreviewGameContext[];
}) {
  const frontDoor = useMemo(
    () => buildDailyFrontDoor(contexts, []),
    [contexts]
  );

  const topBoardItems = frontDoor.boardItems.slice(0, 3);
  const ctxByPk = useMemo(() => {
    const m = new Map<number, PreviewGameContext>();
    contexts.forEach((c) => m.set(c.gamePk, c));
    return m;
  }, [contexts]);

  return (
    <div className="py-8">
      <div className="text-center mb-6">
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

      {/* Show top upcoming signal games */}
      {topBoardItems.length > 0 && (
        <div>
          <p className="text-[9px] font-bold text-gray-700 uppercase tracking-widest mb-3">
            Next to watch
          </p>
          {topBoardItems.map((item) => {
            const ctx = ctxByPk.get(item.gamePk);
            if (!ctx) return null;
            return (
              <div
                key={`${item.gamePk}-${item.category}`}
                className="rounded-2xl mb-3 border border-gray-700/40 bg-gray-800/50 px-4 py-3"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[15px] font-bold text-white">
                    {ctx.awayTeamAbbr} @ {ctx.homeTeamAbbr}
                  </span>
                  <span className="text-[11px] text-gray-500">{ctx.gameTime}</span>
                </div>
                <p className="text-[11px] text-gray-600 leading-snug">{item.explanation}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Loading skeleton ─────────────────────────────────────────────────────────

function LiveSkeleton() {
  return (
    <div className="rounded-2xl mb-4 border border-gray-700/40 bg-gray-800/70 overflow-hidden animate-pulse border-l-2 border-l-green-500/40">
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

  const liveGames = games?.filter((g) => g.status === "live") ?? [];
  const scheduled = games?.filter((g) => g.status === "scheduled") ?? [];

  // Sort: close-late first
  const sorted = [...liveGames].sort((a, b) => {
    const aClose = isCloseLateGame(a) ? 1 : 0;
    const bClose = isCloseLateGame(b) ? 1 : 0;
    return bClose - aClose;
  });

  // Context lookup map
  const ctxByPk = useMemo(() => {
    const m = new Map<number, PreviewGameContext>();
    contexts.forEach((c) => m.set(c.gamePk, c));
    return m;
  }, [contexts]);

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
          <><LiveSkeleton /><LiveSkeleton /></>
        )}

        {!isLoading && sorted.length === 0 && (
          <NoLiveGames scheduledCount={scheduled.length} contexts={contexts} />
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
