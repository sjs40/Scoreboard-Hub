/**
 * DeepDiveSection.tsx
 * Five collapsible accordion cards for the Deep Dive tab:
 *   1. Situational Hitting
 *   2. Pitching Breakdown
 *   3. Advanced Team Stats
 *   4. Missed Opportunity Log
 *   5. Player Deep Dive
 *
 * All cards start collapsed. Each header shows a one-line preview.
 */

import { useState } from "react";
import type { GameDeepDive } from "@/lib/deepDive";
import type {
  TeamSituationalHitting,
  TeamPitchingBreakdown,
  TeamAdvancedStats,
  TeamMissedOpportunities,
  MissedOpportunity,
  PitchingTag,
  HitterInterpretation,
  PitcherInterpretation,
} from "@/lib/deepDive";
import type { GameBoxscore } from "@/types";
import { VideoModal } from "@/components/VideoModal";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DeepDiveSectionProps {
  deepDive: GameDeepDive;
  boxscore: GameBoxscore;
  awayAbbr: string;
  homeAbbr: string;
}

// ─── Color maps ───────────────────────────────────────────────────────────────

const PITCHING_TAG_COLORS: Record<PitchingTag, string> = {
  "Starter Dominance":    "bg-purple-500/15 text-purple-400 border border-purple-500/20",
  "Quality Start":        "bg-green-500/15 text-green-400 border border-green-500/20",
  "Quality Start Wasted": "bg-orange-500/15 text-orange-400 border border-orange-500/20",
  "Short Outing":         "bg-red-500/15 text-red-400 border border-red-500/20",
  "Bullpen Held":         "bg-teal-500/15 text-teal-400 border border-teal-500/20",
  "Bullpen Leak":         "bg-orange-500/15 text-orange-400 border border-orange-500/20",
  "Late Collapse":        "bg-red-500/15 text-red-400 border border-red-500/20",
};

const HITTER_INTERP_COLORS: Record<HitterInterpretation, string> = {
  "Carried Offense":     "bg-orange-500/20 text-orange-400 border border-orange-500/25",
  "Big RBI Night":       "bg-blue-500/15 text-blue-400 border border-blue-500/20",
  "Quietly Productive":  "bg-green-500/15 text-green-400 border border-green-500/20",
  "Empty Line":          "bg-gray-700/40 text-gray-500 border border-gray-700/40",
  "Struggled":           "bg-red-500/15 text-red-400 border border-red-500/20",
};

const PITCHER_INTERP_COLORS: Record<PitcherInterpretation, string> = {
  "Dominant Start":        "bg-purple-500/15 text-purple-400 border border-purple-500/20",
  "Solid Outing":          "bg-green-500/15 text-green-400 border border-green-500/20",
  "Serviceable":           "bg-gray-700/40 text-gray-400 border border-gray-700/40",
  "Quality Start Wasted":  "bg-orange-500/15 text-orange-400 border border-orange-500/20",
  "High-Leverage Relief":  "bg-teal-500/15 text-teal-400 border border-teal-500/20",
  "Damage Outing":         "bg-red-500/15 text-red-400 border border-red-500/20",
  "Mop-Up":               "bg-gray-700/40 text-gray-500 border border-gray-700/40",
};

function fmtStat(n: number, decimals = 3): string {
  return n.toFixed(decimals).replace(/^0/, "");
}

function fmtPct(n: number): string {
  return `${(n * 100).toFixed(0)}%`;
}

// ─── Accordion base ───────────────────────────────────────────────────────────

function AccordionCard({
  title,
  preview,
  children,
}: {
  title: string;
  preview: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left active:opacity-70"
      >
        <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest shrink-0">
          {title}
        </h3>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] text-gray-500 truncate text-right leading-snug">
            {preview}
          </span>
          <svg
            className={`w-3.5 h-3.5 text-gray-600 shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
          </svg>
        </div>
      </button>
      {open && (
        <div className="border-t border-gray-700/40 px-4 py-3.5">
          {children}
        </div>
      )}
    </div>
  );
}

// Inline stat row for tables
function StatRow({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-gray-700/15 last:border-0">
      <span className="text-xs text-gray-600">{label}</span>
      <span className={`text-xs font-semibold tabular-nums ${muted ? "text-gray-500" : "text-gray-200"}`}>
        {value}
      </span>
    </div>
  );
}

// ─── 1. Situational Hitting ───────────────────────────────────────────────────

function SituationalTeamBlock({ data }: { data: TeamSituationalHitting }) {
  return (
    <div className="flex-1 min-w-0">
      <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">{data.abbr}</p>
      <div className="space-y-0">
        <StatRow label="RISP"        value={data.risp.display} />
        {data.twoOut.available    && <StatRow label="2-Out"      value={data.twoOut.display}    />}
        {data.late.available      && <StatRow label="Late (7+)"  value={data.late.display}      />}
        {data.menOn.available     && <StatRow label="Men On"     value={data.menOn.display}     />}
        {data.basesEmpty.available && <StatRow label="Empty"     value={data.basesEmpty.display} muted />}
      </div>
      <p className="mt-2.5 text-[11px] text-gray-500 italic">{data.interpretation}</p>
    </div>
  );
}

function SituationalHittingAccordion({
  away,
  home,
}: {
  away: TeamSituationalHitting;
  home: TeamSituationalHitting;
}) {
  const preview = `${away.abbr} ${away.risp.display} RISP · ${home.abbr} ${home.risp.display} RISP`;

  return (
    <AccordionCard title="Situational Hitting" preview={preview}>
      <div className="flex gap-5">
        <SituationalTeamBlock data={away} />
        <div className="w-px bg-gray-700/30 shrink-0" />
        <SituationalTeamBlock data={home} />
      </div>
    </AccordionCard>
  );
}

// ─── 2. Pitching Breakdown ────────────────────────────────────────────────────

const PITCHING_TAG_SHORT: Record<PitchingTag, string> = {
  "Starter Dominance":    "dominant start",
  "Quality Start":        "quality start",
  "Quality Start Wasted": "QS wasted",
  "Short Outing":         "early exit",
  "Bullpen Held":         "pen held",
  "Bullpen Leak":         "pen leaked",
  "Late Collapse":        "late collapse",
};

function PitchingTeamBlock({ data }: { data: TeamPitchingBreakdown }) {
  const { starter, bullpen, tags } = data;
  return (
    <div className="py-3 border-b border-gray-700/20 last:border-0">
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[12px] font-bold text-gray-200">{data.abbr}</span>
        <div className="flex gap-1 flex-wrap justify-end">
          {tags.slice(0, 2).map((tag) => (
            <span
              key={tag}
              className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${PITCHING_TAG_COLORS[tag] ?? "bg-gray-700/40 text-gray-500"}`}
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Starter line */}
      {starter && (
        <div className="mb-2">
          <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest mb-1">Starter</p>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[12px] font-medium text-white truncate">{starter.name}</span>
            {starter.note && (
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                starter.note.startsWith("W")
                  ? "bg-green-500/15 text-green-400"
                  : starter.note.startsWith("L")
                  ? "bg-red-500/15 text-red-400"
                  : "bg-blue-500/15 text-blue-400"
              }`}>
                {starter.note}
              </span>
            )}
          </div>
          <p className="text-[11px] text-gray-500 font-mono tabular-nums mt-0.5">
            {starter.ip} IP · {starter.er} ER · {starter.k} K · {starter.bb} BB · {starter.h} H
            {starter.pitches > 0 && ` · ${starter.pitches}P`}
          </p>
        </div>
      )}

      {/* Bullpen summary */}
      {bullpen.pitchers.length > 0 && (
        <div>
          <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest mb-1">
            Bullpen ({bullpen.pitchers.length})
          </p>
          <p className="text-[11px] text-gray-500 font-mono tabular-nums">
            {bullpen.totalIP} IP · {bullpen.er} ER · {bullpen.k} K · {bullpen.bb} BB · {bullpen.h} H
          </p>
        </div>
      )}
    </div>
  );
}

function PitchingBreakdownAccordion({
  away,
  home,
}: {
  away: TeamPitchingBreakdown;
  home: TeamPitchingBreakdown;
}) {
  const awayShort = away.tags[0] ? PITCHING_TAG_SHORT[away.tags[0]] : "—";
  const homeShort = home.tags[0] ? PITCHING_TAG_SHORT[home.tags[0]] : "—";
  const preview   = `${away.abbr}: ${awayShort} · ${home.abbr}: ${homeShort}`;

  return (
    <AccordionCard title="Pitching Breakdown" preview={preview}>
      <PitchingTeamBlock data={away} />
      <PitchingTeamBlock data={home} />
    </AccordionCard>
  );
}

// ─── 3. Advanced Team Stats ───────────────────────────────────────────────────

function AdvancedStatsTeamBlock({ data }: { data: TeamAdvancedStats }) {
  return (
    <div className="flex-1 min-w-0">
      <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">{data.abbr}</p>
      <div className="space-y-0">
        <StatRow label="OBP"  value={fmtStat(data.obp)} />
        <StatRow label="SLG"  value={fmtStat(data.slg)} />
        <StatRow label="OPS"  value={fmtStat(data.ops)} />
        <StatRow label="BB%"  value={fmtPct(data.bbRate)} />
        <StatRow label="K%"   value={fmtPct(data.kRate)} muted />
        <StatRow label="XBH"  value={String(data.extraBaseHits)} />
        <StatRow label="TB"   value={String(data.totalBases)} muted />
      </div>
      <p className="mt-2.5 text-[11px] text-gray-500 italic">{data.interpretation}</p>
    </div>
  );
}

function AdvancedStatsAccordion({
  away,
  home,
}: {
  away: TeamAdvancedStats;
  home: TeamAdvancedStats;
}) {
  const preview = `${away.abbr} ${fmtStat(away.ops)} OPS · ${home.abbr} ${fmtStat(home.ops)} OPS`;

  return (
    <AccordionCard title="Advanced Team Stats" preview={preview}>
      <div className="flex gap-5">
        <AdvancedStatsTeamBlock data={away} />
        <div className="w-px bg-gray-700/30 shrink-0" />
        <AdvancedStatsTeamBlock data={home} />
      </div>
    </AccordionCard>
  );
}

// ─── 4. Missed Opportunity Log ────────────────────────────────────────────────

function MissedOppTeamBlock({
  data,
  onWatch,
}: {
  data: TeamMissedOpportunities;
  onWatch: (opp: MissedOpportunity) => void;
}) {
  if (data.opportunities.length === 0) {
    return (
      <div>
        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-1">{data.abbr}</p>
        <p className="text-[11px] text-gray-600">No major missed chances</p>
      </div>
    );
  }
  return (
    <div>
      <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">{data.abbr}</p>
      <div className="space-y-3">
        {data.opportunities.map((opp, i) => (
          <div key={i} className="border-l-2 border-gray-700/50 pl-2.5">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-[10px] font-bold text-gray-600 tabular-nums">
                {opp.halfInning === "top" ? "▲" : "▼"}{opp.inning}
              </span>
              <span className="text-[11px] font-medium text-gray-300">{opp.baseOutState}</span>
            </div>
            <p className="text-[11px] text-gray-500 mb-0.5">{opp.result}</p>
            <p className="text-[10px] text-gray-600 italic leading-snug mb-1.5">{opp.shortWhyItMattered}</p>
            {opp.videoUrl && (
              <button
                onClick={() => onWatch(opp)}
                className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-400 active:opacity-70"
              >
                <span className="flex items-center justify-center w-4 h-4 rounded-full bg-blue-500/15 border border-blue-500/25 shrink-0">
                  <svg viewBox="0 0 10 12" className="w-2 h-2 ml-0.5" fill="currentColor">
                    <path d="M0 0l10 6-10 6z" />
                  </svg>
                </span>
                Watch Clip
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function MissedOpportunityAccordion({
  away,
  home,
}: {
  away: TeamMissedOpportunities;
  home: TeamMissedOpportunities;
}) {
  const [activeClip, setActiveClip] = useState<MissedOpportunity | null>(null);

  const totalAway = away.opportunities.length;
  const totalHome = home.opportunities.length;
  const total     = totalAway + totalHome;

  if (total === 0) return null;

  const preview = `${away.abbr} left ${totalAway} · ${home.abbr} left ${totalHome}`;

  return (
    <>
      <AccordionCard title="Missed Opportunities" preview={preview}>
        <div className="space-y-5">
          <MissedOppTeamBlock data={away} onWatch={setActiveClip} />
          {totalAway > 0 && totalHome > 0 && (
            <div className="h-px bg-gray-700/30" />
          )}
          <MissedOppTeamBlock data={home} onWatch={setActiveClip} />
        </div>
      </AccordionCard>

      {activeClip?.videoUrl && (
        <VideoModal
          url={activeClip.videoUrl}
          title={activeClip.videoTitle ?? activeClip.result}
          onClose={() => setActiveClip(null)}
        />
      )}
    </>
  );
}

// ─── 5. Player Deep Dive ──────────────────────────────────────────────────────

function PlayerRowToggle({
  label,
  sublabel,
  badge,
  badgeColor,
  children,
}: {
  label: string;
  sublabel: string;
  badge: string;
  badgeColor: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-gray-700/20 last:border-0">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between py-2.5 text-left active:opacity-70"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2 mb-0.5">
            <span className="text-[13px] font-semibold text-white truncate">{label}</span>
            <span className="text-[10px] text-gray-600 shrink-0">{sublabel}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-3">
          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${badgeColor}`}>
            {badge}
          </span>
          <svg
            className={`w-3 h-3 text-gray-600 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
          </svg>
        </div>
      </button>
      {open && (
        <div className="pb-3 space-y-0">
          {children}
        </div>
      )}
    </div>
  );
}

function PlayerDeepDiveAccordion({
  deepDive,
  boxscore,
  awayAbbr,
  homeAbbr,
}: {
  deepDive: GameDeepDive;
  boxscore: GameBoxscore;
  awayAbbr: string;
  homeAbbr: string;
}) {
  // Pick top hitter per team: highest hits + hr*3, min 2 ABs
  function pickTopHitter(batters: typeof boxscore.away.batters, teamRuns: number, abbr: string) {
    const sorted = [...batters]
      .filter((b) => (b.batting?.ab ?? 0) >= 2)
      .sort((a, b) => {
        const aS = (a.batting!.h) + (a.batting!.hr) * 3 + (a.batting!.rbi);
        const bS = (b.batting!.h) + (b.batting!.hr) * 3 + (b.batting!.rbi);
        return bS - aS;
      });
    const top = sorted[0];
    if (!top) return null;
    return deepDive.getHitterDeepDive({ id: top.id, name: top.name, abbr, teamRuns });
  }

  function pickStarter(pitchers: typeof boxscore.away.pitchers, abbr: string) {
    const starter = pitchers[0];
    if (!starter) return null;
    return deepDive.getPitcherDeepDive({ id: starter.id, name: starter.name, abbr });
  }

  const awayHitter  = pickTopHitter(boxscore.away.batters, boxscore.away.runs, awayAbbr);
  const homeHitter  = pickTopHitter(boxscore.home.batters, boxscore.home.runs, homeAbbr);
  const awayStarter = pickStarter(boxscore.away.pitchers, awayAbbr);
  const homeStarter = pickStarter(boxscore.home.pitchers, homeAbbr);

  const players = [awayHitter, homeHitter, awayStarter, homeStarter].filter(Boolean);
  if (players.length === 0) return null;

  // Build preview from best hitter + best starter
  const hitterPreview = awayHitter
    ? `${awayHitter.name.split(" ").pop()} ${awayHitter.line}`
    : homeHitter
    ? `${homeHitter.name.split(" ").pop()} ${homeHitter.line}`
    : null;
  const pitcherPreview = awayStarter
    ? `${awayStarter.name.split(" ").pop()} ${awayStarter.ip} IP ${awayStarter.er}ER`
    : homeStarter
    ? `${homeStarter.name.split(" ").pop()} ${homeStarter.ip} IP ${homeStarter.er}ER`
    : null;
  const preview = [hitterPreview, pitcherPreview].filter(Boolean).join(" · ") || "Top performers";

  return (
    <AccordionCard title="Player Deep Dive" preview={preview}>
      {/* Hitters */}
      {(awayHitter || homeHitter) && (
        <div className="mb-4">
          <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest mb-0.5">Key Hitters</p>
          {[awayHitter, homeHitter].filter(Boolean).map((h) => (
            <PlayerRowToggle
              key={h!.playerId}
              label={h!.name}
              sublabel={h!.teamAbbr}
              badge={h!.interpretation}
              badgeColor={HITTER_INTERP_COLORS[h!.interpretation] ?? "bg-gray-700/40 text-gray-500"}
            >
              <StatRow label="Line"         value={h!.line} />
              <StatRow label="RBI"          value={String(h!.rbi)} />
              <StatRow label="Runs"         value={String(h!.runs)} />
              <StatRow label="XBH"          value={String(h!.extraBaseHits)} />
              <StatRow label="K"            value={String(h!.strikeouts)} muted />
              {h!.lob > 0 && <StatRow label="LOB" value={String(h!.lob)} muted />}
              <StatRow
                label="Team contribution"
                value={`${h!.contributionPct}% of team runs`}
              />
            </PlayerRowToggle>
          ))}
        </div>
      )}

      {/* Starters */}
      {(awayStarter || homeStarter) && (
        <div>
          <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest mb-0.5">Starters</p>
          {[awayStarter, homeStarter].filter(Boolean).map((p) => (
            <PlayerRowToggle
              key={p!.playerId}
              label={p!.name}
              sublabel={p!.teamAbbr}
              badge={p!.interpretation}
              badgeColor={PITCHER_INTERP_COLORS[p!.interpretation] ?? "bg-gray-700/40 text-gray-500"}
            >
              <StatRow label="IP"           value={p!.ip} />
              <StatRow label="Hits"         value={String(p!.h)} muted />
              <StatRow label="Earned Runs"  value={String(p!.er)} />
              <StatRow label="Strikeouts"   value={String(p!.k)} />
              <StatRow label="Walks"        value={String(p!.bb)} muted />
              <StatRow label="HR Allowed"   value={String(p!.hrAllowed)} muted />
              {p!.kBBRatio !== null && (
                <StatRow label="K/BB" value={String(p!.kBBRatio)} />
              )}
            </PlayerRowToggle>
          ))}
        </div>
      )}
    </AccordionCard>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function DeepDiveSection({
  deepDive,
  boxscore,
  awayAbbr,
  homeAbbr,
}: DeepDiveSectionProps) {
  const [awayHitting, homeHitting]     = deepDive.situationalHitting;
  const [awayPitching, homePitching]   = deepDive.pitchingBreakdown;
  const [awayStats, homeStats]         = deepDive.advancedTeamStats;
  const [awayMissed, homeMissed]       = deepDive.missedOpportunities;

  return (
    <div className="space-y-2.5">
      {/* Divider label */}
      <div className="flex items-center gap-3 py-1">
        <div className="flex-1 h-px bg-gray-800" />
        <span className="text-[9px] font-bold text-gray-700 uppercase tracking-widest">Analytics</span>
        <div className="flex-1 h-px bg-gray-800" />
      </div>

      <SituationalHittingAccordion away={awayHitting} home={homeHitting} />
      <PitchingBreakdownAccordion  away={awayPitching} home={homePitching} />
      <AdvancedStatsAccordion      away={awayStats}    home={homeStats}    />

      <MissedOpportunityAccordion  away={awayMissed}   home={homeMissed}   />

      <PlayerDeepDiveAccordion
        deepDive={deepDive}
        boxscore={boxscore}
        awayAbbr={awayAbbr}
        homeAbbr={homeAbbr}
      />
    </div>
  );
}
