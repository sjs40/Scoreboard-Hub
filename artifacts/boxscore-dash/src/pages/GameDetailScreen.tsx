import { useBoxscore } from "@/hooks/useBoxscore";
import type { Game, BoxscorePlayer, LinescoreData } from "@/types";

interface GameDetailScreenProps {
  game: Game;
  onBack: () => void;
}

// ─── Line Score ───────────────────────────────────────────────────────────────

function LinescoreTable({
  linescore,
  awayAbbr,
  homeAbbr,
}: {
  linescore: LinescoreData;
  awayAbbr: string;
  homeAbbr: string;
}) {
  const { innings, away, home } = linescore;

  return (
    <div className="overflow-x-auto -mx-4 px-4">
      <table className="text-xs min-w-full border-collapse">
        <thead>
          <tr className="text-gray-600">
            <th className="text-left pr-3 py-1.5 font-medium w-10 sticky left-0 bg-gray-900/95">
              &nbsp;
            </th>
            {innings.map((inn) => (
              <th
                key={inn.num}
                className="text-center px-1.5 py-1.5 font-medium w-6 tabular-nums"
              >
                {inn.num}
              </th>
            ))}
            <th className="text-center px-2 py-1.5 font-bold text-gray-500 border-l border-gray-700/40">R</th>
            <th className="text-center px-2 py-1.5 font-medium text-gray-600">H</th>
            <th className="text-center px-2 py-1.5 font-medium text-gray-600">E</th>
          </tr>
        </thead>
        <tbody>
          {[
            { label: awayAbbr, side: "away" as const, totals: away },
            { label: homeAbbr, side: "home" as const, totals: home },
          ].map(({ label, side, totals }) => (
            <tr key={side} className="border-t border-gray-800/60">
              <td className="pr-3 py-2 font-bold text-white text-[13px] sticky left-0 bg-gray-900/95">
                {label}
              </td>
              {innings.map((inn) => {
                const val = inn[side]?.runs;
                return (
                  <td
                    key={inn.num}
                    className="text-center px-1.5 py-2 text-gray-300 tabular-nums"
                  >
                    {val ?? "–"}
                  </td>
                );
              })}
              <td className="text-center px-2 py-2 font-bold text-white tabular-nums border-l border-gray-700/40">
                {totals.runs}
              </td>
              <td className="text-center px-2 py-2 text-gray-400 tabular-nums">{totals.hits}</td>
              <td className="text-center px-2 py-2 text-gray-400 tabular-nums">{totals.errors}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Pitchers Card ────────────────────────────────────────────────────────────

function PitcherRow({ pitcher }: { pitcher: BoxscorePlayer }) {
  const pt = pitcher.pitching;
  if (!pt) return null;
  const hasDecision = pt.wins > 0 || pt.losses > 0 || pt.saves > 0;
  return (
    <div className="py-2.5 border-b border-gray-700/25 last:border-0">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-1.5 mb-0.5">
            <span className="text-[13px] font-semibold text-white truncate">{pitcher.name}</span>
            {hasDecision && pt.note && (
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                pt.wins > 0
                  ? "bg-green-500/15 text-green-400 border border-green-500/20"
                  : pt.losses > 0
                  ? "bg-red-500/15 text-red-400 border border-red-500/20"
                  : "bg-blue-500/15 text-blue-400 border border-blue-500/20"
              }`}>
                {pt.note}
              </span>
            )}
          </div>
          <div className="text-xs text-gray-500">
            {pt.ip} IP · {pt.er} ER · {pt.k} K · {pt.bb} BB · {pt.h} H
            {pt.pitches > 0 && ` · ${pt.pitches} P`}
          </div>
        </div>
      </div>
    </div>
  );
}

function PitchersCard({
  pitchers,
  label,
}: {
  pitchers: BoxscorePlayer[];
  label: string;
}) {
  // Show starter + any pitcher with a decision
  const starter = pitchers[0];
  const notableOthers = pitchers.slice(1).filter(
    (p) =>
      (p.pitching?.wins ?? 0) > 0 ||
      (p.pitching?.losses ?? 0) > 0 ||
      (p.pitching?.saves ?? 0) > 0
  );
  const shown = starter
    ? [starter, ...notableOthers.filter((p) => p.id !== starter.id)]
    : notableOthers;

  if (shown.length === 0) return null;

  return (
    <div>
      <p className="text-[10px] font-bold text-gray-600 uppercase tracking-widest mb-2">{label}</p>
      {shown.map((p) => (
        <PitcherRow key={p.id} pitcher={p} />
      ))}
    </div>
  );
}

// ─── Batters Card ─────────────────────────────────────────────────────────────

function BatterRow({ batter }: { batter: BoxscorePlayer }) {
  const b = batter.batting;
  if (!b || b.ab === 0) return null;

  const extras: string[] = [];
  if (b.hr > 0) extras.push(`${b.hr}HR`);
  if (b.rbi > 0) extras.push(`${b.rbi}RBI`);
  if (b.doubles > 0) extras.push(`${b.doubles}2B`);
  if (b.triples > 0) extras.push(`${b.triples}3B`);
  if (b.bb > 0) extras.push(`${b.bb}BB`);
  if (b.k > 0) extras.push(`${b.k}K`);

  return (
    <div className="flex items-center py-2 border-b border-gray-700/25 last:border-0 gap-3">
      <span className="text-[13px] font-medium text-white flex-1 truncate">{batter.name}</span>
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-sm font-bold text-white tabular-nums">
          {b.h}-{b.ab}
        </span>
        {extras.length > 0 && (
          <span className="text-xs text-gray-500 tabular-nums">{extras.join(", ")}</span>
        )}
      </div>
    </div>
  );
}

function TopBattersCard({
  batters,
  label,
}: {
  batters: BoxscorePlayer[];
  label: string;
}) {
  // Show the top 5 batters by H + HR (exclude those with 0 AB)
  const active = batters
    .filter((b) => (b.batting?.ab ?? 0) > 0)
    .sort(
      (a, b) =>
        (b.batting!.h + b.batting!.hr * 3) - (a.batting!.h + a.batting!.hr * 3)
    )
    .slice(0, 5);

  if (active.length === 0) return null;

  return (
    <div>
      <p className="text-[10px] font-bold text-gray-600 uppercase tracking-widest mb-2">{label}</p>
      {active.map((b) => (
        <BatterRow key={b.id} batter={b} />
      ))}
    </div>
  );
}

// ─── Status badge ─────────────────────────────────────────────────────────────

function GameStatusBadge({ game }: { game: Game }) {
  if (game.status === "live") {
    return (
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-green-400 uppercase tracking-widest">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          Live
        </span>
        {game.inning && (
          <span className="text-xs text-gray-500">{game.inning}</span>
        )}
      </div>
    );
  }
  if (game.status === "final") {
    return (
      <span className="text-xs font-medium text-gray-500 uppercase tracking-widest">Final</span>
    );
  }
  return (
    <span className="text-xs text-gray-500">{game.startTime}</span>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function DetailSkeleton() {
  return (
    <div className="animate-pulse space-y-3 px-4">
      <div className="h-24 rounded-2xl bg-gray-800/70 border border-gray-700/40" />
      <div className="h-32 rounded-2xl bg-gray-800/70 border border-gray-700/40" />
      <div className="h-48 rounded-2xl bg-gray-800/70 border border-gray-700/40" />
      <div className="h-48 rounded-2xl bg-gray-800/70 border border-gray-700/40" />
    </div>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export function GameDetailScreen({ game, onBack }: GameDetailScreenProps) {
  const { data: boxscore, isLoading, isError } = useBoxscore(game.id);

  const awayScore = boxscore?.linescore?.away.runs ?? game.awayScore;
  const homeScore = boxscore?.linescore?.home.runs ?? game.homeScore;
  const hasScore = awayScore !== undefined && homeScore !== undefined;

  return (
    <div className="min-h-screen">
      {/* Back bar */}
      <div
        className="sticky z-20 bg-gray-950/95 backdrop-blur-sm border-b border-gray-800/60 px-4 flex items-center gap-3 py-3"
        style={{ top: "env(safe-area-inset-top)" }}
      >
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-blue-400 text-sm font-medium active:opacity-60"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
          </svg>
          Games
        </button>
        <GameStatusBadge game={game} />
      </div>

      {/* Score hero */}
      <div className="px-4 pt-6 pb-5">
        <div className="flex items-center justify-between gap-4">
          {/* Away */}
          <div className="flex-1 text-left">
            <div className="text-3xl font-black tracking-wide text-white mb-1">
              {game.awayTeamAbbr}
            </div>
            <div className="text-sm text-gray-500 leading-tight">{game.awayTeam}</div>
          </div>

          {/* Score */}
          <div className="flex items-center gap-3 shrink-0">
            {hasScore ? (
              <>
                <span
                  className={`text-5xl font-black tabular-nums leading-none ${
                    game.status === "final" && awayScore! < homeScore!
                      ? "text-gray-600"
                      : "text-white"
                  }`}
                >
                  {awayScore}
                </span>
                <span className="text-2xl text-gray-700 font-light">–</span>
                <span
                  className={`text-5xl font-black tabular-nums leading-none ${
                    game.status === "final" && homeScore! < awayScore!
                      ? "text-gray-600"
                      : "text-white"
                  }`}
                >
                  {homeScore}
                </span>
              </>
            ) : (
              <span className="text-xl font-semibold text-gray-400">
                {game.startTime}
              </span>
            )}
          </div>

          {/* Home */}
          <div className="flex-1 text-right">
            <div className="text-3xl font-black tracking-wide text-white mb-1">
              {game.homeTeamAbbr}
            </div>
            <div className="text-sm text-gray-500 leading-tight">{game.homeTeam}</div>
          </div>
        </div>
      </div>

      {isLoading && <DetailSkeleton />}

      {isError && (
        <div className="px-4 py-12 text-center">
          <p className="text-gray-500 text-sm">Couldn't load game details</p>
        </div>
      )}

      {boxscore && (
        <div className="px-4 pb-8 space-y-3">
          {/* Line score */}
          {boxscore.linescore && boxscore.linescore.innings.length > 0 && (
            <div className="rounded-2xl border border-gray-700/40 bg-gray-900 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-700/40">
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">
                  Line Score
                </h3>
              </div>
              <div className="px-4 py-3">
                <LinescoreTable
                  linescore={boxscore.linescore}
                  awayAbbr={game.awayTeamAbbr}
                  homeAbbr={game.homeTeamAbbr}
                />
              </div>
            </div>
          )}

          {/* Pitchers */}
          {(boxscore.away.pitchers.length > 0 || boxscore.home.pitchers.length > 0) && (
            <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-700/40">
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">
                  Pitching
                </h3>
              </div>
              <div className="px-4 py-2 space-y-4">
                {boxscore.away.pitchers.length > 0 && (
                  <PitchersCard
                    pitchers={boxscore.away.pitchers}
                    label={game.awayTeamAbbr}
                  />
                )}
                {boxscore.home.pitchers.length > 0 && (
                  <PitchersCard
                    pitchers={boxscore.home.pitchers}
                    label={game.homeTeamAbbr}
                  />
                )}
              </div>
            </div>
          )}

          {/* Batters — both teams */}
          {(boxscore.away.batters.length > 0 || boxscore.home.batters.length > 0) && (
            <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-700/40">
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">
                  Hitting
                </h3>
              </div>
              <div className="px-4 py-2 space-y-4">
                {boxscore.away.batters.length > 0 && (
                  <TopBattersCard
                    batters={boxscore.away.batters}
                    label={game.awayTeamAbbr}
                  />
                )}
                {boxscore.home.batters.length > 0 && (
                  <TopBattersCard
                    batters={boxscore.home.batters}
                    label={game.homeTeamAbbr}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
