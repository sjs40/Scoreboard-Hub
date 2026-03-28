import { MLB_TEAMS } from "@/data/mockData";

interface TeamPickerProps {
  favorites: string[];
  onToggle: (team: string) => void;
  canAddMore: boolean;
}

export function TeamPicker({ favorites, onToggle, canAddMore }: TeamPickerProps) {
  return (
    <div>
      <p className="text-sm text-gray-400 mb-4">
        Select up to 3 teams to follow. Your favorites will be highlighted in
        today's games.
      </p>
      <div className="space-y-2">
        {MLB_TEAMS.map((team) => {
          const isFav = favorites.includes(team);
          const disabled = !isFav && !canAddMore;
          return (
            <button
              key={team}
              onClick={() => onToggle(team)}
              disabled={disabled}
              className={`w-full flex items-center justify-between p-3.5 rounded-xl border transition-colors text-left ${
                isFav
                  ? "bg-blue-500/10 border-blue-500/50 text-white"
                  : disabled
                  ? "bg-gray-800/30 border-gray-700/30 text-gray-600 cursor-not-allowed"
                  : "bg-gray-800/60 border-gray-700/50 text-gray-200 active:bg-gray-700/60"
              }`}
            >
              <span className="font-medium">{team}</span>
              {isFav && (
                <span className="text-blue-400 text-lg">★</span>
              )}
              {!isFav && !disabled && (
                <span className="text-gray-600 text-lg">☆</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
