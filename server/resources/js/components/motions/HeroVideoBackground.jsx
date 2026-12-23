import { motion } from 'framer-motion';
import { useSiteSettings } from '../../context/SiteSettingsContext';

/**
 * Full-bleed cinematic background for the Hero section showing golden ghee
 * being applied to a hot puffed roti. Image is dynamically managed from Admin CMS.
 */
export default function HeroVideoBackground() {
  const { settings } = useSiteSettings();
  const heroBg = settings.media?.heroBackground || '/images/ghee-on-roti-hero.jpg';

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        zIndex: 0,
        pointerEvents: 'none',
      }}
    >
      {/* Photorealistic Ken Burns Motion Layer */}
      <motion.img
        src={heroBg}
        alt="Pure desi ghee pouring from a brass spoon onto a hot puffed roti"
        initial={{ scale: 1.04, x: '0%', y: '0%' }}
        animate={{
          scale: [1.04, 1.12, 1.06, 1.04],
          x: ['0%', '-1.5%', '1%', '0%'],
          y: ['0%', '-1%', '0.5%', '0%'],
        }}
        transition={{
          duration: 22,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: '68% center',
        }}
      />

      {/* Real HTML5 Video Layer (plays automatically when /videos/ghee-roti.mp4 is present) */}
      <video
        autoPlay
        loop
        muted
        playsInline
        poster={heroBg}
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: '68% center',
        }}
      >
        <source src="/videos/ghee-roti.mp4" type="video/mp4" />
        <source src="/videos/ghee-roti.webm" type="video/webm" />
      </video>

      {/* Subtle Animated Golden Shimmer & Rising Steam Particles */}
      <motion.div
        animate={{
          opacity: [0.22, 0.42, 0.22],
          scale: [1, 1.08, 1],
        }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          position: 'absolute',
          right: '14%',
          top: '32%',
          width: '320px',
          height: '320px',
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(242,183,43,0.34) 0%, rgba(229,169,59,0.08) 55%, transparent 75%)',
          filter: 'blur(24px)',
        }}
      />

      {/* Editorial Legibility Gradient Overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(95deg, rgba(251,247,238,0.96) 0%, rgba(251,247,238,0.88) 42%, rgba(251,247,238,0.45) 74%, rgba(20, 61, 41,0.16) 100%)',
        }}
      />
    </div>
  );
}
