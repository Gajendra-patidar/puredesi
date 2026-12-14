import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Star,
  CheckCircle2,
  ShieldCheck,
  Plus,
  Minus,
  ShoppingBag,
  ArrowLeft,
  Flame,
} from 'lucide-react';
import { useProducts } from '../hooks/useProducts';
import { useCart } from '../context/CartContext';
import ProductGifShowcase from '../components/ProductGifShowcase';
import ProductCard from '../components/ProductCard';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const { products } = useProducts();
  const product = products.find((p) => p.slug === slug) || products[0];
  const [variantIdx, setVariantIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const { addToCart } = useCart();

  useEffect(() => {
    window.scrollTo(0, 0);
    setVariantIdx(0);
    setQty(1);
  }, [slug]);

  const currentVariant = product.variants[variantIdx] || product.variants[0];
  const related = products.filter((p) => p.id !== product.id).slice(0, 3);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '2.2rem' }}
    >
      <div className="container">
        <Link
          to="/shop"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            fontSize: '0.88rem',
            fontWeight: 600,
            color: 'var(--forest-800)',
            marginBottom: '1.5rem',
          }}
        >
          <ArrowLeft size={16} /> Back to Shop Dairy
        </Link>

        {/* Main Product Split */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '2.8rem',
            alignItems: 'start',
          }}
        >
          {/* Left: Product Photo */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            style={{
              borderRadius: '26px',
              overflow: 'hidden',
              border: '1px solid var(--border-warm)',
              background: 'var(--bg-card)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            <img
              src={product.image}
              alt={product.name}
              style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover' }}
            />
          </motion.div>

          {/* Right: Details & Purchase */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span
                style={{
                  background: 'var(--forest-800)',
                  color: '#f6dfad',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '0.3rem 0.75rem',
                  borderRadius: '999px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                }}
              >
                {product.badge}
              </span>
              <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--gold-600)' }}>
                {product.hindiTag}
              </span>
            </div>

            <h1
              style={{
                fontSize: 'clamp(2.1rem, 3.6vw, 3rem)',
                color: 'var(--forest-800)',
                margin: '0.65rem 0 0.5rem',
                lineHeight: 1.08,
              }}
            >
              {product.name}
            </h1>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.1rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 700 }}>
                <Star size={16} fill="#e5a93b" color="#e5a93b" />
                {product.rating}
              </span>
              <span style={{ fontSize: '0.86rem', color: 'var(--ink-500)' }}>
                ({product.reviews} verified kitchen reviews)
              </span>
              <span style={{ fontSize: '0.82rem', color: '#1e5439', fontWeight: 600 }}>
                • Batch #{product.batchNo}
              </span>
            </div>

            <p style={{ fontSize: '0.98rem', color: 'var(--ink-700)', lineHeight: 1.65, marginBottom: '1.4rem' }}>
              {product.description}
            </p>

            {/* Pack Size Selector */}
            <div style={{ marginBottom: '1.4rem' }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--forest-800)', marginBottom: '0.55rem' }}>
                Select Glass Jar / Pack Size:
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                {product.variants.map((v, idx) => {
                  const active = idx === variantIdx;
                  return (
                    <button
                      key={v.size}
                      type="button"
                      onClick={() => setVariantIdx(idx)}
                      style={{
                        padding: '0.6rem 1.05rem',
                        borderRadius: '14px',
                        border: active ? '2px solid var(--forest-800)' : '1px solid var(--border-warm)',
                        background: active ? 'var(--bg-parchment)' : 'var(--bg-card)',
                        color: 'var(--forest-800)',
                        fontWeight: active ? 700 : 500,
                        fontSize: '0.88rem',
                      }}
                    >
                      {v.size} — ₹{v.price}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Price & Add to Cart Row */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '1.25rem',
                padding: '1.1rem 1.25rem',
                borderRadius: '18px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                marginBottom: '1.5rem',
              }}
            >
              <div>
                <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--forest-800)', lineHeight: 1 }}>
                  ₹{currentVariant.price * qty}
                </div>
                {currentVariant.mrp > currentVariant.price && (
                  <div style={{ fontSize: '0.84rem', color: 'var(--ink-500)', marginTop: '0.2rem' }}>
                    MRP <span style={{ textDecoration: 'line-through' }}>₹{currentVariant.mrp * qty}</span>{' '}
                    <span style={{ color: '#9c4a2b', fontWeight: 700 }}>
                      (Save ₹{(currentVariant.mrp - currentVariant.price) * qty})
                    </span>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: 'auto' }}>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-warm)',
                    background: 'var(--bg-ivory)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Minus size={15} />
                </button>
                <span style={{ fontWeight: 700, minWidth: '24px', textAlign: 'center' }}>{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-warm)',
                    background: 'var(--bg-ivory)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Plus size={15} />
                </button>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => addToCart(product, variantIdx, qty)}
                className="btn-primary"
              >
                <ShoppingBag size={17} />
                Add to Basket
              </motion.button>
            </div>

            {/* Highlights */}
            <div style={{ display: 'grid', gap: '0.55rem', marginBottom: '1.5rem' }}>
              {product.highlights.map((h) => (
                <div key={h} style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.9rem' }}>
                  <CheckCircle2 size={16} color="#143d29" />
                  <span>{h}</span>
                </div>
              ))}
            </div>

            {/* Nutrition & Batch Quick Grid */}
            <div
              style={{
                padding: '1.1rem 1.25rem',
                borderRadius: '18px',
                background: 'var(--bg-parchment)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '0.7rem',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--forest-800)', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <ShieldCheck size={16} color="#b07314" /> Nutrition & Purity Profile
                </span>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#9c4a2b', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  <Flame size={13} /> Smoke Point: {product.smokePoint}
                </span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                  gap: '0.7rem',
                }}
              >
                {Object.entries(product.nutrition).map(([k, v]) => (
                  <div key={k} style={{ background: 'var(--bg-card)', padding: '0.6rem 0.75rem', borderRadius: '12px' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--ink-500)', textTransform: 'capitalize' }}>
                      {k.replace(/([A-Z])/g, ' $1')}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--forest-800)' }}>{v}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Real Product Showcase */}
        <div
          style={{
            marginTop: '4rem',
            padding: '2.5rem',
            borderRadius: '28px',
            background: 'var(--bg-parchment)',
            border: '1px solid var(--border-warm)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            alignItems: 'center',
            gap: '2.5rem',
          }}
        >
          <div>
            <span className="eyebrow">Small-Batch Harvest</span>
            <h2 className="section-title">Pure देसी Dairy Craft</h2>
            <p className="section-subtitle">
              From golden A2 Gir Cow Bilona Ghee to creamy Murrah Buffalo Ghee and earthen-pot
              Makhan—every jar is slow-simmered and glass-packed fresh.
            </p>
          </div>
          <ProductGifShowcase />
        </div>

        {/* Related Products */}
        <div style={{ marginTop: '4.5rem' }}>
          <h2 className="section-title" style={{ marginBottom: '1.6rem' }}>
            Pair With More Pure देसी Dairy
          </h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
              gap: '1.6rem',
            }}
          >
            {related.map((p, idx) => (
              <ProductCard key={p.id} product={p} index={idx} />
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
