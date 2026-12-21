import { useState, useEffect } from 'react';
import { api } from '../api/client';
import { RECIPES as FALLBACK_RECIPES } from '../data/products';

export function useRecipes() {
  const [recipes, setRecipes] = useState(FALLBACK_RECIPES);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api
      .getRecipes()
      .then((data) => {
        if (mounted && Array.isArray(data) && data.length > 0) {
          setRecipes(data);
        }
      })
      .catch(() => {
        // Fallback to static recipes if offline
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return { recipes, loading };
}
