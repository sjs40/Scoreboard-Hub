import { useState, useEffect, useRef } from "react";
import type { MatchedScoringPlay } from "@/api/scoringPlays";
import type { Game } from "@/types";

interface ScoringPlaysCardProps {
  game: Game;
  plays: MatchedScoringPlay[];
  hasAnyVideo: boolean;
  /** Link to watch all highlights (opens in new tab). Optional. */
  allHighlightsUrl?: string;
}

// ─── Event type badge color ───────────────────────────────────────────────────

function eventColor(eventType: string): string {
  const e = eventType.toLowerCase();
  if (e.includes("home run")) return "bg-orange-500/20 text-orange-400 border border-orange-500/25";
  if (e.includes("triple"))   return "bg-purple-500/20 text-purple-400 border border-purple-500/25";
  if (e.includes("double"))   return "bg-blue-500/20 text-blue-400 border border-blue-500/25";
  if (e.includes("single"))   return "bg-green-500/20 text-green-400 border border-green-500/25";
  if (e.includes("walk") || e.includes("hit by pitch"))
                               return "bg-teal-500/20 text-teal-400 border border-teal-500/25";
  return "bg-gray-600/25 text-gray-400 border border-gray-600/30";
}

function eventShortLabel(eventType: string): string {
  const e = eventType.toLowerCase();
  if (e.includes("home run"))      return "HR";
  if (e.includes("triple"))        return "3B";
  if (e.includes("double"))        return "2B";
  if (e.includes("single"))        return "1B";
  if (e.includes("walk"))          return "BB";
  if (e.includes("hit by pitch"))  return "HBP";
  if (e.includes("sac fly"))       return "SF";
  if (e.includes("field"))         return "FC";
  return eventType.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 3);
}

// ─── Inning label ─────────────────────────────────────────────────────────────

function inningLabel(inning: number, half: "top" | "bottom"): string {
  return `${half === "top" ? "T" : "B"}${inning}`;
}

// ─── Video modal ──────────────────────────────────────────────────────────────

interface VideoModalProps {
  url: string;
  title: string;
  onClose: () => void;
}

function VideoModal({ url, title, onClose }: VideoModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  // Close on backdrop tap
  function handleOverlayClick(e: React.MouseEvent) {
    if (e.target === overlayRef.current) onClose();
  }

  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Prevent body scroll while modal is open
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 px-4"
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-[env(safe-area-inset-top,16px)] right-4 mt-4 p-2 rounded-full bg-gray-800 text-gray-400 hover:text-white z-10"
        aria-label="Close video"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path strokeLinecap="round" d="M6 6l12 12M6 18L18 6" />
        </svg>
      </button>

      {/* Title */}
      <p className="text-xs text-gray-400 text-center mb-3 px-8 leading-snug max-w-xs">
        {title}
      </p>

      {/* Video player */}
      <div className="w-full max-w-md rounded-xl overflow-hidden bg-black shadow-2xl">
        <video
          src={url}
          controls
          autoPlay
          playsInline
          className="w-full aspect-video object-contain bg-black"
        />
      </div>

      <p className="text-[11px] text-gray-600 mt-3">Tap outside to close</p>
    </div>
  );
}

// ─── Single scoring-play row ──────────────────────────────────────────────────

interface PlayRowProps {
  play: MatchedScoringPlay;
  awayAbbr: string;
  homeAbbr: string;
  onWatchClip: (play: MatchedScoringPlay) => void;
}

function PlayRow({ play, awayAbbr, homeAbbr, onWatchClip }: PlayRowProps) {
  const hasClip     = !!play.videoUrl && !play.fallbackUsed;
  const hasFallback = !!play.videoUrl && play.fallbackUsed;

  return (
    <div className="py-3 border-b border-gray-700/25 last:border-0">
      {/* Top row: inning + event badge + score */}
      <div className="flex items-center gap-2 mb-1.5">
        {/* Inning chip */}
        <span className="shrink-0 text-[10px] font-bold text-gray-500 bg-gray-800 border border-gray-700/60 px-1.5 py-0.5 rounded tabular-nums">
          {inningLabel(play.inning, play.halfInning)}
        </span>

        {/* Event type badge */}
        <span className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded ${eventColor(play.eventType)}`}>
          {eventShortLabel(play.eventType)}
        </span>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Updated score */}
        <span className="text-[11px] font-semibold text-gray-400 tabular-nums shrink-0">
          {awayAbbr} {play.awayScore} – {play.homeScore} {homeAbbr}
        </span>
      </div>

      {/* Description + optional player name */}
      <p className="text-[13px] text-gray-300 leading-snug mb-2">
        {play.shortDescription}
      </p>

      {/* Video button */}
      {hasClip && (
        <button
          onClick={() => onWatchClip(play)}
          className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-400 hover:text-blue-300 active:opacity-70 transition-colors"
        >
          {/* Play triangle */}
          <span className="flex items-center justify-center w-5 h-5 rounded-full bg-blue-500/15 border border-blue-500/25 shrink-0">
            <svg viewBox="0 0 10 12" className="w-2.5 h-2.5 ml-0.5" fill="currentColor">
              <path d="M0 0l10 6-10 6z" />
            </svg>
          </span>
          Watch Clip
          {play.matchQuality === "exact" && (
            <span className="text-[9px] text-gray-600 font-normal ml-0.5">Exact</span>
          )}
          {play.matchQuality === "fuzzy" && (
            <span className="text-[9px] text-gray-600 font-normal ml-0.5">Matched</span>
          )}
        </button>
      )}

      {hasFallback && (
        <button
          onClick={() => onWatchClip(play)}
          className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-500 hover:text-gray-400 active:opacity-70 transition-colors"
        >
          <span className="flex items-center justify-center w-5 h-5 rounded-full bg-gray-700/50 border border-gray-600/40 shrink-0">
            <svg viewBox="0 0 10 12" className="w-2.5 h-2.5 ml-0.5" fill="currentColor">
              <path d="M0 0l10 6-10 6z" />
            </svg>
          </span>
          Watch Highlight
        </button>
      )}
    </div>
  );
}

// ─── Card ─────────────────────────────────────────────────────────────────────

export function ScoringPlaysCard({ game, plays, hasAnyVideo }: ScoringPlaysCardProps) {
  const [activePlay, setActivePlay] = useState<MatchedScoringPlay | null>(null);

  if (plays.length === 0) return null;

  // Count how many plays have no individual clip match
  const unmatchedCount = plays.filter((p) => p.matchQuality === "none" && !p.videoUrl).length;
  const matchedCount   = plays.filter((p) => p.matchQuality !== "none").length;

  return (
    <>
      <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
        {/* Card header */}
        <div className="px-4 py-3 border-b border-gray-700/40 flex items-center justify-between">
          <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
            Scoring Plays
          </h3>
          {hasAnyVideo && (
            <span className="text-[10px] text-gray-600">
              {matchedCount}/{plays.length} clips
            </span>
          )}
        </div>

        {/* Play list */}
        <div className="px-4">
          {plays.map((play) => (
            <PlayRow
              key={play.atBatIndex}
              play={play}
              awayAbbr={game.awayTeamAbbr}
              homeAbbr={game.homeTeamAbbr}
              onWatchClip={setActivePlay}
            />
          ))}
        </div>

        {/* Footer: note when some plays have no clip */}
        {unmatchedCount > 0 && hasAnyVideo && (
          <div className="px-4 pb-3 pt-1">
            <p className="text-[10px] text-gray-600">
              {unmatchedCount} scoring {unmatchedCount === 1 ? "play" : "plays"} without an individual clip
            </p>
          </div>
        )}
      </div>

      {/* Video modal (rendered outside the card so it covers the whole screen) */}
      {activePlay?.videoUrl && (
        <VideoModal
          url={activePlay.videoUrl}
          title={activePlay.videoTitle ?? activePlay.shortDescription}
          onClose={() => setActivePlay(null)}
        />
      )}
    </>
  );
}
