import { TeamPicker } from "@/components/TeamPicker";

interface FavoritesScreenProps {
  favorites: string[];
  onToggle: (team: string) => void;
  canAddMore: boolean;
}

export function FavoritesScreen({ favorites, onToggle, canAddMore }: FavoritesScreenProps) {
  return (
    <div className="px-4 pb-6">
      <div className="pt-6 pb-5">
        <h1 className="text-[28px] font-bold text-white tracking-tight">Favorites</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {favorites.length === 0
            ? "No teams selected yet"
            : `${favorites.length} of 3 selected`}
        </p>
      </div>

      {favorites.length > 0 && (
        <div className="mb-5 p-4 rounded-2xl bg-blue-500/8 border border-blue-500/25">
          <p className="text-[10px] text-blue-400/80 font-bold tracking-widest uppercase mb-3">
            Your Teams
          </p>
          <div className="flex flex-col gap-2">
            {favorites.map((team) => (
              <div key={team} className="flex items-center justify-between">
                <span className="text-sm font-medium text-blue-200">{team}</span>
                <button
                  onClick={() => onToggle(team)}
                  className="text-blue-400/60 text-xs font-medium active:text-blue-300 transition-colors px-1"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <TeamPicker
        favorites={favorites}
        onToggle={onToggle}
        canAddMore={canAddMore}
      />
    </div>
  );
}
