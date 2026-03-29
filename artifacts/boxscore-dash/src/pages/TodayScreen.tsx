import { useRef, useMemo } from "react";
import { GameCard } from "@/components/GameCard";
import { SignalsPanel } from "@/components/SignalsPanel";
import { PlayerSpotlight } from "@/components/PlayerSpotlight";
import { PreviewCard, PreviewCardSkeleton } from "@/components/preview/PreviewCard";
import { DailyFrontDoorSection } from "@/components/frontDoor/DailyFrontDoorSection";
import { useGames } from "@/hooks/useGames";
import { useYesterdayGames } from "@/hooks/useYesterdayGames";
import { useSpotlight } from "@/hooks/useSpotlight";
import { usePreviewContexts } from "@/hooks/usePreviewContexts";
import { smartSortGames, isCloseLateGame } from "@/utils/sorting";
import { buildDailyFrontDoor } from "@/lib/decisionLoop";
import type { TonightsBoardItem } from "@/lib/decisionLoop";
import type { PreviewGameContext } from "@/lib/preview";
import type { Game } from "@/types";

// ─── Board item styling (mirrors DailyFrontDoorSection) ──────────────────────

const BOARD_STYLE: Record<string, { bg: string; text: string; border: string; label: string; leftBorder: string }> = {
  best_game:             { bg: "bg-blue-500/8",    text: "text-blue-400",   border: "border-blue-500/20",   label: "Best Game",     leftBorder: "border-l-blue-500/60"   },
  best_pitching_duel:    { bg: "bg-purple-500/8",  text: "text-purple-400", border: "border-purple-500/20", label: "Pitching Duel", leftBorder: "border-l-purple-500/60" },
  strongest_lean:        { bg: "bg-green-500/8",   text: "text-green-400",  border: "border-green-500/20",  label: "Strong Lean",   leftBorder: "border-l-green-500/60"  },
  most_fragile_favorite: { bg: "bg-orange-500/8",  text: "text-orange-400", border: "border-orange-500/20", label: "Upset Alert",   leftBorder: "border-l-orange-500/60" },
  biggest_bullpen_risk:  { bg: "bg-yellow-500/8",  text: "text-yellow-400", border: "border-yellow-500/20", label: "Bullpen Risk",  leftBorder: "border-l-yellow-500/60" },
  most_volatile:         { bg: "bg-red-500/8",     text: "text-red-400",    border: "border-red-500/20",    label: "Volatile",      leftBorder: "border-l-red-500/60"    },
};

// ─── Skeletons ────────────────────────────────────────────────────────────────

function GameSkeleton() {
  return (
    <div className="rounded-2xl mb-3 border border-gray-700/40 bg-gray-800/70 overflow-hidden animate-pulse">
      <div className="px-4 pt-4 pb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-4 bg-gray-700 rounded" />
            <div className="w-32 h-3 bg-gray-700/60 rounded" />
          </div>
          <div className="w-8 h-4 bg-gray-700 rounded" />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-4 bg-gray-700 rounded" />
            <div className="w-28 h-3 bg-gray-700/60 rounded" />
          </div>
          <div className="w-8 h-4 bg-gray-700 rounded" />
        </div>
      </div>
      <div className="px-4 py-2.5 border-t border-gray-700/40 bg-gray-900/30">
        <div className="w-20 h-3 bg-gray-700 rounded" />
      </div>
    </div>
  );
}

// ─── Section header ───────────────────────────────────────────────────────────

function SectionLabel({ label, badge }: { label: string; badge?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between mb-4 mt-2">
      <h2 className="text-[22px] font-bold text-white tracking-tight">{label}</h2>
      {badge}
    </div>
  );
}

// ─── Key Games section ────────────────────────────────────────────────────────

function KeyGameCard({
  game,
  boardItems,
  onClick,
}: {
  game: Game;
  boardItems: TonightsBoardItem[];
  onClick: () => void;
}) {
  const primaryItem = boardItems[0];
  const style = primaryItem ? (BOARD_STYLE[primaryItem.category] ?? BOARD_STYLE.best_game) : BOARD_STYLE.best_game;
  const isLive  = game.status === "live";
  const isFinal = game.status === "final";

  return (
    <div
      onClick={onClick}
      className={`rounded-2xl mb-3 border-l-2 border overflow-hidden cursor-pointer active:scale-[0.99] transition-transform ${style.bg} ${style.border} ${style.leftBorder}`}
    >
      <div className="px-4 pt-3 pb-1 flex gap-1.5 flex-wrap">
        {boardItems.map((bi) => {
          const s = BOARD_STYLE[bi.category] ?? BOARD_STYLE.best_game;
          return (
            <span
              key={bi.category}
              className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${s.text} bg-gray-900/60 border ${s.border}`}
            >
              {s.label}
            </span>
          );
        })}
      </div>
      <div className="px-4 pt-2 pb-1 flex items-center justify-between">
        <span className="text-[17px] font-bold text-white">
          {game.awayTeamAbbr} @ {game.homeTeamAbbr}
        </span>
        <div className="flex items-center gap-2">
          {isLive && (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs font-bold text-green-400">{game.inning}</span>
            </>
          )}
          {isFinal && game.awayScore !== undefined && (
            <span className="text-[13px] font-semibold text-gray-400 tabular-nums">
              {game.awayScore}–{game.homeScore}
            </span>
          )}
          {!isLive && !isFinal && (
            <span className="text-[12px] text-gray-500">{game.startTime}</span>
          )}
        </div>
      </div>
      {primaryItem && (
        <p className="px-4 pb-3 text-[11px] text-gray-500 leading-snug line-clamp-2">
          {primaryItem.explanation}
        </p>
      )}
    </div>
  );
}

function KeyGamesSection({
  boardItems,
  games,
  ctxByPk,
  favorites,
  onSelectGame,
}: {
  boardItems: TonightsBoardItem[];
  games: Game[];
  ctxByPk: Map<number, PreviewGameContext>;
  favorites: string[];
  onSelectGame: (game: Game) => void;
}) {
  const keyGamePks = useMemo(
    () => new Set(boardItems.map((bi) => bi.gamePk)),
    [boardItems]
  );
  const keyGames = useMemo(
    () => games.filter((g) => keyGamePks.has(parseInt(g.id, 10))).slice(0, 4),
    [games, keyGamePks]
  );

  if (keyGames.length === 0) return null;

  return (
    <div>
      <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest mb-3">
        Key Games Tonight
      </p>
      {keyGames.map((game) => {
        const gamePk = parseInt(game.id, 10);
        const gameBoardItems = boardItems.filter((bi) => bi.gamePk === gamePk);
        return (
          <KeyGameCard
            key={game.id}
            game={game}
            boardItems={gameBoardItems}
            onClick={() => onSelectGame(game)}
          />
        );
      })}
    </div>
  );
}

// ─── Games list ───────────────────────────────────────────────────────────────

function GamesList({
  games,
  isLoading,
  isError,
  onRetry,
  favorites,
  emptyMessage,
  onSelectGame,
}: {
  games: Game[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  favorites: string[];
  emptyMessage: string;
  onSelectGame: (game: Game) => void;
}) {
  if (isLoading) return <div>{[...Array(4)].map((_, i) => <GameSkeleton key={i} />)}</div>;

  if (isError) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500 text-sm mb-3">Couldn't load games</p>
        <button onClick={onRetry} className="px-4 py-2 rounded-xl bg-gray-800 border border-gray-700 text-sm text-gray-300 active:opacity-70">
          Retry
        </button>
      </div>
    );
  }

  if (!games || games.length === 0) {
    return <div className="text-center py-8 text-gray-600 text-sm">{emptyMessage}</div>;
  }

  return (
    <div>
      {games.map((game) => {
        const isFavorite = favorites.includes(game.awayTeam) || favorites.includes(game.homeTeam);
        return (
          <GameCard
            key={game.id}
            game={game}
            isFavorite={isFavorite}
            isCloseLate={isCloseLateGame(game)}
            onClick={() => onSelectGame(game)}
          />
        );
      })}
    </div>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

interface TodayScreenProps {
  favorites: string[];
  onSelectGame: (game: Game) => void;
}

export function TodayScreen({ favorites, onSelectGame }: TodayScreenProps) {
  const { data: todayGames, isLoading, isError, refetch } = useGames();
  const { data: yesterdayGames, isLoading: yLoading, isError: yError, refetch: yRefetch } = useYesterdayGames();
  const { data: previews, isLoading: previewLoading } = usePreviewContexts();
  const { data: spotlightPlayers, isLoading: spotlightLoading } = useSpotlight(todayGames, yesterdayGames);

  // Section scroll refs
  const boardRef     = useRef<HTMLDivElement>(null);
  const keyGamesRef  = useRef<HTMLDivElement>(null);
  const todayRef     = useRef<HTMLDivElement>(null);
  const previewRef   = useRef<HTMLDivElement>(null);
  const signalsRef   = useRef<HTMLDivElement>(null);
  const yesterdayRef = useRef<HTMLDivElement>(null);

  // Decision loop computation
  const favoriteTeamIds = useMemo(() => {
    const ids: number[] = [];
    for (const abbr of favorites) {
      for (const ctx of previews ?? []) {
        if (ctx.homeTeamAbbr === abbr) { ids.push(ctx.homeTeamId); break; }
        if (ctx.awayTeamAbbr === abbr) { ids.push(ctx.awayTeamId); break; }
      }
    }
    return ids;
  }, [favorites, previews]);

  const frontDoor = useMemo(
    () => buildDailyFrontDoor(previews ?? [], favoriteTeamIds),
    [previews, favoriteTeamIds]
  );

  const ctxByPk = useMemo(() => {
    const m = new Map<number, PreviewGameContext>();
    (previews ?? []).forEach((c) => m.set(c.gamePk, c));
    return m;
  }, [previews]);

  const showPreviews   = previewLoading || (previews && previews.length > 0);
  const hasFrontDoor   = !previewLoading && previews && previews.length > 0;
  const hasKeyGames    = hasFrontDoor && frontDoor.boardItems.length > 0;

  const sorted = todayGames ? smartSortGames(todayGames, favorites) : undefined;
  const liveCount = sorted?.filter((g) => g.status === "live").length ?? 0;
  const closeLateCount = sorted?.filter(isCloseLateGame).length ?? 0;

  const todayDate = new Date().toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone: "America/New_York",
  });
  const yesterdayDate = new Date(Date.now() - 86_400_000).toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone: "America/New_York",
  });

  const completedToday = todayGames?.filter((g) => g.status === "final") ?? [];
  const spotlightSource = completedToday.length > 0 ? "today" : (yesterdayGames?.length ?? 0) > 0 ? "yesterday" : "none";

  function scrollTo(ref: React.RefObject<HTMLDivElement | null>) {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div>
      {/* ── Header ── */}
      <div className="px-4 pt-6 pb-4">
        <div className="flex items-baseline justify-between">
          <h1 className="text-[28px] font-bold text-white tracking-tight">Today</h1>
          {liveCount > 0 && (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-green-400">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              {liveCount} Live
            </span>
          )}
        </div>
        <p className="text-sm text-gray-500 mt-0.5">{todayDate}</p>
      </div>

      {/* ── Sticky sub-nav ── */}
      <div
        className="sticky z-20 bg-gray-950/95 backdrop-blur-sm border-b border-gray-800/60"
        style={{ top: "env(safe-area-inset-top)" }}
      >
        <div className="flex px-4 py-2 gap-1">
          {([
            ...(hasFrontDoor  ? [{ label: "Board",    ref: boardRef    }] : []),
            ...(hasKeyGames   ? [{ label: "Keys",     ref: keyGamesRef }] : []),
            { label: "Games",     ref: todayRef    },
            ...(showPreviews  ? [{ label: "Previews", ref: previewRef  }] : []),
            { label: "Signals",   ref: signalsRef  },
            { label: "Yesterday", ref: yesterdayRef },
          ] as const).map(({ label, ref }) => (
            <button
              key={label}
              onClick={() => scrollTo(ref as React.RefObject<HTMLDivElement | null>)}
              className="flex-1 py-1.5 px-2 rounded-lg text-sm font-medium text-gray-400 active:bg-gray-800 active:text-white transition-colors"
            >
              {label}
            </button>
          ))}
          {closeLateCount > 0 && (
            <span className="self-center ml-1 px-2 py-0.5 rounded-full bg-orange-500/20 border border-orange-500/30 text-[10px] font-bold text-orange-400">
              {closeLateCount} Close Late
            </span>
          )}
        </div>
      </div>

      {/* ── 0. Daily Front Door (Tonight's Board + Fav Brief + Watchlist + Scorecard) ── */}
      {hasFrontDoor && previews && (
        <div ref={boardRef} className="pt-6 pb-2 scroll-mt-12">
          <div className="px-4 mb-4">
            <SectionLabel label="Tonight's Board" />
          </div>
          <DailyFrontDoorSection contexts={previews} favorites={favorites} />
        </div>
      )}

      {/* ── 1. Key Games — curated high-signal games from Tonight's Board ── */}
      {hasKeyGames && sorted && (
        <div ref={keyGamesRef} className="px-4 pt-8 scroll-mt-12">
          <SectionLabel label="Key Games" />
          <KeyGamesSection
            boardItems={frontDoor.boardItems}
            games={sorted}
            ctxByPk={ctxByPk}
            favorites={favorites}
            onSelectGame={onSelectGame}
          />
        </div>
      )}

      {/* ── 2. Full Today's Games ── */}
      <div ref={todayRef} className="px-4 pt-8 scroll-mt-12">
        <SectionLabel
          label="Today's Games"
          badge={
            liveCount > 0 ? (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-green-400">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                {liveCount} Live
              </span>
            ) : undefined
          }
        />
        <GamesList
          games={sorted}
          isLoading={isLoading}
          isError={isError}
          onRetry={refetch}
          favorites={favorites}
          emptyMessage="No games scheduled today"
          onSelectGame={onSelectGame}
        />
      </div>

      {/* ── 3. Game Previews ── */}
      {showPreviews && (
        <div ref={previewRef} className="px-4 pt-8 scroll-mt-12">
          <SectionLabel label="Game Previews" />
          {previewLoading ? (
            <><PreviewCardSkeleton /><PreviewCardSkeleton /></>
          ) : (
            previews?.map((ctx) => <PreviewCard key={ctx.gamePk} ctx={ctx} />)
          )}
        </div>
      )}

      {/* ── 4. Signals ── */}
      <div ref={signalsRef} className="px-4 pt-8 scroll-mt-12">
        <SectionLabel label="Today's Signals" />
        <SignalsPanel />
      </div>

      {/* ── Player Spotlight ── */}
      <div className="px-4 pt-8">
        <SectionLabel label="Player Spotlight" />
        <PlayerSpotlight
          players={spotlightPlayers}
          isLoading={spotlightLoading}
          dataSource={spotlightSource}
        />
      </div>

      {/* ── 5. Yesterday ── */}
      <div ref={yesterdayRef} className="px-4 pt-8 pb-8 scroll-mt-12">
        <SectionLabel
          label="Yesterday"
          badge={<span className="text-xs text-gray-600 font-medium">{yesterdayDate}</span>}
        />
        <GamesList
          games={yesterdayGames}
          isLoading={yLoading}
          isError={yError}
          onRetry={yRefetch}
          favorites={favorites}
          emptyMessage="No games yesterday"
          onSelectGame={onSelectGame}
        />
      </div>
    </div>
  );
}
