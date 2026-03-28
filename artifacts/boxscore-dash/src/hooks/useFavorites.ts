import { useState, useEffect } from "react";

const STORAGE_KEY = "boxscore-dash-favorites";
const MAX_FAVORITES = 3;

export function useFavorites() {
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
  }, [favorites]);

  const toggleFavorite = (team: string) => {
    setFavorites((prev) => {
      if (prev.includes(team)) {
        return prev.filter((t) => t !== team);
      }
      if (prev.length >= MAX_FAVORITES) {
        return prev;
      }
      return [...prev, team];
    });
  };

  const isFavorite = (team: string) => favorites.includes(team);

  const canAddMore = favorites.length < MAX_FAVORITES;

  return { favorites, toggleFavorite, isFavorite, canAddMore };
}
