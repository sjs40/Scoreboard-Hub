/**
 * teamPressure.ts — Part 3: Team Pressure / Missed Chances
 *
 * Analyzes each team's efficiency with baserunners using:
 * - Left on base (team total)
 * - Hits vs runs (scoring efficiency)
 * - RISP hits / at-bats
 *
 * Priority: RISP failure checks first, then LOB extremes, then efficiency labels.
 * Default: "Steady" (neutral, not falsely positive).
 */

import type { GameBoxscore, TeamBoxscore } from "@/types";
import type { TeamPressureNote, TeamPressureResult, PressureNoteLabel } from "./types";

// ─── Thresholds ───────────────────────────────────────────────────────────────

const T = {
  highLOB:         8,      // LOB >= this is noteworthy
  veryHighLOB:    12,      // LOB >= this is extreme
  lowLOB:          4,      // LOB <= this = didn't leave many on
  badRISP:        0.15,    // RISP pct below = very poor (≤ 1-for-7)
  poorRISP:       0.20,    // RISP pct below = poor conversion (20%)
  goodRISP:       0.333,   // RISP pct above = timely hitting (33.3%)
  efficientRPH:   0.50,    // runs/hits above this = efficient
  wastefulRPH:    0.20,    // runs/hits below this = wasteful
  minRISPAB:       4,      // min RISP AB for RISP rate to be meaningful
  minRuns:         3,      // minimum runs to use positive labels
} as const;

// ─── Per-team analysis ────────────────────────────────────────────────────────

function analyzeTeam(team: TeamBoxscore): TeamPressureNote {
  const { lob, hits, runs, rispHits, rispAB } = team;

  const rispPct = rispAB >= T.minRISPAB ? rispHits / rispAB : null;
  const runsPerHit = hits > 0 ? runs / hits : 0;
  const rispPctStr =
    rispPct !== null
      ? `${rispHits}-for-${rispAB}`
      : "N/A";

  let noteLabel: PressureNoteLabel;
  let shortExplanation: string;

  // ── Priority 1: Severe RISP failure (very poor conversion with meaningful sample) ──
  if (rispPct !== null && rispPct <= T.badRISP && rispAB >= 6 && runs < 4) {
    if (rispHits === 0) {
      noteLabel = "Couldn't Cash In";
      shortExplanation = `0-for-${rispAB} with RISP — stranded ${lob} runners and couldn't convert when it mattered most.`;
    } else {
      noteLabel = "Missed Chances";
      shortExplanation = `Just ${rispHits}-for-${rispAB} with RISP and ${lob} left on base — the runs were there but never came.`;
    }
  }

  // ── Priority 2: High LOB + poor RISP (general missed chances) ──
  else if (lob >= T.highLOB && rispPct !== null && rispPct <= T.poorRISP && runs < 4) {
    noteLabel = "Missed Chances";
    shortExplanation = `Left ${lob} on base and converted just ${rispPctStr} with RISP — couldn't capitalize on the traffic.`;
  }

  // ── Priority 3: Very high LOB with minimal scoring ──
  else if (lob >= T.highLOB && runs < 3) {
    noteLabel = "Couldn't Cash In";
    shortExplanation = `Stranded ${lob} runners and scored just ${runs} — the table was set repeatedly but never cleared.`;
  }

  // ── Priority 4: Timely hitting (good RISP + meaningful run total) ──
  else if (rispPct !== null && rispPct >= T.goodRISP && runs >= T.minRuns) {
    noteLabel = "Timely Hitting";
    shortExplanation = `Came through ${rispPctStr} with RISP — hit when it counted to produce ${runs} runs.`;
  }

  // ── Priority 5: Efficient scoring (high runs-per-hit) ──
  else if (runsPerHit >= T.efficientRPH && runs >= T.minRuns) {
    noteLabel = "Efficient Scoring";
    shortExplanation = `Turned ${hits} hits into ${runs} runs — a high-efficiency performance without leaving the game on the bases.`;
  }

  // ── Priority 6: Wasteful hitting (many hits, few runs, high LOB) ──
  else if (hits >= 8 && runsPerHit <= T.wastefulRPH && lob >= 6) {
    noteLabel = "Wasteful";
    shortExplanation = `Had ${hits} hits but only ${runs} runs — stranded ${lob} runners and never strung the hits together.`;
  }

  // ── Priority 7: Meaningful traffic without extreme outcomes ──
  else if (lob >= 6 && runs >= 2) {
    noteLabel = "Threatened Often";
    shortExplanation = `Created consistent traffic (${lob} LOB) but settled for ${runs} runs — put pressure on without delivering the big inning.`;
  }

  // ── Default: genuinely unremarkable (low-traffic game) ──
  else {
    noteLabel = "Efficient Scoring";
    shortExplanation =
      runs >= 3
        ? `Scored ${runs} runs on ${hits} hits with minimal traffic (${lob} LOB) — a clean, low-waste outing.`
        : `A quiet game at the plate — ${runs} runs, ${hits} hits, ${lob} left on base.`;
  }

  return {
    teamId: team.teamId,
    teamName: team.teamName,
    teamAbbr: team.abbr,
    noteLabel,
    shortExplanation,
    supportingStats: {
      lob,
      hits,
      runs,
      rispHits,
      rispAB,
      rispPct: rispPctStr,
    },
  };
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function computeTeamPressure(boxscore: GameBoxscore): TeamPressureResult {
  const away = analyzeTeam(boxscore.away);
  const home = analyzeTeam(boxscore.home);
  console.debug(
    `[TeamPressure] ${boxscore.away.abbr}: "${away.noteLabel}" | ${boxscore.home.abbr}: "${home.noteLabel}"`
  );
  return { away, home };
}
