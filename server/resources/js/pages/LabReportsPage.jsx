import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, FileCheck2, Search } from 'lucide-react';
import { useProducts } from '../hooks/useProducts';
import { useSiteSettings } from '../context/SiteSettingsContext';
import SeoHead from '../components/SeoHead';

export default function LabReportsPage() {
  const [batchQuery, setBatchQuery] = useState('');
  const { products } = useProducts();
  const { settings } = useSiteSettings();
  const labMetrics = settings.labMetrics || [];

  const matchedBatches = products.filter(
    (p) =>
      !batchQuery.trim() ||
      (p.batchNo || '').toLowerCase().includes(batchQuery.toLowerCase()) ||
      p.name.toLowerCase().includes(batchQuery.toLowerCase())
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '3rem' }}
    >
      <SeoHead
        title="NABL Lab Reports — Pure Desi Ghee & A2 Cow Ghee Purity"
        description="Verify batch-wise NABL lab reports for Pure Desi ghee, desi cow ghee, and A2 Gir cow bilona ghee: RM value, A2A2 PCR DNA verification, and zero adulteration."
        path="/lab-reports"
      />
      <div className="container">
        <div style={{ maxWidth: '720px', marginBottom: '2.5rem' }}>
          <span className="eyebrow">Radical Transparency</span>
          <h1 className="section-title" style={{ fontSize: 'clamp(2.3rem, 4.5vw, 3.6rem)' }}>
            NABL Lab-Tested Purity Reports
          </h1>
          <p className="section-subtitle">
            Every Pure देसी batch is independently tested for Reichert-Meissl value, A2A2 genetics,
            and zero adulteration before a single glass jar is sealed.
          </p>
        </div>

        {/* Standard Lab Metrics */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1rem',
            marginBottom: '3rem',
          }}
        >
          {labMetrics.map((m) => (
            <div
              key={m.test}
              style={{
                padding: '1.25rem',
                borderRadius: '18px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <ShieldCheck size={20} color="#5c111e" style={{ marginBottom: '0.5rem' }} />
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)', fontWeight: 600 }}>{m.test}</div>
              <div style={{ fontSize: '1.08rem', fontWeight: 700, color: 'var(--forest-800)', margin: '0.25rem 0' }}>
                {m.result}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--gold-600)', fontWeight: 600 }}>
                Method: {m.standard}
              </div>
            </div>
          ))}
        </div>

        {/* Batch Lookup */}
        <div
          style={{
            padding: '1.5rem',
            borderRadius: '24px',
            background: 'var(--bg-parchment)',
            border: '1px solid var(--border-warm)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '1rem',
              marginBottom: '1.25rem',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.7rem', color: 'var(--forest-800)' }}>
              Active Batch Certificates
            </h2>
            <div style={{ position: 'relative', minWidth: '250px' }}>
              <Search
                size={16}
                color="#6e6659"
                style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                value={batchQuery}
                onChange={(e) => setBatchQuery(e.target.value)}
                placeholder="Search Batch # (e.g. PD-GIR)"
                style={{
                  width: '100%',
                  padding: '0.6rem 0.9rem 0.6rem 2.2rem',
                  borderRadius: '999px',
                  border: '1px solid var(--border-warm)',
                  background: 'var(--bg-card)',
                  fontSize: '0.86rem',
                }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gap: '0.85rem' }}>
            {matchedBatches.map((b) => (
              <div
                key={b.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  padding: '1rem 1.25rem',
                  borderRadius: '16px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                  <FileCheck2 size={22} color="#7a192a" />
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--forest-800)' }}>{b.name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>
                      Batch Code: <strong>{b.batchNo}</strong> • Status: Passed All 18 Purity Parameters
                    </div>
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: '#5c111e',
                    background: '#f6e8ea',
                    padding: '0.35rem 0.8rem',
                    borderRadius: '999px',
                  }}
                >
                  A2A2 & RM Verified ✓
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
