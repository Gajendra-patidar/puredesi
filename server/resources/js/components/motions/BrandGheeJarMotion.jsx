import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import { useSiteSettings } from '../../context/SiteSettingsContext';

/**
 * Hero showcase card displaying the Pure Desi branded A2 Gir Cow
 * Bilona Ghee glass jar. Images are dynamically managed from Admin CMS.
 */
export default function BrandGheeJarMotion() {
  const { settings } = useSiteSettings();
  const jarImage = settings.media?.heroJarImage || '/images/a2-gir-ghee.jpg';
  const logoImage = settings.media?.logo || '/logo.png';

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: '480px',
        margin: '0 auto',
      }}
    >
      {/* Ambient golden glow */}
      <motion.div
        animate={{
          scale: [1, 1.06, 1],
          opacity: [0.4, 0.65, 0.4],
        }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          position: 'absolute',
          inset: '8%',
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(229,169,59,0.34) 0%, rgba(200,138,30,0.08) 60%, transparent 78%)',
          filter: 'blur(20px)',
          pointerEvents: 'none',
        }}
      />

      <div
        style={{
          position: 'relative',
          borderRadius: '28px',
          background: 'linear-gradient(165deg, rgba(255,253,248,0.92), rgba(243,234,216,0.8))',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(200,138,30,0.32)',
          boxShadow: '0 24px 55px -16px rgba(92, 17, 30, 0.2)',
          padding: '1.45rem',
          overflow: 'hidden',
        }}
      >
        {/* Top Tag Row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.85rem',
          }}
        >
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: '#5c111e',
              background: 'rgba(92, 17, 30, 0.09)',
              padding: '0.3rem 0.75rem',
              borderRadius: '999px',
            }}
          >
            Pure देसी • Bilona Jar
          </span>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              color: '#5c111e',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
            }}
          >
            <ShieldCheck size={14} color="#c88a1e" />
            A2A2 Lab Verified
          </span>
        </div>

        {/* Branded Ghee Jar Visual */}
        <div
          style={{
            position: 'relative',
            borderRadius: '20px',
            overflow: 'hidden',
            aspectRatio: '1 / 0.92',
            background: '#f3ead8',
          }}
        >
          <motion.img
            src={jarImage}
            alt="Pure Desi A2 Gir Cow Bilona Ghee Jar"
            animate={{ scale: [1, 1.025, 1] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />

          {/* Exact Brand Logo Badge on the Jar */}
          <motion.div
            animate={{ y: [0, -3, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              position: 'absolute',
              left: '50%',
              bottom: '22%',
              transform: 'translateX(-50%)',
              background: 'rgba(251, 247, 238, 0.95)',
              border: '1.5px solid #c88a1e',
              borderRadius: '14px',
              padding: '0.35rem 0.85rem',
              boxShadow: '0 8px 20px rgba(92, 17, 30, 0.22)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              pointerEvents: 'none',
            }}
          >
            <img
              src={logoImage}
              alt="Pure देसी"
              style={{ height: '34px', width: 'auto', objectFit: 'contain' }}
            />
            <span
              style={{
                fontSize: '0.58rem',
                fontWeight: 700,
                letterSpacing: '0.14em',
                color: '#5c111e',
                textTransform: 'uppercase',
                marginTop: '1px',
              }}
            >
              A2 Gir Bilona Ghee
            </span>
          </motion.div>
        </div>

        {/* Caption Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            marginTop: '0.8rem',
            paddingTop: '0.75rem',
            borderTop: '1px dashed rgba(200,138,30,0.35)',
          }}
        >
          <div>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#5c111e' }}>
              Pure A2 Gir Cow Bilona Ghee
            </div>
            <div style={{ fontSize: '0.76rem', color: '#6e6659' }}>
              Danedar Glass Jar • Small-Batch Dawn Harvest
            </div>
          </div>
          <Link
            to="/product/a2-gir-cow-bilona-ghee"
            className="btn-gold"
            style={{ padding: '0.55rem 1.05rem', fontSize: '0.8rem' }}
          >
            Order Jar <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
}
