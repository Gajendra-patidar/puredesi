import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useSiteSettings } from '../context/SiteSettingsContext';

export default function BilonaProcessShowcase() {
  const { settings } = useSiteSettings();
  const steps = settings.bilonaSteps?.length ? settings.bilonaSteps : [];
  const [activeIdx, setActiveIdx] = useState(0);
  const current = steps[activeIdx] || steps[0];
  if (!current) return null;

  return (
    <section className="section-pad" style={{ paddingTop: '2.5rem', paddingBottom: '3.5rem' }}>
      <div className="container">
        <div
          style={{
            position: 'relative',
            borderRadius: '28px',
            overflow: 'hidden',
            minHeight: '460px',
            border: '1px solid var(--border-warm)',
            boxShadow: 'var(--shadow-soft)',
            display: 'flex',
            alignItems: 'center',
            background: '#fbf7ee',
          }}
        >
          {/* Real Bilona Background Photo anchored cleanly on the left */}
          <img
            src={settings.media?.bilonaProcessImage || '/images/real-bilona-churn.jpg'}
            alt="Traditional Vedic wooden madhani Bilona churning in earthen matka for pure desi ghee"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: '26% center',
            }}
          />

          {/* Smooth Right-to-Left Ivory Gradient Shade */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(270deg, #fbf7ee 0%, rgba(251,247,238,0.97) 44%, rgba(251,247,238,0.82) 56%, rgba(251,247,238,0.12) 82%, transparent 100%)',
            }}
          />

          {/* Content Grid: Left Open Photo + Right Interactive Bilona Steps */}
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              width: '100%',
              padding: '2.75rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              alignItems: 'end',
              gap: '2.5rem',
            }}
          >
            {/* Left Side: Open view of the Bilona Matka + subtle badge */}
            <div style={{ display: 'flex', alignItems: 'flex-end', minHeight: '140px' }}>
              <div
                style={{
                  background: 'rgba(251, 247, 238, 0.9)',
                  backdropFilter: 'blur(8px)',
                  border: '1px solid rgba(200,138,30,0.35)',
                  borderRadius: '14px',
                  padding: '0.65rem 1rem',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  color: 'var(--forest-800)',
                }}
              >
                5 AM Brahma Muhurta • Wooden <em>Madhani</em> Bilona
              </div>
            </div>

            {/* Right Side: Heading + Interactive 5-Step Selector */}
            <div>
              <span className="eyebrow">Ancient Craft, Modern Purity</span>
              <h2
                className="section-title"
                style={{ fontSize: 'clamp(1.9rem, 3.2vw, 2.65rem)', margin: '0.45rem 0 0.7rem' }}
              >
                How We Churn Pure देसी
              </h2>

              {/* Step Pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '1.25rem' }}>
                {steps.map((s, idx) => {
                  const active = idx === activeIdx;
                  return (
                    <button
                      key={s.step}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      style={{
                        padding: '0.42rem 0.85rem',
                        borderRadius: '999px',
                        border: active
                          ? '1.5px solid var(--forest-800)'
                          : '1px solid var(--border-warm)',
                        background: active ? 'var(--forest-800)' : 'rgba(255,253,248,0.9)',
                        color: active ? '#f6dfad' : 'var(--ink-700)',
                        fontWeight: 700,
                        fontSize: '0.78rem',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      {s.step} • {s.title.split(' ')[0]}
                    </button>
                  );
                })}
              </div>

              {/* Active Step Detail Card */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={current.step}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  style={{
                    padding: '1.35rem 1.45rem',
                    borderRadius: '20px',
                    background: 'rgba(255, 253, 248, 0.95)',
                    border: '1px solid var(--border-warm)',
                    boxShadow: '0 10px 25px -12px rgba(92, 17, 30,0.12)',
                    marginBottom: '1.25rem',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      marginBottom: '0.4rem',
                    }}
                  >
                    <span
                      className="font-serif"
                      style={{ fontSize: '1.55rem', fontWeight: 700, color: 'var(--gold-600)' }}
                    >
                      Step {current.step}
                    </span>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--gold-600)' }}>
                      {current.hindi}
                    </span>
                  </div>
                  <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.4rem', color: 'var(--forest-800)' }}>
                    {current.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-700)', lineHeight: 1.58 }}>
                    {current.desc}
                  </p>
                </motion.div>
              </AnimatePresence>

              <Link
                to="/our-story"
                className="btn-primary"
                style={{ padding: '0.7rem 1.35rem', fontSize: '0.86rem' }}
              >
                Explore Full Bilona Story <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
