import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Check, X, ArrowRight } from 'lucide-react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import SeoHead from '../components/SeoHead';

const COMPARISON = [
  { feature: 'Raw Material', pureDesi: 'Whole Cultured A2 Curd (Dahi)', commercial: 'Skimmed Milk Cream / Malai' },
  { feature: 'Churning Method', pureDesi: 'Bi-directional Wooden Bilona', commercial: 'High-speed Industrial Centrifuges' },
  { feature: 'Simmering Fuel', pureDesi: 'Slow Earthen Chulha Flame', commercial: 'High-heat Steam Boilers' },
  { feature: 'Milk-to-Ghee Ratio', pureDesi: '30 Litres A2 Milk = 1 Litre Ghee', commercial: '16–18 Litres = 1 Litre' },
  { feature: 'Packaging', pureDesi: 'UV-Safe Reusable Glass Jars', commercial: 'Plastic Tubs / Tin Cans' },
];

export default function StoryPage() {
  const { settings } = useSiteSettings();
  const bilonaSteps = settings.bilonaSteps || [];
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '3rem' }}
    >
      <SeoHead
        title="Our Bilona Story — Pure Desi Cow Ghee & A2 Gir Cow Ghee"
        description="Discover how Pure Desi crafts pure desi ghee and A2 cow ghee using the traditional Vedic Bilona hand-churning process from whole cultured curd in earthen pots."
        path="/our-story"
      />
      <div className="container">
        <div style={{ maxWidth: '760px', marginBottom: '2.8rem' }}>
          <span className="eyebrow">Our Bilona Heritage</span>
          <h1 className="section-title" style={{ fontSize: 'clamp(2.3rem, 4.5vw, 3.7rem)' }}>
            Why We Churn Curd, Never Cream
          </h1>
          <p className="section-subtitle" style={{ maxWidth: '680px' }}>
            At <strong>Pure देसी</strong>, we revived the ancient Ayurvedic <em>Bilona</em> method
            to honor both our indigenous Gir cows and your family’s gut health.
          </p>
        </div>

        {/* Farm Banner */}
        <div
          style={{
            borderRadius: '28px',
            overflow: 'hidden',
            marginBottom: '3.5rem',
            border: '1px solid var(--border-warm)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <img
            src={settings.media?.storyFarmImage || settings.heritageBanner?.image || '/images/farm-heritage.jpg'}
            alt="Pure Desi Indigenous Gir Cows producing A2 cow ghee milk"
            style={{ width: '100%', maxHeight: '440px', objectFit: 'cover' }}
          />
        </div>

        {/* Bilona Churner + Steps */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '2.8rem',
            alignItems: 'center',
            marginBottom: '4.5rem',
          }}
        >
          <div
            style={{
              padding: '2rem',
              borderRadius: '26px',
              background: 'var(--bg-parchment)',
              border: '1px solid var(--border-warm)',
              textAlign: 'center',
            }}
          >
            <img
              src={settings.media?.storyBilonaImage || settings.media?.bilonaProcessImage || '/images/real-bilona-churn.jpg'}
              alt="Traditional wooden madhani churning in earthen matka for pure desi ghee"
              style={{
                width: '100%',
                borderRadius: '18px',
                objectFit: 'cover',
                marginBottom: '0.5rem',
              }}
            />
            <h3 style={{ margin: '1rem 0 0.4rem', fontSize: '1.5rem', color: 'var(--forest-800)' }}>
              Brahma Muhurta Churning (5 AM)
            </h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--ink-700)', margin: 0 }}>
              Churned gently before sunrise when ambient temperatures keep butterfat intact.
            </p>
          </div>

          <div style={{ display: 'grid', gap: '0.9rem' }}>
            {bilonaSteps.map((s) => (
              <div
                key={s.step}
                style={{
                  padding: '1rem 1.2rem',
                  borderRadius: '18px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span style={{ fontWeight: 700, color: 'var(--gold-600)' }}>{s.step}.</span>
                  <strong style={{ color: 'var(--forest-800)', fontSize: '1.05rem' }}>{s.title}</strong>
                </div>
                <p style={{ margin: '0.35rem 0 0', fontSize: '0.88rem', color: 'var(--ink-700)' }}>
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Comparison Table */}
        <div style={{ marginBottom: '3rem' }}>
          <h2 className="section-title" style={{ textAlign: 'center', marginBottom: '1.8rem' }}>
            Pure देसी Bilona vs. Commercial Ghee
          </h2>
          <div
            style={{
              overflowX: 'auto',
              borderRadius: '22px',
              border: '1px solid var(--border-warm)',
              background: 'var(--bg-card)',
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '600px' }}>
              <thead>
                <tr style={{ background: 'var(--forest-800)', color: '#f6dfad', textAlign: 'left' }}>
                  <th style={{ padding: '1rem 1.2rem' }}>Parameter</th>
                  <th style={{ padding: '1rem 1.2rem' }}>Pure देसी Bilona Ghee</th>
                  <th style={{ padding: '1rem 1.2rem' }}>Industrial Cream Ghee</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row, i) => (
                  <tr
                    key={row.feature}
                    style={{
                      background: i % 2 === 0 ? 'var(--bg-card)' : 'var(--bg-ivory)',
                      borderTop: '1px solid var(--border-warm)',
                    }}
                  >
                    <td style={{ padding: '0.95rem 1.2rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                      {row.feature}
                    </td>
                    <td style={{ padding: '0.95rem 1.2rem', color: '#5c111e', fontWeight: 600 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                        <Check size={16} color="#7a192a" /> {row.pureDesi}
                      </span>
                    </td>
                    <td style={{ padding: '0.95rem 1.2rem', color: 'var(--ink-500)' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                        <X size={16} color="#9c4a2b" /> {row.commercial}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <Link to="/shop" className="btn-primary">
            Taste the Difference <ArrowRight size={17} />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
