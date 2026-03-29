/**
 * scoringPlays.ts
 *
 * Three exports:
 *   fetchScoringPlays   – extracts scoring plays from play-by-play
 *   fetchGameHighlights – retrieves highlight/video items from game content
 *   matchHighlightsToPlays – attaches the best available clip to each scoring play
 */

const BASE = "https://statsapi.mlb.com/api/v1";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ScoringPlay {
  atBatIndex: number;
  inning: number;
  halfInning: "top" | "bottom";
  shortDescription: string;  // full MLB play description sentence
  awayScore: number;
  homeScore: number;
  batterName: string;
  batterId: number;
  pitcherName: string;
  eventType: string;         // "Home Run", "Single", "Triple", etc.
  rbi: number;
}

export interface GameHighlight {
  mediaPlaybackId: string;
  slugId: string;            // MLB content slug, e.g. "shea-langeliers-homer-9th"
  title: string;
  videoUrl: string;          // best available direct playback URL
  thumbnailUrl: string;
  playerIds: string[];       // MLB player IDs extracted from keywordsAll[type=player_id]
}

export type MatchQuality = "exact" | "fuzzy" | "none";

export interface MatchedScoringPlay extends ScoringPlay {
  matchQuality: MatchQuality;
  exactVideoMatch: boolean;
  fallbackUsed: boolean;
  videoTitle?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
}

// ─── MLB raw shapes ───────────────────────────────────────────────────────────

interface RawPlay {
  about?: {
    atBatIndex?: number;
    inning?: number;
    halfInning?: string;
    isScoringPlay?: boolean;
  };
  result?: {
    event?: string;
    description?: string;
    rbi?: number;
    awayScore?: number;
    homeScore?: number;
  };
  matchup?: {
    batter?: { id?: number; fullName?: string };
    pitcher?: { id?: number; fullName?: string };
  };
}

interface RawPlayback {
  name: string;
  url: string;
}

interface RawImageCut {
  width: number;
  src: string;
}

interface RawHighlight {
  id?: string;
  mediaPlaybackId?: string;
  title?: string;
  blurb?: string;
  playbacks?: RawPlayback[];
  image?: { cuts?: RawImageCut[] };
  keywordsAll?: Array<{ type: string; value: string; displayName?: string }>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Select the best playback URL for a highlight.
 * Priority: mp4Avc → hlsCloud → HTTP_CLOUD_WIRED → first available.
 */
function bestPlaybackUrl(playbacks: RawPlayback[] = []): string {
  const priority = ["mp4Avc", "hlsCloud", "HTTP_CLOUD_WIRED"];
  for (const name of priority) {
    const pb = playbacks.find((p) => p.name === name);
    if (pb?.url) return pb.url;
  }
  return playbacks[0]?.url ?? "";
}

/**
 * Pick a thumbnail image at a reasonable mobile width (360–640px).
 */
function bestThumbnail(cuts: RawImageCut[] = []): string {
  const sorted = [...cuts].sort((a, b) => a.width - b.width);
  const medium = sorted.find((c) => c.width >= 360 && c.width <= 640);
  return medium?.src ?? sorted[sorted.length - 1]?.src ?? "";
}

/**
 * Normalise a player full name to the slug format used in MLB highlight IDs.
 * "Andrés Giménez" → "andres-gimenez"
 * "Shea Langeliers" → "shea-langeliers"
 */
function nameToSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")  // strip combining accents
    .replace(/[^a-z0-9]+/g, "-")      // non-alphanum → hyphen
    .replace(/^-|-$/g, "");           // trim leading/trailing hyphens
}

/**
 * Map an event type string to slug-style synonyms used in highlight titles/IDs.
 * Returns a list of strings, any of which count as a match.
 */
function eventSlugs(eventType: string): string[] {
  const e = eventType.toLowerCase();
  if (e.includes("home run")) return ["homer", "home-run", "homers", "home run"];
  if (e.includes("triple"))   return ["triple", "triples"];
  if (e.includes("double"))   return ["double", "doubles", "two-run", "rbi-double"];
  if (e.includes("single"))   return ["single", "singles", "walk-off", "rbi-single"];
  if (e.includes("walk"))     return ["walk", "walks", "base-on-balls"];
  if (e.includes("sac fly"))  return ["sac-fly", "sacrifice-fly", "sac fly"];
  if (e.includes("error"))    return ["error", "reaches-on-error"];
  return [];
}

/**
 * Ordinal inning words used in MLB titles, e.g. "9th".
 */
const INNING_WORDS = [
  "1st","2nd","3rd","4th","5th","6th","7th","8th","9th",
  "10th","11th","12th","13th","14th",
];

/**
 * Score a highlight against a scoring play.
 * Returns 0 if clearly not a match; higher = better fit.
 *
 * Scoring breakdown:
 *   +20  player_id keyword matches batter MLB ID (strongest, official MLB-assigned)
 *   +10  normalised batter name found in highlight slug ID
 *    +5  event type confirmed in title or slug
 *    +4  inning confirmed in title or slug
 *    -10 looks like a compilation / recap / condensed (penalise multi-play clips)
 */
function scoreHighlight(play: ScoringPlay, highlight: GameHighlight): number {
  let score = 0;
  const slug = highlight.slugId.toLowerCase();
  const title = highlight.title.toLowerCase();

  // ── Player ID match (official MLB keyword, strongest signal) ──────────────
  if (play.batterId > 0 && highlight.playerIds.includes(String(play.batterId))) {
    score += 20;
  }

  // ── Batter name in slug ───────────────────────────────────────────────────
  const batterSlug = nameToSlug(play.batterName);
  // Full name slug (e.g. "shea-langeliers")
  if (batterSlug && slug.includes(batterSlug)) {
    score += 10;
  } else {
    // Try last name only as fallback (e.g. "langeliers")
    const lastName = nameToSlug(play.batterName.split(" ").pop() ?? "");
    if (lastName.length > 3 && slug.includes(lastName)) {
      score += 6;
    }
  }

  // ── Event type confirmation ───────────────────────────────────────────────
  const synonyms = eventSlugs(play.eventType);
  const hasEventMatch = synonyms.some((s) => title.includes(s) || slug.includes(s));
  if (hasEventMatch) score += 5;

  // ── Inning confirmation ───────────────────────────────────────────────────
  const inningWord = INNING_WORDS[play.inning - 1];
  if (inningWord && (title.includes(inningWord) || slug.includes(inningWord))) {
    score += 4;
  }

  // ── Penalise compilations / recaps (they cover multiple plays) ────────────
  const compilationTerms = [
    "condensed", "recap", "highlights", "two-homer", "multi-", "all-", "best-of",
  ];
  if (compilationTerms.some((t) => slug.includes(t) || title.includes(t))) {
    score -= 10;
  }

  return score;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Fetch all scoring plays for a game from play-by-play.
 * Returns [] on any failure — callers should handle gracefully.
 */
export async function fetchScoringPlays(gamePk: string | number): Promise<ScoringPlay[]> {
  try {
    const res = await fetch(`${BASE}/game/${gamePk}/playByPlay`);
    if (!res.ok) return [];
    const data = await res.json();

    return (data.allPlays as RawPlay[] ?? [])
      .filter((p) => p.about?.isScoringPlay)
      .map((p) => ({
        atBatIndex:       p.about?.atBatIndex ?? 0,
        inning:           p.about?.inning ?? 0,
        halfInning:       (p.about?.halfInning ?? "top") as "top" | "bottom",
        shortDescription: p.result?.description ?? "",
        awayScore:        p.result?.awayScore ?? 0,
        homeScore:        p.result?.homeScore ?? 0,
        batterName:       p.matchup?.batter?.fullName ?? "",
        batterId:         p.matchup?.batter?.id ?? 0,
        pitcherName:      p.matchup?.pitcher?.fullName ?? "",
        eventType:        p.result?.event ?? "",
        rbi:              p.result?.rbi ?? 0,
      }));
  } catch {
    return [];
  }
}

/**
 * Fetch all highlight/video items for a game from /game/{pk}/content.
 * Filters out pure-recap items (condensed game recap) but keeps individual clips.
 * Returns [] on any failure.
 */
export async function fetchGameHighlights(gamePk: string | number): Promise<GameHighlight[]> {
  try {
    const res = await fetch(`${BASE}/game/${gamePk}/content`);
    if (!res.ok) return [];
    const data = await res.json();

    const items: RawHighlight[] = data.highlights?.highlights?.items ?? [];

    return items
      .filter((h) => {
        // Keep items with at least one playback URL
        if (!h.playbacks?.length) return false;
        // Drop the condensed game and full game recap (they cover the entire game)
        const slug = (h.id ?? "").toLowerCase();
        if (slug.startsWith("condensed-game")) return false;
        return true;
      })
      .map((h) => ({
        mediaPlaybackId: h.mediaPlaybackId ?? "",
        slugId:          h.id ?? "",
        title:           h.title ?? h.blurb ?? "",
        videoUrl:        bestPlaybackUrl(h.playbacks),
        thumbnailUrl:    bestThumbnail(h.image?.cuts),
        playerIds:       (h.keywordsAll ?? [])
                           .filter((k) => k.type === "player_id")
                           .map((k) => k.value),
      }));
  } catch {
    return [];
  }
}

/**
 * Match highlights to missed opportunities using greedy best-first assignment.
 *
 * Unlike scoring plays, missed opportunities are non-scoring at-bats, so
 * MLB highlights for them are rare. We only attach a clip when we have a
 * confident player_id match (score ≥ 20). No game-level fallback is used.
 */
export function matchMissedOpportunitiesToHighlights(
  missed: Array<{ batterId: number; batterName: string; inning: number }>,
  highlights: GameHighlight[],
): Array<{ videoUrl?: string; thumbnailUrl?: string; videoTitle?: string }> {
  if (highlights.length === 0) return missed.map(() => ({}));

  const THRESHOLD = 10;
  const assignedHighlights = new Set<number>();

  return missed.map((opp) => {
    let bestHi    = -1;
    let bestScore = THRESHOLD - 1;

    for (let hi = 0; hi < highlights.length; hi++) {
      if (assignedHighlights.has(hi)) continue;
      const hl = highlights[hi];

      let sc = 0;
      const slug  = hl.slugId.toLowerCase();
      const title = hl.title.toLowerCase();

      // Player ID match (strongest signal — official MLB keyword)
      if (opp.batterId > 0 && hl.playerIds.includes(String(opp.batterId))) sc += 20;

      // Batter name slug match
      const fullSlug = nameToSlug(opp.batterName);
      if (fullSlug && slug.includes(fullSlug)) {
        sc += 10;
      } else {
        const lastSlug = nameToSlug(opp.batterName.split(" ").pop() ?? "");
        if (lastSlug.length > 3 && slug.includes(lastSlug)) sc += 6;
      }

      // Inning match
      const inningWord = INNING_WORDS[opp.inning - 1];
      if (inningWord && (title.includes(inningWord) || slug.includes(inningWord))) sc += 4;

      // Penalise compilations
      const compilationTerms = ["condensed", "recap", "highlights", "two-homer", "multi-", "all-", "best-of"];
      if (compilationTerms.some((t) => slug.includes(t) || title.includes(t))) sc -= 10;

      if (sc > bestScore) {
        bestScore = sc;
        bestHi = hi;
      }
    }

    if (bestHi >= 0) {
      const hl = highlights[bestHi];
      assignedHighlights.add(bestHi);
      return { videoUrl: hl.videoUrl, thumbnailUrl: hl.thumbnailUrl, videoTitle: hl.title };
    }

    return {};
  });
}

/**
 * Match highlights to scoring plays using a greedy best-first assignment.
 *
 * Strategy:
 *   1. Score every (play, highlight) pair using scoreHighlight().
 *   2. Assign the highest-scoring unassigned pair first (greedy).
 *   3. Minimum score to accept a match: 20 (player_id hit) for "exact",
 *      10 for "fuzzy".  Below 10 = "none".
 *   4. If no individual clip matched a play but highlights exist,
 *      attach the first non-recap highlight as a "fallback".
 */
export function matchHighlightsToPlays(
  plays: ScoringPlay[],
  highlights: GameHighlight[],
): MatchedScoringPlay[] {
  if (plays.length === 0) return [];
  if (highlights.length === 0) {
    return plays.map((p) => ({ ...p, matchQuality: "none", exactVideoMatch: false, fallbackUsed: false }));
  }

  // Build a score matrix: [playIdx][highlightIdx] = score
  const scores: number[][] = plays.map((play) =>
    highlights.map((hl) => scoreHighlight(play, hl))
  );

  const assignedHighlights = new Set<number>();
  const assignedPlays      = new Set<number>();
  const assignments        = new Map<number, number>(); // playIdx → highlightIdx

  // Collect all (play, highlight) pairs sorted by score descending
  const pairs: Array<{ pi: number; hi: number; sc: number }> = [];
  for (let pi = 0; pi < plays.length; pi++) {
    for (let hi = 0; hi < highlights.length; hi++) {
      if (scores[pi][hi] >= 10) {
        pairs.push({ pi, hi, sc: scores[pi][hi] });
      }
    }
  }
  pairs.sort((a, b) => b.sc - a.sc);

  // Greedy assignment
  for (const { pi, hi, sc: _ } of pairs) {
    if (assignedPlays.has(pi) || assignedHighlights.has(hi)) continue;
    assignments.set(pi, hi);
    assignedPlays.add(pi);
    assignedHighlights.add(hi);
  }

  // Find a game-level fallback highlight (first non-assigned, if any)
  // Used only for plays that got no individual match.
  const fallbackHl = highlights.find((_, hi) => !assignedHighlights.has(hi)) ?? null;

  return plays.map((play, pi) => {
    const hi = assignments.get(pi);
    if (hi !== undefined) {
      const hl       = highlights[hi];
      const matchScore = scores[pi][hi];
      // "exact" requires player_id match (score contribution ≥ 20)
      const isExact  = matchScore >= 20;
      return {
        ...play,
        matchQuality:   isExact ? "exact" : "fuzzy",
        exactVideoMatch: isExact,
        fallbackUsed:   false,
        videoTitle:     hl.title,
        videoUrl:       hl.videoUrl,
        thumbnailUrl:   hl.thumbnailUrl,
      };
    }

    // No individual match — attach fallback if available
    if (fallbackHl) {
      return {
        ...play,
        matchQuality:    "none" as MatchQuality,
        exactVideoMatch: false,
        fallbackUsed:    true,
        videoTitle:      fallbackHl.title,
        videoUrl:        fallbackHl.videoUrl,
        thumbnailUrl:    fallbackHl.thumbnailUrl,
      };
    }

    return { ...play, matchQuality: "none", exactVideoMatch: false, fallbackUsed: false };
  });
}
