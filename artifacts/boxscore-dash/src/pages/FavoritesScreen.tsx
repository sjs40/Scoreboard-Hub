import { TeamPicker } from "@/components/TeamPicker";

interface FavoritesScreenProps {
  favorites: string[];
  onToggle: (team: string) => void;
  canAddMore: boolean;
}

export function FavoritesScreen({ favorites, onToggle, canAddMore }: FavoritesScreenProps) {
  return (
    <div className="px-4 pb-6">
      <div className="pt-5 pb-4">
        <h1 className="text-2xl font-bold text-white">Favorites</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {favorites.length} / 3 teams selected
        </p>
      </div>

      {favorites.length > 0 && (
        <div className="mb-5 p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30">
          <p className="text-xs text-blue-400 font-medium mb-1.5">YOUR FAVORITES</p>
          <div className="flex flex-wrap gap-2">
            {favorites.map((team) => (
              <span
                key={team}
                className="text-sm text-blue-300 bg-blue-500/10 px-2.5 py-1 rounded-lg"
              >
                ★ {team}
              </span>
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
