import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Star, ShoppingBag, Check } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function ProductCard({ product, index = 0 }) {
  const [selectedVariant, setSelectedVariant] = useState(0);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const { addToCart } = useCart();

  const current = product.variants[selectedVariant] || product.variants[0];
  const discountPct = Math.round(((current.mrp - current.price) / current.mrp) * 100);

  const handleAdd = (e) => {
    e.preventDefault();
    addToCart(product, selectedVariant, 1);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1200);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, delay: index * 0.06 }}
      whileHover={{ y: -6 }}
      style={{
        borderRadius: '22px',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-warm)',
        boxShadow: 'var(--shadow-soft)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Image Link */}
      <Link
        to={`/product/${product.slug}`}
        style={{
          position: 'relative',
          display: 'block',
          aspectRatio: '1 / 1',
          overflow: 'hidden',
          background: 'var(--bg-parchment)',
        }}
      >
        <motion.img
          src={product.image}
          alt={product.name}
          loading="lazy"
          decoding="async"
          whileHover={{ scale: 1.06 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
        {/* Badge */}
        <span
          style={{
            position: 'absolute',
            top: '14px',
            left: '14px',
            background: 'rgba(92, 17, 30, 0.92)',
            color: '#f6dfad',
            fontSize: '0.72rem',
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            padding: '0.32rem 0.72rem',
            borderRadius: '999px',
          }}
        >
          {product.badge}
        </span>

        {discountPct > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '14px',
              right: '14px',
              background: '#fffdf8',
              color: '#9c4a2b',
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '0.3rem 0.65rem',
              borderRadius: '999px',
              border: '1px solid rgba(156,74,43,0.22)',
            }}
          >
            {discountPct}% OFF
          </span>
        )}
      </Link>

      {/* Body */}
      <div
        style={{
          padding: '1.15rem 1.2rem 1.25rem',
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.76rem',
            color: 'var(--ink-500)',
            marginBottom: '0.35rem',
          }}
        >
          <span style={{ fontWeight: 600, color: 'var(--gold-600)' }}>{product.hindiTag}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontWeight: 700, color: 'var(--ink-900)' }}>
            <Star size={13} fill="#e5a93b" color="#e5a93b" />
            {product.rating} ({product.reviews})
          </span>
        </div>

        <Link to={`/product/${product.slug}`}>
          <h3
            style={{
              margin: '0 0 0.45rem',
              fontSize: '1.35rem',
              lineHeight: 1.18,
              color: 'var(--forest-800)',
            }}
          >
            {product.name}
          </h3>
        </Link>

        <p
          style={{
            margin: '0 0 0.9rem',
            fontSize: '0.86rem',
            color: 'var(--ink-700)',
            lineHeight: 1.48,
            flex: 1,
          }}
        >
          {product.shortDesc}
        </p>

        {/* Pack Size Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.95rem' }}>
          {product.variants.map((v, idx) => {
            const active = idx === selectedVariant;
            return (
              <button
                key={v.size}
                type="button"
                onClick={() => setSelectedVariant(idx)}
                style={{
                  padding: '0.32rem 0.68rem',
                  borderRadius: '999px',
                  fontSize: '0.75rem',
                  fontWeight: active ? 700 : 500,
                  border: active ? '1.5px solid var(--forest-800)' : '1px solid var(--border-warm)',
                  background: active ? 'var(--forest-800)' : 'var(--bg-ivory)',
                  color: active ? '#fffdf8' : 'var(--ink-700)',
                  transition: 'all 0.2s ease',
                }}
              >
                {v.size}
              </button>
            );
          })}
        </div>

        {/* Price + Add CTA */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            paddingTop: '0.75rem',
            borderTop: '1px solid var(--border-warm)',
          }}
        >
          <div>
            <span style={{ fontSize: '1.22rem', fontWeight: 700, color: 'var(--forest-800)' }}>
              â‚¹{current.price}
            </span>
            {current.mrp > current.price && (
              <span
                style={{
                  fontSize: '0.82rem',
                  color: 'var(--ink-500)',
                  textDecoration: 'line-through',
                  marginLeft: '0.4rem',
                }}
              >
                â‚¹{current.mrp}
              </span>
            )}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.93 }}
            onClick={handleAdd}
            className={addedFeedback ? 'btn-gold' : 'btn-primary'}
            style={{ padding: '0.58rem 1.05rem', fontSize: '0.82rem' }}
          >
            {addedFeedback ? <Check size={15} /> : <ShoppingBag size={15} />}
            <span>{addedFeedback ? 'Added' : 'Add to Cart'}</span>
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}
