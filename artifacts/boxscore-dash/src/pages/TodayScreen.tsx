import { useRef } from "react";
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
import type { Game } from "@/types";

interface TodayScreenProps {
  favorites: string[];
  onSelectGame: (game: Game) => void;
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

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

function SectionLabel({
  label,
  badge,
}: {
  label: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between mb-4 mt-2">
      <h2 className="text-[22px] font-bold text-white tracking-tight">{label}</h2>
      {badge}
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
  if (isLoading) {
    return (
      <div>
        {[...Array(4)].map((_, i) => (
          <GameSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500 text-sm mb-3">Couldn't load games</p>
        <button
          onClick={onRetry}
          className="px-4 py-2 rounded-xl bg-gray-800 border border-gray-700 text-sm text-gray-300 active:opacity-70"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!games || games.length === 0) {
    return (
      <div className="text-center py-8 text-gray-600 text-sm">{emptyMessage}</div>
    );
  }

  return (
    <div>
      {games.map((game) => {
        const isFavorite =
          favorites.includes(game.awayTeam) || favorites.includes(game.homeTeam);
        const closeLate = isCloseLateGame(game);
        return (
          <GameCard
            key={game.id}
            game={game}
            isFavorite={isFavorite}
            isCloseLate={closeLate}
            onClick={() => onSelectGame(game)}
          />
        );
      })}
    </div>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export function TodayScreen({ favorites, onSelectGame }: TodayScreenProps) {
  const { data: todayGames, isLoading, isError, refetch } = useGames();
  const {
    data: yesterdayGames,
    isLoading: yLoading,
    isError: yError,
    refetch: yRefetch,
  } = useYesterdayGames();
  const { data: previews, isLoading: previewLoading } = usePreviewContexts();

  const { data: spotlightPlayers, isLoading: spotlightLoading } = useSpotlight(
    todayGames,
    yesterdayGames
  );

  const intelRef      = useRef<HTMLDivElement>(null);
  const todayRef      = useRef<HTMLDivElement>(null);
  const previewRef    = useRef<HTMLDivElement>(null);
  const signalsRef    = useRef<HTMLDivElement>(null);
  const yesterdayRef  = useRef<HTMLDivElement>(null);

  const showPreviews    = previewLoading || (previews && previews.length > 0);
  const hasFrontDoor    = !previewLoading && previews && previews.length > 0;

  const sorted = todayGames ? smartSortGames(todayGames, favorites) : undefined;
  const liveCount = sorted?.filter((g) => g.status === "live").length ?? 0;
  const closeLateCount = sorted?.filter(isCloseLateGame).length ?? 0;

  const todayDate = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "America/New_York",
  });

  const yesterdayDate = new Date(Date.now() - 86_400_000).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "America/New_York",
  });

  const completedToday = todayGames?.filter((g) => g.status === "final") ?? [];
  const spotlightSource =
    completedToday.length > 0 ? "today" : (yesterdayGames?.length ?? 0) > 0 ? "yesterday" : "none";

  function scrollTo(ref: React.RefObject<HTMLDivElement | null>) {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div>
      {/* ── Top header ── */}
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
          {(
            [
              ...(hasFrontDoor ? [{ label: "Intel",     ref: intelRef    }] : []),
              { label: "Games",     ref: todayRef    },
              ...(showPreviews ? [{ label: "Previews", ref: previewRef }] : []),
              { label: "Signals",   ref: signalsRef  },
              { label: "Yesterday", ref: yesterdayRef },
            ] as const
          ).map(({ label, ref }) => (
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

      {/* ── 0. Daily Front Door (Intel) ── */}
      {hasFrontDoor && previews && (
        <div ref={intelRef} className="pt-6 pb-2 scroll-mt-12">
          <div className="px-4 mb-4">
            <SectionLabel label="Intelligence" />
          </div>
          <DailyFrontDoorSection contexts={previews} favorites={favorites} />
        </div>
      )}

      {/* ── 1. Today Games ── */}
      <div ref={todayRef} className="px-4 pt-6 scroll-mt-12">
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

      {/* ── 2. Upcoming Game Previews ── */}
      {showPreviews && (
        <div ref={previewRef} className="px-4 pt-8 scroll-mt-12">
          <SectionLabel label="Game Previews" />
          {previewLoading ? (
            <>
              <PreviewCardSkeleton />
              <PreviewCardSkeleton />
            </>
          ) : (
            previews?.map((ctx) => (
              <PreviewCard key={ctx.gamePk} ctx={ctx} />
            ))
          )}
        </div>
      )}

      {/* ── 3. Today's Signals ── */}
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

      {/* ── 4. Yesterday ── */}
      <div ref={yesterdayRef} className="px-4 pt-8 pb-8 scroll-mt-12">
        <SectionLabel
          label="Yesterday"
          badge={
            <span className="text-xs text-gray-600 font-medium">{yesterdayDate}</span>
          }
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
