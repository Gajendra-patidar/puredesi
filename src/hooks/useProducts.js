import { useState, useEffect } from 'react';
import { api } from '../api/client';
import { PRODUCTS as FALLBACK_PRODUCTS } from '../data/products';

export function useProducts() {
  const [products, setProducts] = useState(FALLBACK_PRODUCTS);
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    let mounted = true;
    api
      .getProducts()
      .then((data) => {
        if (mounted && Array.isArray(data) && data.length > 0) {
          setProducts(data);
          setIsLive(true);
        }
      })
      .catch(() => {
        // Gracefully keep fallback seed products when backend isn't started yet
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  return { products, loading, isLive };
}
