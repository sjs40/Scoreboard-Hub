import { useState } from "react";
import { useBoxscore } from "@/hooks/useBoxscore";
import { useGameInterpretation } from "@/hooks/useGameInterpretation";
import { useGameOverview } from "@/hooks/useGameOverview";
import { useScoringPlays } from "@/hooks/useScoringPlays";
import { useDeepDive } from "@/hooks/useDeepDive";
import { ScoringPlaysCard } from "@/components/ScoringPlaysCard";
import { GameSummaryStripCard } from "@/components/overview/GameSummaryStripCard";
import { WinProfileTagsCard } from "@/components/overview/WinProfileTagsCard";
import { TeamComparisonCard } from "@/components/overview/TeamComparisonCard";
import { GameControlPressureCard } from "@/components/overview/GameControlPressureCard";
import { DeepDiveSection } from "@/components/deepDive/DeepDiveSection";
import type { Game, BoxscorePlayer, LinescoreData } from "@/types";
import type {
  GameInterpretation,
  ImpactPlayer,
  GameFeelResult,
  TurningPoint,
  TeamPressureNote,
  WhyItMatteredResult,
  SurprisingStat,
} from "@/utils/gameInterpretation";

type Section = "overview" | "explain" | "deep-dive" | "plays";

interface GameDetailScreenProps {
  game: Game;
  onBack: () => void;
}

// ─── Shared card wrapper ──────────────────────────────────────────────────────

function DetailCard({
  title,
  children,
  titleRight,
}: {
  title: string;
  children: React.ReactNode;
  titleRight?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-700/40 flex items-center justify-between">
        <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">{title}</h3>
        {titleRight}
      </div>
      <div className="px-4 py-3">{children}</div>
    </div>
  );
}

// ─── Color maps (easy to tune) ────────────────────────────────────────────────

const FEEL_COLORS: Record<string, string> = {
  "Thriller":              "text-orange-400",
  "Tight Game":            "text-blue-400",
  "Competitive":           "text-gray-300",
  "Mostly Controlled":     "text-gray-500",
  "Not Really a Contest":  "text-gray-600",
};

const FLAG_CHIP_COLORS: Record<string, string> = {
  "Late Pressure":             "bg-red-500/15 text-red-400 border border-red-500/20",
  "Closer Than Final Score":   "bg-purple-500/15 text-purple-400 border border-purple-500/20",
  "Closer Score Than Game":    "bg-gray-600/25 text-gray-400 border border-gray-600/30",
};

const IMPACT_LABEL_COLORS: Record<string, string> = {
  "Big Night":        "bg-orange-500/20 text-orange-400 border border-orange-500/25",
  "Impact Bat":       "bg-blue-500/15 text-blue-400 border border-blue-500/20",
  "Quietly Strong":   "bg-green-500/15 text-green-400 border border-green-500/20",
  "Rough Night":      "bg-red-500/15 text-red-400 border border-red-500/20",
  "Dominant Start":   "bg-purple-500/15 text-purple-400 border border-purple-500/20",
  "Shutdown Relief":  "bg-teal-500/15 text-teal-400 border border-teal-500/20",
  "Got Hit Hard":     "bg-red-500/15 text-red-400 border border-red-500/20",
};

const PRESSURE_COLORS: Record<string, string> = {
  "Timely Hitting":    "bg-green-500/15 text-green-400 border border-green-500/20",
  "Efficient Scoring": "bg-blue-500/15 text-blue-400 border border-blue-500/20",
  "Threatened Often":  "bg-yellow-500/15 text-yellow-500 border border-yellow-500/20",
  "Missed Chances":    "bg-orange-500/15 text-orange-400 border border-orange-500/20",
  "Couldn't Cash In":  "bg-red-500/15 text-red-400 border border-red-500/20",
  "Wasteful":          "bg-red-500/15 text-red-400 border border-red-500/20",
};

const MATTER_TAG_COLORS: Record<string, string> = {
  "Division Battle":   "bg-red-500/15 text-red-400 border border-red-500/20",
  "Streak Snapped":    "bg-purple-500/15 text-purple-400 border border-purple-500/20",
  "Rubber Match":      "bg-purple-500/15 text-purple-400 border border-purple-500/20",
  "Bounce-Back Win":   "bg-green-500/15 text-green-400 border border-green-500/20",
  "Statement Win":     "bg-amber-500/15 text-amber-400 border border-amber-500/20",
  "Ace Duel":          "bg-blue-500/15 text-blue-400 border border-blue-500/20",
  "Needed Win":        "bg-orange-500/15 text-orange-400 border border-orange-500/20",
  "Momentum Builder":  "bg-teal-500/15 text-teal-400 border border-teal-500/20",
};

// ─── Game Feel card ───────────────────────────────────────────────────────────

function GameFeelCard({ feel }: { feel: GameFeelResult }) {
  const labelColor = FEEL_COLORS[feel.primaryLabel] ?? "text-gray-300";
  return (
    <DetailCard title="Game Feel">
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className={`text-xl font-black tracking-tight ${labelColor}`}>
          {feel.primaryLabel}
        </span>
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          {feel.supportingFlags.map((flag) => (
            <span
              key={flag}
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${FLAG_CHIP_COLORS[flag] ?? "bg-gray-700/50 text-gray-400"}`}
            >
              {flag}
            </span>
          ))}
        </div>
      </div>
      <p className="text-xs text-gray-400 leading-relaxed">{feel.summary}</p>
      {/* Tension meter */}
      <div className="mt-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[9px] text-gray-600 uppercase tracking-widest">Tension</span>
          <span className="text-[10px] font-bold text-gray-500">{feel.tensionScore}/100</span>
        </div>
        <div className="h-1 rounded-full bg-gray-700/60 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              feel.tensionScore >= 75 ? "bg-orange-500" :
              feel.tensionScore >= 55 ? "bg-blue-500" :
              feel.tensionScore >= 35 ? "bg-gray-500" : "bg-gray-700"
            }`}
            style={{ width: `${feel.tensionScore}%` }}
          />
        </div>
      </div>
    </DetailCard>
  );
}

// ─── Turning Point card ───────────────────────────────────────────────────────

function TurningPointCard({ tp, game }: { tp: TurningPoint; game: Game }) {
  // Resolve team name from half-inning
  const battingAbbr = tp.halfInning === "top" ? game.awayTeamAbbr : game.homeTeamAbbr;
  const halfLabel = tp.halfInning === "top" ? "Top" : "Bot";
  const inningLabel = `${halfLabel} ${tp.inning}${ordinal(tp.inning)}`;

  return (
    <DetailCard title="Turning Point">
      <div className="flex items-start gap-3">
        <div className="shrink-0 mt-0.5">
          <div className="w-8 h-8 rounded-lg bg-gray-700/60 flex items-center justify-center">
            <span className="text-[10px] font-bold text-gray-400">{battingAbbr}</span>
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2 mb-1">
            <span className="text-[13px] font-bold text-white">{tp.playerName}</span>
            <span className="text-[10px] font-semibold text-gray-500 bg-gray-700/50 px-1.5 py-0.5 rounded">
              {tp.eventType}
            </span>
          </div>
          <p className="text-[11px] text-gray-500 mb-1.5 leading-relaxed">{inningLabel}</p>
          <p className="text-xs text-gray-400 leading-relaxed">{tp.shortWhyItMattered}</p>
        </div>
      </div>
    </DetailCard>
  );
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

// ─── Impact Players card ──────────────────────────────────────────────────────

function ImpactPlayerRow({ player }: { player: ImpactPlayer }) {
  const badgeColor = IMPACT_LABEL_COLORS[player.label] ?? "bg-gray-700/50 text-gray-400";
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-gray-700/20 last:border-0">
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-0.5">
          <span className="text-[13px] font-semibold text-white truncate">{player.playerName}</span>
          <span className="text-[10px] text-gray-600 shrink-0">{player.teamAbbr}</span>
        </div>
        <p className="text-[11px] text-gray-500 font-mono tabular-nums">{player.compactStatLine}</p>
      </div>
      <div className="shrink-0 flex flex-col items-end gap-1">
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${badgeColor}`}>
          {player.label}
        </span>
        <span className="text-[9px] text-gray-700 tabular-nums">
          {player.impactScore > 0 ? "+" : ""}{player.impactScore}
        </span>
      </div>
    </div>
  );
}

function ImpactPlayersCard({ interp }: { interp: GameInterpretation }) {
  const { topPerformers, toughNights } = interp.impactPlayers;
  if (topPerformers.length === 0 && toughNights.length === 0) return null;

  return (
    <DetailCard title="Impact Players">
      {topPerformers.length > 0 && (
        <div className="mb-3">
          <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest mb-1">
            Top Performers
          </p>
          {topPerformers.map((p) => (
            <ImpactPlayerRow key={p.playerId} player={p} />
          ))}
        </div>
      )}
      {toughNights.length > 0 && (
        <div>
          <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest mb-1">
            Tough Nights
          </p>
          {toughNights.map((p) => (
            <ImpactPlayerRow key={p.playerId} player={p} />
          ))}
        </div>
      )}
    </DetailCard>
  );
}

// ─── Team Pressure card ───────────────────────────────────────────────────────

function PressureTeamRow({ note }: { note: TeamPressureNote }) {
  const chip = PRESSURE_COLORS[note.noteLabel] ?? "bg-gray-700/50 text-gray-400";
  const stats = note.supportingStats;
  const rispStr = stats.rispAB > 0 ? `${stats.rispHits}-for-${stats.rispAB} RISP` : null;

  return (
    <div className="py-3 border-b border-gray-700/20 last:border-0">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[13px] font-bold text-white">{note.teamAbbr}</span>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${chip}`}>
              {note.noteLabel}
            </span>
          </div>
          <p className="text-xs text-gray-400 leading-relaxed mb-1.5">{note.shortExplanation}</p>
          <div className="flex items-center gap-3 text-[10px] text-gray-600">
            <span>{stats.lob} LOB</span>
            {rispStr && <span>{rispStr}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

function TeamPressureCard({ interp }: { interp: GameInterpretation }) {
  return (
    <DetailCard title="Team Pressure">
      <PressureTeamRow note={interp.teamPressure.away} />
      <PressureTeamRow note={interp.teamPressure.home} />
    </DetailCard>
  );
}

// ─── Why This Game Mattered card ──────────────────────────────────────────────

function WhyItMatteredCard({ why }: { why: WhyItMatteredResult }) {
  const chipColor = MATTER_TAG_COLORS[why.tag] ?? "bg-gray-700/50 text-gray-400 border border-gray-700/40";
  return (
    <DetailCard title="Why It Mattered">
      <div className="flex items-start gap-3">
        <span className={`shrink-0 text-[11px] font-bold px-2 py-1 rounded-lg ${chipColor}`}>
          {why.tag}
        </span>
        <p className="text-xs text-gray-400 leading-relaxed pt-0.5">{why.shortExplanation}</p>
      </div>
    </DetailCard>
  );
}

// ─── Most Surprising Stat card ────────────────────────────────────────────────

function SurprisingStatCard({ stat }: { stat: SurprisingStat }) {
  return (
    <DetailCard title="Most Surprising Stat">
      <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-1">
        {stat.title}
      </p>
      <p className="text-sm font-bold text-white mb-1.5 leading-snug">{stat.statLine}</p>
      <p className="text-xs text-gray-400 leading-relaxed">{stat.shortExplanation}</p>
    </DetailCard>
  );
}

// ─── Interpretation skeleton (while play-by-play loads) ──────────────────────

function InterpretationSkeleton() {
  return (
    <div className="space-y-3 animate-pulse">
      {[44, 36, 56].map((h, i) => (
        <div
          key={i}
          className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden"
          style={{ minHeight: `${h * 2}px` }}
        >
          <div className="px-4 py-3 border-b border-gray-700/40">
            <div className="w-28 h-2.5 bg-gray-700 rounded" />
          </div>
          <div className="px-4 py-4 space-y-2.5">
            <div className="w-32 h-5 bg-gray-700 rounded" />
            <div className="w-full h-3 bg-gray-700/50 rounded" />
            <div className="w-3/4 h-3 bg-gray-700/50 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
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
            <th className="text-left pr-3 py-1.5 font-medium w-10 sticky left-0 bg-gray-900/95">&nbsp;</th>
            {innings.map((inn) => (
              <th key={inn.num} className="text-center px-1.5 py-1.5 font-medium w-6 tabular-nums">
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
              {innings.map((inn) => (
                <td key={inn.num} className="text-center px-1.5 py-2 text-gray-300 tabular-nums">
                  {inn[side]?.runs ?? "–"}
                </td>
              ))}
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

// ─── Key Stats (compact team stat summary) ────────────────────────────────────

function KeyStatsCard({ game, boxscore }: { game: Game; boxscore: ReturnType<typeof useBoxscore>["data"] }) {
  if (!boxscore) return null;
  const sides = [
    { abbr: game.awayTeamAbbr, team: boxscore.away },
    { abbr: game.homeTeamAbbr, team: boxscore.home },
  ];
  return (
    <DetailCard title="Key Stats">
      <div className="grid grid-cols-2 gap-4">
        {sides.map(({ abbr, team }) => {
          const rispStr = team.rispAB > 0 ? `${team.rispHits}-for-${team.rispAB}` : "—";
          const totalHR = team.batters.reduce((sum, b) => sum + (b.batting?.hr ?? 0), 0);
          return (
            <div key={abbr}>
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">{abbr}</p>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-600">LOB</span>
                  <span className="text-gray-300 font-medium tabular-nums">{team.lob}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">RISP</span>
                  <span className="text-gray-300 font-medium tabular-nums">{rispStr}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">HR</span>
                  <span className="text-gray-300 font-medium tabular-nums">{totalHR}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Errors</span>
                  <span className="text-gray-300 font-medium tabular-nums">{team.errors}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </DetailCard>
  );
}

// ─── Pitchers / Batters cards (unchanged logic) ───────────────────────────────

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

function PitchersCard({ pitchers, label }: { pitchers: BoxscorePlayer[]; label: string }) {
  const starter = pitchers[0];
  const notableOthers = pitchers.slice(1).filter(
    (p) => (p.pitching?.wins ?? 0) > 0 || (p.pitching?.losses ?? 0) > 0 || (p.pitching?.saves ?? 0) > 0
  );
  const shown = starter ? [starter, ...notableOthers.filter((p) => p.id !== starter.id)] : notableOthers;
  if (shown.length === 0) return null;
  return (
    <div>
      <p className="text-[10px] font-bold text-gray-600 uppercase tracking-widest mb-2">{label}</p>
      {shown.map((p) => <PitcherRow key={p.id} pitcher={p} />)}
    </div>
  );
}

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
        <span className="text-sm font-bold text-white tabular-nums">{b.h}-{b.ab}</span>
        {extras.length > 0 && (
          <span className="text-xs text-gray-500 tabular-nums">{extras.join(", ")}</span>
        )}
      </div>
    </div>
  );
}

function TopBattersCard({ batters, label }: { batters: BoxscorePlayer[]; label: string }) {
  const active = batters
    .filter((b) => (b.batting?.ab ?? 0) > 0)
    .sort((a, b) => (b.batting!.h + b.batting!.hr * 3) - (a.batting!.h + a.batting!.hr * 3))
    .slice(0, 5);
  if (active.length === 0) return null;
  return (
    <div>
      <p className="text-[10px] font-bold text-gray-600 uppercase tracking-widest mb-2">{label}</p>
      {active.map((b) => <BatterRow key={b.id} batter={b} />)}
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
        {game.inning && <span className="text-xs text-gray-500">{game.inning}</span>}
      </div>
    );
  }
  if (game.status === "final") {
    return <span className="text-xs font-medium text-gray-500 uppercase tracking-widest">Final</span>;
  }
  return <span className="text-xs text-gray-500">{game.startTime}</span>;
}

// ─── Full-page skeleton ───────────────────────────────────────────────────────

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
  const [activeSection, setActiveSection] = useState<Section>("overview");

  const { data: boxscore, isLoading, isError } = useBoxscore(game.id);
  const { data: interp, isLoading: interpLoading } = useGameInterpretation(boxscore);
  const overview = useGameOverview(boxscore, interp?.gameFeel.primaryLabel);
  const { data: deepDive, isLoading: deepDiveLoading } = useDeepDive(boxscore);

  const isFinalOrLive = game.status === "final" || game.status === "live";
  const { data: scoringPlaysData } = useScoringPlays(game.id, isFinalOrLive);

  const awayScore = boxscore?.linescore?.away.runs ?? game.awayScore;
  const homeScore = boxscore?.linescore?.home.runs ?? game.homeScore;
  const hasScore  = awayScore !== undefined && homeScore !== undefined;

  const hasPlays = (scoringPlaysData?.plays.length ?? 0) > 0;

  // Tab definitions — Plays is only shown once we know there are plays
  const TABS: { id: Section; label: string }[] = [
    { id: "overview",  label: "Overview"  },
    { id: "explain",   label: "Explain"   },
    { id: "deep-dive", label: "Deep Dive" },
    ...(hasPlays ? [{ id: "plays" as Section, label: "Plays" }] : []),
  ];

  return (
    <div className="min-h-screen">

      {/* ── Sticky header: back bar + sub-nav ── */}
      <div className="sticky z-20" style={{ top: "env(safe-area-inset-top, 0px)" }}>

        {/* Back bar */}
        <div className="bg-gray-950/95 backdrop-blur-sm border-b border-gray-800/60 px-4 flex items-center gap-3 py-3">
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

        {/* Sub-nav — only for final/live games */}
        {isFinalOrLive && (
          <div className="flex bg-gray-950/95 backdrop-blur-sm border-b border-gray-800/50">
            {TABS.map((tab) => {
              const active = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveSection(tab.id)}
                  className={`flex-1 py-2.5 text-[11px] font-bold tracking-wide transition-colors relative ${
                    active ? "text-white" : "text-gray-600 active:text-gray-400"
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-[2px] rounded-full bg-blue-500" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Score hero — always visible */}
      <div className="px-4 pt-6 pb-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1 text-left">
            <div className="text-3xl font-black tracking-wide text-white mb-1">{game.awayTeamAbbr}</div>
            <div className="text-sm text-gray-500 leading-tight">{game.awayTeam}</div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {hasScore ? (
              <>
                <span className={`text-5xl font-black tabular-nums leading-none ${
                  game.status === "final" && awayScore! < homeScore! ? "text-gray-600" : "text-white"
                }`}>{awayScore}</span>
                <span className="text-2xl text-gray-700 font-light">–</span>
                <span className={`text-5xl font-black tabular-nums leading-none ${
                  game.status === "final" && homeScore! < awayScore! ? "text-gray-600" : "text-white"
                }`}>{homeScore}</span>
              </>
            ) : (
              <span className="text-xl font-semibold text-gray-400">{game.startTime}</span>
            )}
          </div>
          <div className="flex-1 text-right">
            <div className="text-3xl font-black tracking-wide text-white mb-1">{game.homeTeamAbbr}</div>
            <div className="text-sm text-gray-500 leading-tight">{game.homeTeam}</div>
          </div>
        </div>
      </div>

      {/* Full-page loading state */}
      {isLoading && <DetailSkeleton />}

      {isError && (
        <div className="px-4 py-12 text-center">
          <p className="text-gray-500 text-sm">Couldn't load game details</p>
        </div>
      )}

      {/* ── Section content (only once boxscore available) ── */}
      {boxscore && isFinalOrLive && (
        <>

          {/* ── OVERVIEW ────────────────────────────────────────── */}
          {activeSection === "overview" && (
            <div className="px-4 pb-8 space-y-3">

              {/* Interpretation skeleton while loading */}
              {interpLoading && !interp && <InterpretationSkeleton />}

              {/* A. Game Summary Strip */}
              {overview && (
                <GameSummaryStripCard strip={overview.gameSummaryStrip} />
              )}

              {interp && (
                <>
                  {/* B. Game Feel */}
                  <GameFeelCard feel={interp.gameFeel} />

                  {/* C. Why This Game Mattered — hide if null or weak */}
                  {interp.whyItMattered && (
                    <WhyItMatteredCard why={interp.whyItMattered} />
                  )}

                  {/* D. Most Surprising Stat */}
                  {interp.mostSurprisingStat && (
                    <SurprisingStatCard stat={interp.mostSurprisingStat} />
                  )}
                </>
              )}

              {/* E. Win Profile Tags */}
              {overview && overview.winProfileTags.winnerTags.length > 0 && (
                <WinProfileTagsCard result={overview.winProfileTags} />
              )}

              {/* F. Team Comparison */}
              {overview && (
                <TeamComparisonCard comparison={overview.teamComparison} />
              )}

              {/* G. Game Control + Pressure vs Conversion */}
              {overview && (
                <GameControlPressureCard overview={overview} />
              )}
            </div>
          )}

          {/* ── EXPLAIN ─────────────────────────────────────────── */}
          {activeSection === "explain" && (
            <div className="px-4 pb-8 space-y-3">
              {interpLoading && !interp && <InterpretationSkeleton />}

              {interp && (
                <>
                  {interp.turningPoint && (
                    <TurningPointCard tp={interp.turningPoint} game={game} />
                  )}
                  <ImpactPlayersCard interp={interp} />
                  <TeamPressureCard interp={interp} />
                </>
              )}

              {!interpLoading && !interp && (
                <div className="py-12 text-center">
                  <p className="text-gray-600 text-sm">Analysis unavailable</p>
                </div>
              )}
            </div>
          )}

          {/* ── DEEP DIVE ───────────────────────────────────────── */}
          {activeSection === "deep-dive" && (
            <div className="px-4 pb-8 space-y-3">

              {/* Analytics accordions — loading skeleton */}
              {deepDiveLoading && !deepDive && (
                <div className="space-y-2.5 animate-pulse">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-12 rounded-2xl border border-gray-700/40 bg-gray-800/70" />
                  ))}
                </div>
              )}

              {/* Analytics accordions — live data */}
              {deepDive && (
                <DeepDiveSection
                  deepDive={deepDive}
                  boxscore={boxscore}
                  awayAbbr={game.awayTeamAbbr}
                  homeAbbr={game.homeTeamAbbr}
                />
              )}

              {/* ── Raw stats below the accordion analytics ── */}

              {/* Line Score */}
              {boxscore.linescore && boxscore.linescore.innings.length > 0 && (
                <div className="rounded-2xl border border-gray-700/40 bg-gray-900 overflow-hidden">
                  <div className="px-4 py-3 border-b border-gray-700/40">
                    <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Line Score</h3>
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

              {/* Key Stats */}
              <KeyStatsCard game={game} boxscore={boxscore} />

              {/* Pitching */}
              {(boxscore.away.pitchers.length > 0 || boxscore.home.pitchers.length > 0) && (
                <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
                  <div className="px-4 py-3 border-b border-gray-700/40">
                    <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Pitching</h3>
                  </div>
                  <div className="px-4 py-2 space-y-4">
                    {boxscore.away.pitchers.length > 0 && (
                      <PitchersCard pitchers={boxscore.away.pitchers} label={game.awayTeamAbbr} />
                    )}
                    {boxscore.home.pitchers.length > 0 && (
                      <PitchersCard pitchers={boxscore.home.pitchers} label={game.homeTeamAbbr} />
                    )}
                  </div>
                </div>
              )}

              {/* Hitting */}
              {(boxscore.away.batters.length > 0 || boxscore.home.batters.length > 0) && (
                <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
                  <div className="px-4 py-3 border-b border-gray-700/40">
                    <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Hitting</h3>
                  </div>
                  <div className="px-4 py-2 space-y-4">
                    {boxscore.away.batters.length > 0 && (
                      <TopBattersCard batters={boxscore.away.batters} label={game.awayTeamAbbr} />
                    )}
                    {boxscore.home.batters.length > 0 && (
                      <TopBattersCard batters={boxscore.home.batters} label={game.homeTeamAbbr} />
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── PLAYS ───────────────────────────────────────────── */}
          {activeSection === "plays" && hasPlays && (
            <div className="px-4 pb-8 space-y-3">
              <ScoringPlaysCard
                game={game}
                plays={scoringPlaysData!.plays}
                hasAnyVideo={scoringPlaysData!.hasAnyVideo}
              />
            </div>
          )}

        </>
      )}

      {/* Scheduled game — show minimal content below score hero */}
      {boxscore && !isFinalOrLive && (
        <div className="px-4 pb-8 space-y-3">
          {boxscore.linescore && boxscore.linescore.innings.length > 0 && (
            <div className="rounded-2xl border border-gray-700/40 bg-gray-900 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-700/40">
                <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Line Score</h3>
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
        </div>
      )}
    </div>
  );
}
