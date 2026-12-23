import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Star,
  CheckCircle2,
  ShieldCheck,
  Plus,
  Minus,
  ShoppingBag,
  ArrowLeft,
  Flame,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  X,
} from 'lucide-react';
import { useProducts } from '../hooks/useProducts';
import { useCart } from '../context/CartContext';
import { api } from '../api/client';
import ProductGifShowcase from '../components/ProductGifShowcase';
import ProductCard from '../components/ProductCard';
import SeoHead from '../components/SeoHead';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const { products } = useProducts();
  const product = products.find((p) => p.slug === slug) || products[0];
  const [variantIdx, setVariantIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [productReviews, setProductReviews] = useState([]);
  const { addToCart } = useCart();

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const primary = typeof product.image === 'string' ? product.image.trim() : '';
    const raw = Array.isArray(product.images) ? product.images : [];
    const unique = [];
    for (const url of [primary, ...raw]) {
      const clean = typeof url === 'string' ? url.trim() : '';
      if (clean && !unique.includes(clean)) {
        unique.push(clean);
      }
    }
    return unique.length > 0 ? unique : ['/images/a2-gir-ghee.jpg'];
  }, [product]);

  useEffect(() => {
    window.scrollTo(0, 0);
    setVariantIdx(0);
    setQty(1);
    setActiveImageIdx(0);
    setLightboxOpen(false);
  }, [slug]);

  useEffect(() => {
    if (!lightboxOpen || galleryImages.length <= 1) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      else if (e.key === 'ArrowRight') setActiveImageIdx((prev) => (prev + 1) % galleryImages.length);
      else if (e.key === 'ArrowLeft') setActiveImageIdx((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen, galleryImages.length]);

  useEffect(() => {
    if (!product?.id) return;
    api
      .getReviews({ productCode: product.id, limit: 6 })
      .then((data) => setProductReviews(Array.isArray(data.reviews) ? data.reviews : []))
      .catch(() => setProductReviews([]));
  }, [product?.id]);

  const currentVariant = product.variants[variantIdx] || product.variants[0];
  const related = products.filter((p) => p.id !== product.id).slice(0, 3);
  const currentImage = galleryImages[activeImageIdx] || galleryImages[0] || product.image;
  const absoluteGalleryImages = galleryImages.map((u) =>
    u.startsWith('http') ? u : `https://pure-desi.com${u}`
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '2.2rem' }}
    >
      <SeoHead
        title={`${product.name} — Pure Desi Ghee & A2 Cow Ghee`}
        description={product.shortDesc || product.description}
        path={`/product/${product.slug}`}
        image={absoluteGalleryImages[0]}
        schema={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: product.description || product.shortDesc,
          image: absoluteGalleryImages,
          brand: { '@type': 'Brand', name: 'Pure Desi' },
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: currentVariant?.price || 0,
            availability: 'https://schema.org/InStock',
          },
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: product.rating || 4.9,
            reviewCount: Math.max(1, product.reviews || 1),
          },
        }}
      />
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
          <ArrowLeft size={16} /> Back to Shop Ghee
        </Link>

        {/* Main Product Split */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
            gap: '2.8rem',
            alignItems: 'start',
          }}
        >
          {/* Left: Product Multi-Image Gallery */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            style={{ display: 'grid', gap: '0.85rem' }}
          >
            <div
              style={{
                position: 'relative',
                borderRadius: '26px',
                overflow: 'hidden',
                border: '1px solid var(--border-warm)',
                background: 'var(--bg-card)',
                boxShadow: 'var(--shadow-soft)',
                aspectRatio: '1 / 1',
              }}
            >
              <AnimatePresence mode="wait">
                <motion.img
                  key={`${currentImage}-${activeImageIdx}`}
                  src={currentImage}
                  alt={`${product.name} — view ${activeImageIdx + 1}`}
                  initial={{ opacity: 0, scale: 1.02 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28 }}
                  onClick={() => setLightboxOpen(true)}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'zoom-in', display: 'block' }}
                />
              </AnimatePresence>

              {/* Zoom Hint */}
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="Zoom product image"
                style={{
                  position: 'absolute',
                  top: '14px',
                  right: '14px',
                  width: '36px',
                  height: '36px',
                  borderRadius: '999px',
                  border: '1px solid rgba(251,247,238,0.65)',
                  background: 'rgba(14, 44, 29,0.65)',
                  color: '#f6dfad',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backdropFilter: 'blur(4px)',
                }}
              >
                <ZoomIn size={16} />
              </button>

              {galleryImages.length > 1 && (
                <>
                  <span
                    style={{
                      position: 'absolute',
                      bottom: '14px',
                      right: '14px',
                      padding: '0.25rem 0.65rem',
                      borderRadius: '999px',
                      background: 'rgba(14, 44, 29,0.72)',
                      color: '#f6dfad',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      backdropFilter: 'blur(4px)',
                    }}
                  >
                    {activeImageIdx + 1} / {galleryImages.length}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((prev) => (prev - 1 + galleryImages.length) % galleryImages.length)
                    }
                    aria-label="Previous product image"
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '38px',
                      height: '38px',
                      borderRadius: '999px',
                      border: '1px solid rgba(251,247,238,0.6)',
                      background: 'rgba(14, 44, 29,0.68)',
                      color: '#f6dfad',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backdropFilter: 'blur(4px)',
                    }}
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveImageIdx((prev) => (prev + 1) % galleryImages.length)}
                    aria-label="Next product image"
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '38px',
                      height: '38px',
                      borderRadius: '999px',
                      border: '1px solid rgba(251,247,238,0.6)',
                      background: 'rgba(14, 44, 29,0.68)',
                      color: '#f6dfad',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backdropFilter: 'blur(4px)',
                    }}
                  >
                    <ChevronRight size={20} />
                  </button>
                </>
              )}
            </div>

            {/* Thumbnail Strip */}
            {galleryImages.length > 1 && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))',
                  gap: '0.6rem',
                }}
              >
                {galleryImages.map((imgUrl, idx) => {
                  const active = idx === activeImageIdx;
                  return (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      aria-label={`View image ${idx + 1} of ${product.name}`}
                      style={{
                        padding: 0,
                        aspectRatio: '1 / 1',
                        borderRadius: '14px',
                        overflow: 'hidden',
                        border: active ? '2.5px solid var(--forest-800)' : '1px solid var(--border-warm)',
                        background: 'var(--bg-card)',
                        opacity: active ? 1 : 0.72,
                        boxShadow: active ? '0 8px 18px -10px rgba(20, 61, 41,0.45)' : 'none',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <img
                        src={imgUrl}
                        alt={`${product.name} thumbnail ${idx + 1}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </motion.div>

          {/* Fullscreen Lightbox Modal */}
          <AnimatePresence>
            {lightboxOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setLightboxOpen(false)}
                style={{
                  position: 'fixed',
                  inset: 0,
                  zIndex: 200,
                  background: 'rgba(20, 10, 12, 0.88)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '1.5rem',
                }}
              >
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Close image preview"
                  style={{
                    position: 'absolute',
                    top: '20px',
                    right: '20px',
                    width: '42px',
                    height: '42px',
                    borderRadius: '999px',
                    border: '1px solid rgba(251,247,238,0.45)',
                    background: 'rgba(20, 61, 41,0.8)',
                    color: '#fbf7ee',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <X size={20} />
                </button>
                <div onClick={(e) => e.stopPropagation()} style={{ position: 'relative', maxWidth: 'min(90vw, 760px)', maxHeight: '86vh' }}>
                  <img
                    src={currentImage}
                    alt={`${product.name} enlarged view`}
                    style={{ maxWidth: '100%', maxHeight: '84vh', borderRadius: '20px', objectFit: 'contain', display: 'block' }}
                  />
                  {galleryImages.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveImageIdx((prev) => (prev - 1 + galleryImages.length) % galleryImages.length)
                        }
                        aria-label="Previous enlarged image"
                        style={{
                          position: 'absolute',
                          left: '-20px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          width: '42px',
                          height: '42px',
                          borderRadius: '999px',
                          border: '1px solid rgba(251,247,238,0.55)',
                          background: 'rgba(20, 61, 41,0.9)',
                          color: '#f6dfad',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <ChevronLeft size={22} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveImageIdx((prev) => (prev + 1) % galleryImages.length)}
                        aria-label="Next enlarged image"
                        style={{
                          position: 'absolute',
                          right: '-20px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          width: '42px',
                          height: '42px',
                          borderRadius: '999px',
                          border: '1px solid rgba(251,247,238,0.55)',
                          background: 'rgba(20, 61, 41,0.9)',
                          color: '#f6dfad',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <ChevronRight size={22} />
                      </button>
                    </>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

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
            <h2 className="section-title">Pure देसी Bilona Craft</h2>
            <p className="section-subtitle">
              From golden A2 Gir Cow Bilona Ghee to Ayurvedic Lakadong Haldi &amp; Black Pepper
              Ghee—every jar is slow-simmered and glass-packed fresh.
            </p>
          </div>
          <ProductGifShowcase />
        </div>

        {/* Product Customer Reviews */}
        <div style={{ marginTop: '4rem' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '1rem',
              marginBottom: '1.4rem',
            }}
          >
            <div>
              <span className="eyebrow">Verified Kitchen Feedback</span>
              <h2 className="section-title" style={{ margin: '0.2rem 0 0' }}>
                Customer Reviews for {product.name}
              </h2>
            </div>
            <Link to={`/reviews?product=${product.id}`} className="btn-outline">
              <Star size={16} /> Write a Review
            </Link>
          </div>

          {productReviews.length > 0 ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                gap: '1.25rem',
              }}
            >
              {productReviews.map((rev) => (
                <div
                  key={rev.id}
                  style={{
                    padding: '1.35rem',
                    borderRadius: '20px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-warm)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'inline-flex', gap: '0.2rem' }}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          size={14}
                          fill={s <= rev.rating ? '#e5a93b' : 'transparent'}
                          color={s <= rev.rating ? '#e5a93b' : '#c8bca6'}
                        />
                      ))}
                    </div>
                    {rev.isVerifiedPurchase && (
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '0.18rem 0.5rem',
                          borderRadius: '999px',
                          background: '#e7f4ec',
                          color: '#143d29',
                        }}
                      >
                        Verified Purchase
                      </span>
                    )}
                  </div>
                  {rev.title && (
                    <div style={{ fontWeight: 700, color: 'var(--forest-800)', fontSize: '0.96rem' }}>
                      {rev.title}
                    </div>
                  )}
                  <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-700)', lineHeight: 1.55, flex: 1 }}>
                    “{rev.comment}”
                  </p>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                    {rev.customerName}
                    {rev.city ? ` • ${rev.city}` : ''}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                padding: '1.5rem',
                borderRadius: '18px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                fontSize: '0.92rem',
                color: 'var(--ink-700)',
              }}
            >
              No customer reviews yet for {product.name}. Ordered this jar?{' '}
              <Link to={`/reviews?product=${product.id}`} style={{ color: 'var(--gold-600)', fontWeight: 700 }}>
                Be the first to share a review!
              </Link>
            </div>
          )}
        </div>

        {/* Related Products */}
        <div style={{ marginTop: '4.5rem' }}>
          <h2 className="section-title" style={{ marginBottom: '1.6rem' }}>
            Pair With More Pure देसी Ghee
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
