import { MLB_TEAMS } from "@/data/mockData";

interface TeamPickerProps {
  favorites: string[];
  onToggle: (team: string) => void;
  canAddMore: boolean;
}

export function TeamPicker({ favorites, onToggle, canAddMore }: TeamPickerProps) {
  return (
    <div>
      <p className="text-xs text-gray-500 mb-4 leading-relaxed">
        Select up to 3 teams. They'll be highlighted in today's games.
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
              className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl border transition-colors text-left ${
                isFav
                  ? "bg-blue-500/10 border-blue-500/40 text-white"
                  : disabled
                  ? "bg-gray-800/20 border-gray-700/20 text-gray-700 cursor-not-allowed"
                  : "bg-gray-800/60 border-gray-700/40 text-gray-200 active:bg-gray-700/50"
              }`}
            >
              <span className={`text-sm font-medium ${isFav ? "text-white" : disabled ? "text-gray-700" : "text-gray-200"}`}>
                {team}
              </span>
              {isFav ? (
                <span className="text-blue-400 text-base leading-none">★</span>
              ) : !disabled ? (
                <span className="text-gray-700 text-base leading-none">+</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
