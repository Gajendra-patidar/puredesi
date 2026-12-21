import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Search, SlidersHorizontal } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import SeoHead from '../components/SeoHead';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { useProducts } from '../hooks/useProducts';

export default function ShopPage() {
  const [selectedCat, setSelectedCat] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const { products } = useProducts();
  const { categories } = useSiteSettings();

  const visibleProducts = useMemo(() => {
    let list = products.filter((p) => {
      const matchCat = selectedCat === 'All' || p.category === selectedCat;
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.shortDesc.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });

    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.variants[0].price - b.variants[0].price);
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.variants[0].price - a.variants[0].price);
    } else if (sortBy === 'rating') {
      list = [...list].sort((a, b) => b.rating - a.rating);
    }
    return list;
  }, [products, selectedCat, searchQuery, sortBy]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '3rem' }}
    >
      <SeoHead
        title="Shop Pure Desi Ghee, Desi Cow Ghee & A2 Cow Ghee"
        description="Order lab-tested pure desi ghee, A2 Gir cow bilona ghee, Lakadong haldi ghee, and festive desi cow ghee combos packed in UV-safe glass jars."
        path="/shop"
      />
      <div className="container">
        <div style={{ marginBottom: '2.2rem' }}>
          <span className="eyebrow">100% Cultured & Lab-Verified</span>
          <h1 className="section-title" style={{ fontSize: 'clamp(2.3rem, 4.5vw, 3.6rem)' }}>
            Shop Pure देसी Ghee
          </h1>
          <p className="section-subtitle">
            Authentic pure desi ghee, desi cow ghee, and hand-churned A2 Gir Cow Bilona Ghee —
            plus Ayurvedic Haldi Ghee and festive combos packed in eco-safe glass jars.
          </p>
        </div>

        {/* Search + Sort Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '1rem',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '1rem 1.2rem',
            borderRadius: '20px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-warm)',
            marginBottom: '1.5rem',
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '420px' }}>
            <Search
              size={17}
              color="#6e6659"
              style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search A2 Gir cow ghee, haldi ghee, combos..."
              style={{
                width: '100%',
                padding: '0.68rem 1rem 0.68rem 2.5rem',
                borderRadius: '999px',
                border: '1px solid var(--border-warm)',
                background: 'var(--bg-ivory)',
                fontSize: '0.9rem',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <SlidersHorizontal size={16} color="#5c111e" />
            <label htmlFor="sort-select" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--ink-700)' }}>
              Sort:
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{
                padding: '0.55rem 0.9rem',
                borderRadius: '999px',
                border: '1px solid var(--border-warm)',
                background: 'var(--bg-ivory)',
                fontSize: '0.86rem',
                fontWeight: 600,
                color: 'var(--forest-800)',
              }}
            >
              <option value="featured">Featured Harvest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', marginBottom: '2.2rem' }}>
          {categories.map((cat) => {
            const active = cat === selectedCat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                style={{
                  padding: '0.52rem 1.05rem',
                  borderRadius: '999px',
                  border: active ? '1.5px solid var(--forest-800)' : '1px solid var(--border-warm)',
                  background: active ? 'var(--forest-800)' : 'var(--bg-card)',
                  color: active ? '#fffdf8' : 'var(--ink-700)',
                  fontWeight: active ? 700 : 500,
                  fontSize: '0.85rem',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Results */}
        {visibleProducts.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '4rem 1rem',
              background: 'var(--bg-card)',
              borderRadius: '22px',
              border: '1px solid var(--border-warm)',
            }}
          >
            <h3 style={{ margin: '0 0 0.5rem', color: 'var(--forest-800)' }}>No matching ghee products</h3>
            <p style={{ color: 'var(--ink-500)', marginBottom: '1rem' }}>
              Try clearing your search or selecting "All" categories.
            </p>
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setSelectedCat('All');
                setSearchQuery('');
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
              gap: '1.6rem',
            }}
          >
            {visibleProducts.map((product, i) => (
              <ProductCard key={product.id} product={product} index={i} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
