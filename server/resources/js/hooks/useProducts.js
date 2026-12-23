import { useState, useEffect } from 'react';
import { api } from '../api/client';
import { PRODUCTS as FALLBACK_PRODUCTS } from '../data/products';

let cachedProducts = null;
let cachedAt = 0;
let inflightPromise = null;
const CACHE_TTL_MS = 60_000;

export function invalidateProductsCache() {
  cachedProducts = null;
  cachedAt = 0;
  inflightPromise = null;
}

function fetchProductsDeduped() {
  const now = Date.now();
  if (cachedProducts && now - cachedAt < CACHE_TTL_MS) {
    return Promise.resolve(cachedProducts);
  }
  if (!inflightPromise) {
    inflightPromise = api
      .getProducts()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          cachedProducts = data;
          cachedAt = Date.now();
        }
        return data;
      })
      .finally(() => {
        inflightPromise = null;
      });
  }
  return inflightPromise;
}

export function useProducts() {
  const [products, setProducts] = useState(cachedProducts || FALLBACK_PRODUCTS);
  const [loading, setLoading] = useState(!cachedProducts);
  const [isLive, setIsLive] = useState(Boolean(cachedProducts));

  useEffect(() => {
    let mounted = true;
    fetchProductsDeduped()
      .then((data) => {
        if (mounted && Array.isArray(data) && data.length > 0) {
          setProducts(data);
          setIsLive(true);
        }
      })
      .catch(() => {
        // Gracefully keep fallback seed products when backend isn't reachable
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
