import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useSiteSettings } from '../context/SiteSettingsContext';

/**
 * Auto-scrolling Bilona churning process showcase for the
 * "From Glass Jar to Brass Spoon" section. Images & captions are
 * uploaded dynamically from Admin → Website CMS.
 */
export default function ProductGifShowcase() {
  const { settings } = useSiteSettings();
  const media = settings.media;
  const slides = useMemo(() => {
    const gallery = Array.isArray(media?.bilonaGallery)
      ? media.bilonaGallery.filter((item) => item && typeof item.url === 'string' && item.url.trim() !== '')
      : [];

    if (gallery.length > 0) {
      return gallery.map((item, idx) => ({
        url: item.url.trim(),
        caption: (item.caption || '').trim() || `Bilona Process Step ${idx + 1}`,
      }));
    }

    return [
      {
        url: '/images/pure-desi-product.gif',
        caption: 'Traditional Vedic Bilona — Crafted in Small Batches',
      },
    ];
  }, [media]);

  const intervalMs = Math.max(1500, Number(media?.bilonaAutoScrollMs) || 3200);
  const [rawActiveIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const activeIdx = rawActiveIdx < slides.length ? rawActiveIdx : 0;

  useEffect(() => {
    if (slides.length <= 1 || paused) return undefined;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [slides.length, paused, intervalMs]);

  const current = slides[activeIdx] || slides[0];
  const hasMultiple = slides.length > 1;

  const goPrev = () => setActiveIdx((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIdx((prev) => (prev + 1) % slides.length);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      style={{
        position: 'relative',
        borderRadius: '28px',
        background: 'linear-gradient(155deg, #fffdf8 0%, #f5ebd6 100%)',
        border: '1px solid rgba(200,138,30,0.28)',
        boxShadow: '0 24px 54px -18px rgba(20, 61, 41,0.16)',
        padding: '1.35rem',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          marginBottom: '0.8rem',
          flexWrap: 'wrap',
        }}
      >
        <span
          style={{
            fontSize: '0.72rem',
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: '#143d29',
            background: 'rgba(20, 61, 41, 0.08)',
            padding: '0.3rem 0.75rem',
            borderRadius: '999px',
          }}
        >
          {hasMultiple ? 'Vedic Bilona Process' : 'Pure देसी • Real Bilona Ghee'}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          {hasMultiple && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Resume auto-scroll' : 'Pause auto-scroll'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                padding: '0.22rem 0.55rem',
                borderRadius: '999px',
                border: '1px solid rgba(200,138,30,0.35)',
                background: 'rgba(255,253,248,0.85)',
                color: '#143d29',
                fontSize: '0.7rem',
                fontWeight: 700,
              }}
            >
              {paused ? <Play size={11} /> : <Pause size={11} />}
              {activeIdx + 1}/{slides.length}
            </button>
          )}
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 700,
              color: '#b07314',
            }}
          >
            100% Bilona Craft
          </span>
        </div>
      </div>

      {/* Main Carousel Viewport */}
      <div
        style={{
          position: 'relative',
          borderRadius: '20px',
          overflow: 'hidden',
          border: '1px solid var(--border-warm)',
          background: '#f3ead8',
          aspectRatio: '1 / 1',
        }}
      >
        <AnimatePresence mode="wait">
          <motion.img
            key={`${current.url}-${activeIdx}`}
            src={current.url}
            alt={current.caption || 'Pure Desi Bilona churning process'}
            initial={{ opacity: 0, x: hasMultiple ? 28 : 0 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: hasMultiple ? -28 : 0 }}
            transition={{ duration: 0.45, ease: 'easeInOut' }}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />
        </AnimatePresence>

        {/* Caption Overlay */}
        {current.caption && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              padding: '2.2rem 1rem 0.9rem',
              background: 'linear-gradient(180deg, transparent 0%, rgba(14, 44, 29,0.84) 100%)',
              color: '#fbf7ee',
              fontSize: '0.86rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <span>{current.caption}</span>
          </div>
        )}

        {/* Prev / Next Controls */}
        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous Bilona step image"
              style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                width: '34px',
                height: '34px',
                borderRadius: '999px',
                border: '1px solid rgba(251,247,238,0.55)',
                background: 'rgba(14, 44, 29,0.68)',
                color: '#f6dfad',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                backdropFilter: 'blur(4px)',
              }}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next Bilona step image"
              style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                width: '34px',
                height: '34px',
                borderRadius: '999px',
                border: '1px solid rgba(251,247,238,0.55)',
                background: 'rgba(14, 44, 29,0.68)',
                color: '#f6dfad',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                backdropFilter: 'blur(4px)',
              }}
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}
      </div>

      {/* Auto-scroll Progress Dots & Thumbnail Strip */}
      {hasMultiple && (
        <div style={{ marginTop: '0.8rem', display: 'grid', gap: '0.6rem' }}>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.45rem' }}>
            {slides.map((s, idx) => {
              const active = idx === activeIdx;
              return (
                <button
                  key={`${s.url}-dot-${idx}`}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  aria-label={`View Bilona step ${idx + 1}`}
                  style={{
                    width: active ? '28px' : '9px',
                    height: '9px',
                    borderRadius: '999px',
                    border: 'none',
                    padding: 0,
                    background: active ? '#143d29' : 'rgba(20, 61, 41,0.22)',
                    transition: 'all 0.25s ease',
                  }}
                />
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              gap: '0.5rem',
              overflowX: 'auto',
              paddingBottom: '2px',
            }}
          >
            {slides.map((s, idx) => {
              const active = idx === activeIdx;
              return (
                <button
                  key={`${s.url}-thumb-${idx}`}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  style={{
                    flex: '0 0 58px',
                    height: '46px',
                    borderRadius: '10px',
                    overflow: 'hidden',
                    padding: 0,
                    border: active ? '2px solid #143d29' : '1px solid var(--border-warm)',
                    opacity: active ? 1 : 0.6,
                    transition: 'all 0.2s ease',
                  }}
                >
                  <img
                    src={s.url}
                    alt={s.caption || `Step ${idx + 1}`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
