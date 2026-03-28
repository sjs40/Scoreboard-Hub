/**
 * teamPressure.ts — Part 3: Team Pressure / Missed Chances
 *
 * Analyzes each team's efficiency with baserunners using:
 * - Left on base (team total, from boxscore teamStats)
 * - Hits vs runs (scoring efficiency)
 * - RISP hits / at-bats (from boxscore info section)
 *
 * Returns a label and short explanation for each team.
 */

import type { GameBoxscore, TeamBoxscore } from "@/types";
import type { TeamPressureNote, TeamPressureResult, PressureNoteLabel } from "./types";

// ─── Thresholds ───────────────────────────────────────────────────────────────
// Tune these without touching the logic below.

const THRESHOLDS = {
  highLOB: 8,           // LOB >= this is "stranded a lot"
  lowLOB: 4,            // LOB <= this is "didn't leave many on"
  poorRISP: 0.2,        // RISP pct below = poor conversion (20%)
  goodRISP: 0.333,      // RISP pct above = timely hitting (33.3%)
  highRunsPerHit: 0.45, // runs/hits above = efficient scoring
  lowRunsPerHit: 0.2,   // runs/hits below = wasteful hitting
  minRISPAB: 3,         // min RISP at-bats to use RISP rate
} as const;

// ─── Per-team analysis ────────────────────────────────────────────────────────

function analyzeTeam(team: TeamBoxscore): TeamPressureNote {
  const { lob, hits, runs, rispHits, rispAB } = team;

  const rispPct = rispAB >= THRESHOLDS.minRISPAB ? rispHits / rispAB : null;
  const runsPerHit = hits > 0 ? runs / hits : 0;

  // Format RISP as a string like ".200" or "N/A"
  const rispPctStr =
    rispPct !== null ? `${rispHits}-for-${rispAB} (${(rispPct * 1000 / 10).toFixed(0)}%)` : "N/A";

  let noteLabel: PressureNoteLabel;
  let shortExplanation: string;

  // Rule priority: most specific conditions first

  // Efficient Scoring: scored a lot relative to hits
  if (runsPerHit >= THRESHOLDS.highRunsPerHit && runs >= 4) {
    noteLabel = "Efficient Scoring";
    shortExplanation = `Scored ${runs} runs on ${hits} hits — turned contact into runs at a strong rate.`;
  }

  // Timely Hitting: RISP conversion was good
  else if (rispPct !== null && rispPct >= THRESHOLDS.goodRISP && runs >= 3) {
    noteLabel = "Timely Hitting";
    shortExplanation = `Came through when it counted: ${rispPctStr} with RISP drove in ${runs} runs.`;
  }

  // Missed Chances: high LOB + poor RISP
  else if (lob >= THRESHOLDS.highLOB && rispPct !== null && rispPct <= THRESHOLDS.poorRISP) {
    noteLabel = "Missed Chances";
    shortExplanation = `Left ${lob} runners on base and converted only ${rispPctStr} with RISP — could have had more.`;
  }

  // Couldn't Cash In: many baserunners, low run output
  else if (lob >= THRESHOLDS.highLOB && runs < 3) {
    noteLabel = "Couldn't Cash In";
    shortExplanation = `Got runners on all night but stranded ${lob} and scored just ${runs} — the table was set but rarely cleared.`;
  }

  // Wasteful: lots of hits but poor runs/hit ratio with high LOB
  else if (hits >= 8 && runsPerHit <= THRESHOLDS.lowRunsPerHit && lob >= 6) {
    noteLabel = "Wasteful";
    shortExplanation = `Had ${hits} hits but only ${runs} runs to show — left ${lob} on base and never strung hits together.`;
  }

  // Threatened Often: repeated traffic without big scoring
  else if (lob >= 6 && runs >= 2) {
    noteLabel = "Threatened Often";
    shortExplanation = `Created traffic throughout (${lob} LOB) but modest ${runs}-run output suggests they were never overwhelming.`;
  }

  // Default: no strong pattern
  else {
    noteLabel = "Efficient Scoring";
    shortExplanation = `Scored ${runs} runs on ${hits} hits with ${lob} left on base.`;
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
      rispPct: rispPct !== null ? rispPctStr : "N/A",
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
