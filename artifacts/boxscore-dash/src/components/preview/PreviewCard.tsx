import { useState } from "react";
import { ChevronDown, ChevronUp, AlertTriangle } from "lucide-react";
import type { PreviewGameContext } from "@/lib/preview";

// ─── Style maps ───────────────────────────────────────────────────────────────

const LEAN_COLOR: Record<string, string> = {
  "Strong Lean":   "text-blue-400",
  "Moderate Lean": "text-blue-300",
  "Slight Lean":   "text-gray-300",
  "Coin Flip":     "text-gray-500",
  "Unknown":       "text-gray-600",
};

const ARCHETYPE_STYLE: Record<string, { bg: string; text: string; border: string }> = {
  "Pitching Duel":         { bg: "bg-purple-500/10", text: "text-purple-400",  border: "border-purple-500/25" },
  "Strong Favorite":       { bg: "bg-green-500/10",  text: "text-green-400",   border: "border-green-500/25"  },
  "Bullpen Decider":       { bg: "bg-blue-500/10",   text: "text-blue-400",    border: "border-blue-500/25"   },
  "Volatile Scoring Spot": { bg: "bg-orange-500/10", text: "text-orange-400",  border: "border-orange-500/25" },
  "Upset Watch":           { bg: "bg-red-500/10",    text: "text-red-400",     border: "border-red-500/25"    },
  "Balanced / Coin Flip":  { bg: "bg-gray-700/30",   text: "text-gray-400",    border: "border-gray-600/30"   },
};

const CONF_COLOR: Record<string, string> = {
  high:   "text-green-400",
  medium: "text-gray-500",
  low:    "text-orange-400",
};

const SCORE_COLOR = (score: number) =>
  score >= 65 ? "text-green-400" : score <= 40 ? "text-orange-400" : "text-gray-400";

// ─── Micro-helpers ────────────────────────────────────────────────────────────

function lastName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : fullName;
}

function fmtEra(era: number | null | undefined): string {
  return era != null ? era.toFixed(2) : "";
}

// ─── Reusable micro-components ────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[10px] font-bold text-gray-600 uppercase tracking-widest mb-2">
      {children}
    </h3>
  );
}

function Chip({
  label,
  style,
}: {
  label: string;
  style: { bg: string; text: string; border: string };
}) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${style.bg} ${style.text} ${style.border}`}
    >
      {label}
    </span>
  );
}

function MiniChip({ label, highlight = false }: { label: string; highlight?: boolean }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium border ${
        highlight
          ? "bg-blue-500/12 text-blue-300 border-blue-500/20"
          : "bg-gray-800/80 text-gray-400 border-gray-700/50"
      }`}
    >
      {label}
    </span>
  );
}

// ─── Collapsed card content ───────────────────────────────────────────────────

function CollapsedContent({ ctx }: { ctx: PreviewGameContext }) {
  const {
    awayTeamAbbr, homeTeamAbbr, awayTeamName, homeTeamName,
    gameTime, projection, edgeIndicator, fairOdds,
    homeProbablePitcher, awayProbablePitcher,
    starterAdvantage, bullpenDifferential, predictedGameScript,
  } = ctx;

  const awayPct = Math.round(projection.awayWinProb * 100);
  const homePct = Math.round(projection.homeWinProb * 100);
  const homeLeans = projection.homeWinProb >= 0.5;
  const leanColor = LEAN_COLOR[edgeIndicator.leanLabel] ?? "text-gray-500";

  // Pitcher display from schedule probable-pitcher data
  const pitcherStr = (p: typeof awayProbablePitcher) => {
    if (!p || p.dataSource === "missing") return null;
    const name = lastName(p.fullName);
    const era  = p.era != null ? ` ${p.era.toFixed(2)}` : "";
    return `${name}${era}`;
  };
  const awayPitcherStr = pitcherStr(awayProbablePitcher);
  const homePitcherStr = pitcherStr(homeProbablePitcher);

  const archetypeStyle = predictedGameScript
    ? (ARCHETYPE_STYLE[predictedGameScript.archetype] ?? ARCHETYPE_STYLE["Balanced / Coin Flip"])
    : null;

  // SP chip label
  const spChip = starterAdvantage?.edgeLabel === "Clear Edge"
    ? { label: "SP: Clear Edge", highlight: true }
    : starterAdvantage?.edgeLabel === "Slight Edge"
    ? { label: "SP: Slight Edge", highlight: false }
    : starterAdvantage?.edgeLabel === "Even"
    ? { label: "SP: Even", highlight: false }
    : null;

  // BP chip label
  const bpChip = bullpenDifferential?.edgeLabel === "Fresh Edge"
    ? { label: "BP: Fresh Edge", highlight: true }
    : bullpenDifferential?.edgeLabel === "Skill Edge"
    ? { label: "BP: Skill Edge", highlight: true }
    : bullpenDifferential?.edgeLabel === "Usage Concern"
    ? { label: "BP: Usage Concern", highlight: false }
    : bullpenDifferential?.edgeLabel === "Even"
    ? { label: "BP: Even", highlight: false }
    : null;

  return (
    <div className="px-4 pt-4 pb-3">
      {/* ── Matchup + Time ── */}
      <div className="flex items-start justify-between mb-2.5">
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[16px] font-bold text-white tracking-wider">{awayTeamAbbr}</span>
            <span className="text-gray-600 text-xs">@</span>
            <span className="text-[16px] font-bold text-white tracking-wider">{homeTeamAbbr}</span>
          </div>
          <p className="text-[11px] text-gray-600 mt-0.5 leading-snug">
            {awayTeamName} at {homeTeamName}
          </p>
        </div>
        <span className="text-[12px] font-medium text-gray-400 mt-0.5">{gameTime}</span>
      </div>

      {/* ── Probable Pitchers ── */}
      <div className="flex items-center gap-2 mb-3 text-[11px] text-gray-500">
        <span className="font-medium">{awayPitcherStr ?? <span className="text-gray-700">TBD</span>}</span>
        <span className="text-gray-700">vs</span>
        <span className="font-medium">{homePitcherStr ?? <span className="text-gray-700">TBD</span>}</span>
      </div>

      {/* ── Win Probability Bar ── */}
      <div className="mb-2">
        <div className="flex h-1 rounded-full overflow-hidden bg-gray-700/40 mb-2">
          <div
            className="bg-gray-500/70 transition-all"
            style={{ width: `${awayPct}%` }}
          />
          <div
            className="bg-blue-500/70 transition-all"
            style={{ width: `${homePct}%` }}
          />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {/* Away prob */}
            <span className={`text-[12px] font-bold tabular-nums font-mono ${!homeLeans ? "text-white" : "text-gray-500"}`}>
              {awayPct}<span className="text-[10px] font-normal">%</span>
            </span>
            <span className="text-gray-700 text-xs">/</span>
            {/* Home prob */}
            <span className={`text-[12px] font-bold tabular-nums font-mono ${homeLeans ? "text-white" : "text-gray-500"}`}>
              {homePct}<span className="text-[10px] font-normal">%</span>
            </span>
            <span className="text-gray-700 text-[10px]">win</span>
            {/* Fair odds */}
            <span className="text-gray-700 text-[10px]">·</span>
            <span className="text-[10px] text-gray-600 font-mono">
              {fairOdds.awayFairOddsAmerican}/{fairOdds.homeFairOddsAmerican}
            </span>
          </div>
          {/* Lean label */}
          <span className={`text-[12px] font-semibold ${leanColor}`}>
            {edgeIndicator.leanLabel}
          </span>
        </div>
      </div>

      {/* ── Chips row ── */}
      <div className="flex items-center gap-1.5 flex-wrap mt-3 mb-2.5">
        {spChip && <MiniChip label={spChip.label} highlight={spChip.highlight} />}
        {bpChip && <MiniChip label={bpChip.label} highlight={bpChip.highlight} />}
        {archetypeStyle && predictedGameScript && (
          <Chip label={predictedGameScript.archetype} style={archetypeStyle} />
        )}
        <span className={`text-[10px] ml-auto font-medium ${CONF_COLOR[projection.confidence]}`}>
          {projection.confidence} conf
        </span>
      </div>

      {/* ── Predicted Script ── */}
      {predictedGameScript && (
        <p className="text-[12px] text-gray-400 leading-relaxed mt-1">
          {predictedGameScript.script}
        </p>
      )}
    </div>
  );
}

// ─── Expanded breakdown content ───────────────────────────────────────────────

function ExpandedContent({ ctx }: { ctx: PreviewGameContext }) {
  const {
    homeStrength, awayStrength, homeTeamAbbr, awayTeamAbbr,
    starterAdvantage, bullpenDifferential, keyMatchupSpotlight,
    homeProbablePitcher, awayProbablePitcher, projection,
  } = ctx;

  return (
    <div className="border-t border-gray-700/40 px-4 pt-4 pb-5 space-y-5">

      {/* ── True Team Strength ── */}
      <div>
        <SectionLabel>Team Strength</SectionLabel>
        <div className="space-y-2">
          {[
            { abbr: awayTeamAbbr, str: awayStrength, isHome: false },
            { abbr: homeTeamAbbr, str: homeStrength,  isHome: true  },
          ].map(({ abbr, str, isHome }) => (
            <div key={abbr} className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-[13px] font-bold text-white w-8">{abbr}</span>
                {isHome && (
                  <span className="text-[9px] text-gray-700 font-medium uppercase tracking-wider">H</span>
                )}
              </div>
              <div className="flex-1 mx-3">
                <div className="flex h-1 rounded-full overflow-hidden bg-gray-700/30">
                  <div
                    className="bg-gray-500/60 rounded-full"
                    style={{ width: `${Math.min(100, Math.max(0, str.rating))}%` }}
                  />
                </div>
              </div>
              <span className="text-[12px] font-bold font-mono tabular-nums text-gray-300 w-8 text-right">
                {str.rating.toFixed(1)}
              </span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-800/60">
          <span className="text-[10px] text-gray-700 uppercase tracking-wide">Net rating</span>
          <span className={`text-[12px] font-bold font-mono tabular-nums ${
            projection.netRating >= 0 ? "text-white" : "text-gray-400"
          }`}>
            {projection.netRating >= 0 ? "+" : ""}{projection.netRating.toFixed(1)}
          </span>
        </div>
        {/* Top driver note */}
        {projection.projectionDrivers[0] && (
          <p className="text-[11px] text-gray-700 mt-1.5 leading-snug">
            {projection.projectionDrivers[0]}
          </p>
        )}
      </div>

      {/* ── Starting Pitching ── */}
      {starterAdvantage && (starterAdvantage.homeStarter || starterAdvantage.awayStarter) && (
        <div>
          <SectionLabel>Starting Pitching</SectionLabel>
          <div className="space-y-2.5">
            {(
              [
                {
                  starter: starterAdvantage.awayStarter,
                  pitcher: awayProbablePitcher,
                  abbr: awayTeamAbbr,
                },
                {
                  starter: starterAdvantage.homeStarter,
                  pitcher: homeProbablePitcher,
                  abbr: homeTeamAbbr,
                },
              ] as const
            ).map(({ starter, pitcher, abbr }) => {
              if (!starter) {
                // No model data — fall back to schedule-level pitcher
                const name = pitcher?.dataSource === "api" ? lastName(pitcher.fullName) : null;
                return (
                  <div key={abbr} className="flex items-center justify-between text-[12px]">
                    <span className="font-bold text-white w-8">{abbr}</span>
                    <span className="text-gray-600 flex-1 ml-2">{name ?? "TBD"}</span>
                    <span className="text-gray-700 text-[10px]">unscored</span>
                  </div>
                );
              }
              const era    = starter.keyStats?.era;
              const avgIp  = starter.keyStats?.avgInningsPerStart;
              const kBB    = starter.keyStats?.kMinusBbPct;

              return (
                <div key={abbr} className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-[12px] font-bold text-white">{abbr}</span>
                      <span className="text-[12px] text-gray-400">
                        {lastName(starter.pitcherName)}
                      </span>
                      {era != null && (
                        <span className="text-[11px] text-gray-600 font-mono">{fmtEra(era)} ERA</span>
                      )}
                      {avgIp != null && (
                        <span className="text-[11px] text-gray-600 font-mono">
                          {avgIp.toFixed(1)} IP/gs
                        </span>
                      )}
                      {kBB != null && (
                        <span className="text-[11px] text-gray-600 font-mono">
                          {(kBB * 100).toFixed(0)}% K-BB
                        </span>
                      )}
                    </div>
                    {starter.confidence === "low" && (
                      <span className="text-[10px] text-orange-400/70">limited data</span>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`text-[13px] font-bold font-mono tabular-nums ${SCORE_COLOR(starter.starterScore)}`}>
                      {starter.starterScore}
                    </div>
                    <div className="text-[9px] text-gray-700 uppercase tracking-wide">score</div>
                  </div>
                </div>
              );
            })}
          </div>
          {starterAdvantage.edgeLabel !== "Unknown" && starterAdvantage.edgeLabel !== "Even" && (
            <p className="text-[11px] text-gray-600 mt-2 leading-snug">
              {starterAdvantage.explanation}
            </p>
          )}
        </div>
      )}

      {/* ── Bullpen ── */}
      {bullpenDifferential && (
        <div>
          <SectionLabel>Bullpen</SectionLabel>
          <div className="space-y-2">
            {(
              [
                { bp: bullpenDifferential.awayBullpen, abbr: awayTeamAbbr },
                { bp: bullpenDifferential.homeBullpen, abbr: homeTeamAbbr },
              ] as const
            ).map(({ bp, abbr }) => (
              <div key={abbr} className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-white w-8">{abbr}</span>
                <div className="flex-1 mx-3 flex items-center gap-2">
                  {/* Freshness bar */}
                  <div className="flex-1 h-1 rounded-full bg-gray-700/40 overflow-hidden">
                    <div
                      className="h-full bg-blue-500/50 rounded-full"
                      style={{ width: `${bp.freshnessScore}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-gray-700 font-mono w-16 text-right">
                    fresh {bp.freshnessScore}
                  </span>
                </div>
                <span className={`text-[13px] font-bold font-mono tabular-nums w-8 text-right ${SCORE_COLOR(bp.bullpenScore)}`}>
                  {bp.bullpenScore}
                </span>
              </div>
            ))}
          </div>
          {bullpenDifferential.edgeLabel !== "Even" && (
            <p className="text-[11px] text-gray-600 mt-2 leading-snug">
              {bullpenDifferential.explanation}
            </p>
          )}
          {/* Usage notes for the better-rested bullpen */}
          {(() => {
            const fresherBp = bullpenDifferential.homeBullpen.freshnessScore >=
              bullpenDifferential.awayBullpen.freshnessScore
                ? bullpenDifferential.homeBullpen
                : bullpenDifferential.awayBullpen;
            const note = fresherBp.usageNotes?.[0];
            return note ? (
              <p className="text-[10px] text-gray-700 mt-1 leading-snug">{note}</p>
            ) : null;
          })()}
        </div>
      )}

      {/* ── Key Matchup Spotlight ── */}
      {keyMatchupSpotlight && (
        <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 px-3 py-3">
          <div className="text-[10px] font-bold text-blue-400/70 uppercase tracking-widest mb-1.5">
            Matchup Spotlight
          </div>
          <p className="text-[13px] font-semibold text-gray-100 leading-snug mb-1.5">
            {keyMatchupSpotlight.title}
          </p>
          <p className="text-[11px] text-gray-500 leading-relaxed">
            {keyMatchupSpotlight.explanation}
          </p>
          {keyMatchupSpotlight.confidence === "low" && (
            <span className="text-[10px] text-orange-400/60 mt-1 inline-block">limited data</span>
          )}
        </div>
      )}

      {/* ── Confidence note ── */}
      {projection.confidence === "low" && (
        <div className="flex items-start gap-2 text-[11px] text-orange-400/60">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>Model used neutral fallbacks — limited data available for this game.</span>
        </div>
      )}

      {/* ── Missing data notes ── */}
      {!starterAdvantage && (
        <p className="text-[11px] text-gray-700">
          Starting pitchers not yet announced — pitcher modeling unavailable.
        </p>
      )}
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

export function PreviewCardSkeleton() {
  return (
    <div className="rounded-2xl mb-3 border border-gray-700/40 bg-gray-800/70 overflow-hidden animate-pulse">
      <div className="px-4 pt-4 pb-4">
        <div className="flex justify-between mb-3">
          <div className="flex gap-2 items-baseline">
            <div className="w-10 h-4 bg-gray-700 rounded" />
            <div className="w-3 h-3 bg-gray-800 rounded" />
            <div className="w-10 h-4 bg-gray-700 rounded" />
          </div>
          <div className="w-16 h-3 bg-gray-700/60 rounded" />
        </div>
        <div className="w-40 h-3 bg-gray-700/50 rounded mb-4" />
        <div className="h-1 bg-gray-700/40 rounded-full mb-3" />
        <div className="flex gap-2 mb-3">
          <div className="w-20 h-5 bg-gray-700/50 rounded-full" />
          <div className="w-24 h-5 bg-gray-700/50 rounded-full" />
          <div className="w-16 h-5 bg-gray-700/50 rounded-full" />
        </div>
        <div className="w-full h-3 bg-gray-700/40 rounded" />
      </div>
      <div className="px-4 py-2.5 border-t border-gray-700/40 bg-gray-900/30">
        <div className="w-20 h-3 bg-gray-700/50 rounded" />
      </div>
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function PreviewCard({ ctx }: { ctx: PreviewGameContext }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-2xl mb-3 border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      {/* Preview label */}
      <div className="px-4 pt-3 pb-0 flex items-center gap-2">
        <span className="text-[9px] font-bold text-gray-700 uppercase tracking-widest">
          Game Preview
        </span>
      </div>

      {/* Collapsed body */}
      <CollapsedContent ctx={ctx} />

      {/* Expand / collapse toggle */}
      <button
        onClick={() => setExpanded((e) => !e)}
        className="w-full px-4 py-2.5 border-t border-gray-700/40 bg-gray-900/30 flex items-center justify-between active:opacity-60 transition-opacity"
        aria-expanded={expanded}
        aria-label={expanded ? "Collapse breakdown" : "Show breakdown"}
      >
        <span className="text-[11px] font-medium text-gray-500">
          {expanded ? "Less detail" : "Breakdown →"}
        </span>
        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5 text-gray-600" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-gray-600" />
        )}
      </button>

      {/* Expanded body */}
      {expanded && <ExpandedContent ctx={ctx} />}
    </div>
  );
}
