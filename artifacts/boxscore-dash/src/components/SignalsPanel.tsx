import { useTeamSignals } from "@/hooks/useTeamSignals";
import {
  classifyHotSignal,
  classifyColdSignal,
  getWatchlistAlert,
  topN,
} from "@/utils/ratings";
import type { TeamSignalData, WatchlistAlert } from "@/types";

// ─── Shared sub-components ───────────────────────────────────────────────────

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="px-4 py-3 border-b border-gray-700/40">
      <h3 className="text-xs font-bold text-gray-400 tracking-widest uppercase">
        {title}
      </h3>
    </div>
  );
}

function TeamRow({
  abbr,
  team,
  last10Wins,
  last10Losses,
  streakCode,
  runDiffLast10,
  gamesSampled,
  isApproximated,
  badge,
  badgeColor,
  sub,
}: {
  abbr: string;
  team: string;
  last10Wins: number;
  last10Losses: number;
  streakCode: string;
  runDiffLast10: number;
  gamesSampled: number;
  isApproximated: boolean;
  badge: string;
  badgeColor: string;
  sub?: string;
}) {
  const rdSign = runDiffLast10 >= 0 ? "+" : "";
  // Label shows actual sample size: "L10" mid-season, "L6" early-season, etc.
  const gameLabel = `L${gamesSampled}`;

  return (
    <div className="px-4 py-3.5 border-b border-gray-700/25 last:border-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2 mb-1">
            <span className="text-[15px] font-bold text-white tracking-wide">{abbr}</span>
            <span className="text-xs text-gray-500 truncate">{team}</span>
            {/* Approximated data warning — only shown in degraded mode */}
            {isApproximated && (
              <span className="text-[9px] font-semibold text-yellow-600 bg-yellow-500/10 border border-yellow-600/20 px-1.5 py-0.5 rounded-full">
                ~est
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span>{gameLabel}: {last10Wins}-{last10Losses}</span>
            <span>Streak: {streakCode}</span>
            <span>RD: {rdSign}{runDiffLast10}</span>
          </div>
          {sub && <p className="text-xs text-gray-600 mt-1">{sub}</p>}
        </div>
        <span className={`shrink-0 text-[10px] font-bold tracking-wide px-2 py-0.5 rounded-full ${badgeColor}`}>
          {badge}
        </span>
      </div>
    </div>
  );
}

function AlertRow({ alert }: { alert: WatchlistAlert }) {
  const colors: Record<string, string> = {
    "Buy Low Candidate": "bg-blue-500/15 text-blue-400 border border-blue-500/20",
    Overheated: "bg-red-500/15 text-red-400 border border-red-500/20",
    "Close Watch": "bg-yellow-500/15 text-yellow-400 border border-yellow-500/20",
  };
  return (
    <div className="px-4 py-3.5 border-b border-gray-700/25 last:border-0">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2 mb-0.5">
            <span className="text-[15px] font-bold text-white tracking-wide">
              {alert.abbr}
            </span>
            <span className="text-xs text-gray-500 truncate">{alert.team}</span>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">{alert.explanation}</p>
        </div>
        <span
          className={`shrink-0 text-[10px] font-bold tracking-wide px-2 py-0.5 rounded-full whitespace-nowrap ${
            colors[alert.alertType] ?? "bg-gray-700 text-gray-400"
          }`}
        >
          {alert.alertType}
        </span>
      </div>
    </div>
  );
}

function SignalCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden mb-3">
      {children}
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="px-4 py-6 text-center text-xs text-gray-600">{label}</div>
  );
}

function SignalsSkeleton() {
  return (
    <div className="space-y-3">
      {[...Array(4)].map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden animate-pulse"
        >
          <div className="px-4 py-3 border-b border-gray-700/40">
            <div className="w-28 h-3 bg-gray-700 rounded" />
          </div>
          {[...Array(3)].map((_, j) => (
            <div key={j} className="px-4 py-4 border-b border-gray-700/25 last:border-0">
              <div className="flex justify-between">
                <div className="space-y-2 flex-1">
                  <div className="w-20 h-4 bg-gray-700 rounded" />
                  <div className="w-40 h-3 bg-gray-700/60 rounded" />
                </div>
                <div className="w-16 h-5 bg-gray-700/60 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ─── Main panel ──────────────────────────────────────────────────────────────

export function SignalsPanel() {
  const { data: teams, isLoading, isError } = useTeamSignals();

  if (isLoading) return <SignalsSkeleton />;

  if (isError || !teams) {
    return (
      <div className="text-center py-10 text-gray-500 text-sm">
        Signals unavailable
      </div>
    );
  }

  // Show a banner if any teams are using the degraded approximated fallback
  const anyApproximated = teams.some((t) => t.isApproximated);

  // A. Hottest teams — top 3 by rating among qualifying hot teams
  const hotTeams = topN<TeamSignalData>(
    teams,
    3,
    (t) => classifyHotSignal(t) !== null,
    (t) => t.rating
  );

  // B. Cooling off — top 3 worst by rating among qualifying cold teams
  const coldTeams = topN<TeamSignalData>(
    teams,
    3,
    (t) => classifyColdSignal(t) !== null,
    (t) => -t.rating // lowest rating first
  );

  // C. Best run differential trend — top 3 by runDiffLast10
  const runDiffTop = topN<TeamSignalData>(
    teams,
    3,
    () => true,
    (t) => t.runDiffLast10
  );

  // D. Watchlist alerts — up to 3, deduplicated
  const watchlist: WatchlistAlert[] = [];
  for (const t of teams) {
    if (watchlist.length >= 3) break;
    const alert = getWatchlistAlert(t);
    if (alert) watchlist.push(alert);
  }

  const hotBadgeColor = (t: TeamSignalData) =>
    classifyHotSignal(t) === "Very Hot"
      ? "bg-orange-500/20 text-orange-400 border border-orange-500/25"
      : "bg-green-500/20 text-green-400 border border-green-500/25";

  const coldBadgeColor = (t: TeamSignalData) =>
    classifyColdSignal(t) === "Cold"
      ? "bg-red-500/20 text-red-400 border border-red-500/25"
      : "bg-yellow-500/20 text-yellow-500 border border-yellow-500/25";

  return (
    <div>
      {/* Degraded-mode warning — only appears when real form fetch fails */}
      {anyApproximated && (
        <div className="mb-3 px-4 py-2.5 rounded-xl border border-yellow-600/25 bg-yellow-500/8 text-[11px] text-yellow-600">
          Run differential is estimated from season stats — real game-log fetch unavailable.
        </div>
      )}

      {/* A. Hottest Teams */}
      <SignalCard>
        <SectionHeader title="Hottest Teams" />
        {hotTeams.length === 0 ? (
          <EmptyState label="No qualifying hot teams right now" />
        ) : (
          hotTeams.map((t) => (
            <TeamRow
              key={t.teamId}
              abbr={t.abbr}
              team={t.team}
              last10Wins={t.last10Wins}
              last10Losses={t.last10Losses}
              streakCode={t.streakCode}
              runDiffLast10={t.runDiffLast10}
              gamesSampled={t.gamesSampled}
              isApproximated={t.isApproximated}
              badge={classifyHotSignal(t)!}
              badgeColor={hotBadgeColor(t)}
            />
          ))
        )}
      </SignalCard>

      {/* B. Cooling Off */}
      <SignalCard>
        <SectionHeader title="Cooling Off" />
        {coldTeams.length === 0 ? (
          <EmptyState label="No qualifying cold teams right now" />
        ) : (
          coldTeams.map((t) => (
            <TeamRow
              key={t.teamId}
              abbr={t.abbr}
              team={t.team}
              last10Wins={t.last10Wins}
              last10Losses={t.last10Losses}
              streakCode={t.streakCode}
              runDiffLast10={t.runDiffLast10}
              gamesSampled={t.gamesSampled}
              isApproximated={t.isApproximated}
              badge={classifyColdSignal(t)!}
              badgeColor={coldBadgeColor(t)}
            />
          ))
        )}
      </SignalCard>

      {/* C. Best Run Differential Trend */}
      <SignalCard>
        <SectionHeader title="Best Run Differential Trend" />
        {runDiffTop.map((t) => (
          <TeamRow
            key={t.teamId}
            abbr={t.abbr}
            team={t.team}
            last10Wins={t.last10Wins}
            last10Losses={t.last10Losses}
            streakCode={t.streakCode}
            runDiffLast10={t.runDiffLast10}
            gamesSampled={t.gamesSampled}
            isApproximated={t.isApproximated}
            badge={`${t.runDiffLast10 >= 0 ? "+" : ""}${t.runDiffLast10} / L${t.gamesSampled}`}
            badgeColor="bg-blue-500/15 text-blue-400 border border-blue-500/20"
            sub="Strong underlying form"
          />
        ))}
      </SignalCard>

      {/* D. Watchlist Alerts */}
      <SignalCard>
        <SectionHeader title="Watchlist Alerts" />
        {watchlist.length === 0 ? (
          <EmptyState label="No alerts to show right now" />
        ) : (
          watchlist.map((alert, i) => <AlertRow key={i} alert={alert} />)
        )}
      </SignalCard>
    </div>
  );
}
