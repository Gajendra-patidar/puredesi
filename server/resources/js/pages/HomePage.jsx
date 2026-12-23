import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldCheck, Droplets, Flame, Award, Leaf, Star } from 'lucide-react';
import BrandGheeJarMotion from '../components/motions/BrandGheeJarMotion';
import HeroVideoBackground from '../components/motions/HeroVideoBackground';
import ProductGifShowcase from '../components/ProductGifShowcase';
import BilonaProcessShowcase from '../components/BilonaProcessShowcase';
import LoyaltyRewardSection from '../components/LoyaltyRewardSection';
import ProductCard from '../components/ProductCard';
import SeoHead from '../components/SeoHead';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { useProducts } from '../hooks/useProducts';
import { api } from '../api/client';

export default function HomePage() {
  const [activeCat, setActiveCat] = useState('All');
  const [reviews, setReviews] = useState([]);
  const [reviewStats, setReviewStats] = useState({ totalCount: 0, averageRating: 4.9 });
  const { products } = useProducts();
  const { settings, categories } = useSiteSettings();

  useEffect(() => {
    api
      .getReviews({ limit: 6 })
      .then((data) => {
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setReviewStats({
          totalCount: data.totalCount ?? 0,
          averageRating: data.averageRating ?? 4.9,
        });
      })
      .catch(() => {});
  }, []);
  const hero = settings.hero;
  const marqueeItems =
    settings.marqueeItems?.length > 0 ? settings.marqueeItems : ['100% Free-Grazing Indigenous Gir Cows'];
  const heritageBanner = settings.heritageBanner;

  const filteredProducts =
    activeCat === 'All' ? products : products.filter((p) => p.category === activeCat);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
    >
      <SeoHead
        title="Pure Desi Ghee | Desi Cow Ghee & Vedic Bilona A2 Cow Ghee"
        description="Buy 100% pure desi ghee, desi cow ghee, and A2 cow ghee online. Hand-churned Vedic Bilona A2 Gir Cow Ghee & Lakadong Haldi Ghee from free-grazing Indian Gir cows. Lab-tested & glass-jar packed."
        path="/"
      />
      {/* HERO SECTION */}
      <section
        style={{
          position: 'relative',
          padding: '4rem 0 4.8rem',
          background: '#fbf7ee',
          overflow: 'hidden',
        }}
      >
        <HeroVideoBackground />
        <div
          className="container"
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
            alignItems: 'center',
            gap: '3rem',
          }}
        >
          {/* Left Editorial Copy */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="eyebrow">{hero.eyebrow}</span>
            <h1
              style={{
                fontSize: 'clamp(2.7rem, 5.2vw, 4.35rem)',
                lineHeight: 1.03,
                color: 'var(--forest-800)',
                margin: '0.85rem 0 1.15rem',
                fontWeight: 700,
              }}
            >
              {hero.titleLine1}
              <br />
              <span style={{ color: 'var(--gold-600)', fontStyle: 'italic' }}>
                {hero.titleHighlight}
              </span>
            </h1>
            <p
              style={{
                fontSize: '1.08rem',
                color: 'var(--ink-700)',
                maxWidth: '520px',
                marginBottom: '1.85rem',
                lineHeight: 1.65,
              }}
            >
              {hero.description}
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.9rem', marginBottom: '2rem' }}>
              <Link to="/shop" className="btn-primary">
                {hero.primaryCtaText}
                <ArrowRight size={17} />
              </Link>
              <Link to="/our-story" className="btn-outline">
                {hero.secondaryCtaText}
              </Link>
            </div>

            {/* Trust Stats */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '1rem',
                paddingTop: '1.25rem',
                borderTop: '1px solid var(--border-warm)',
                maxWidth: '480px',
              }}
            >
              {(hero.stats || []).map((stat) => (
                <div key={stat.label}>
                  <div
                    className="font-serif"
                    style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--forest-800)' }}
                  >
                    {stat.val}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)', lineHeight: 1.3 }}>
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right Signature Motion: Branded Ghee Jar */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.15 }}
          >
            <BrandGheeJarMotion />
          </motion.div>
        </div>
      </section>

      {/* MARQUEE STRIP */}
      <div
        style={{
          background: 'var(--forest-800)',
          color: '#f6dfad',
          padding: '0.85rem 0',
          overflow: 'hidden',
          borderTop: '1px solid rgba(229,169,59,0.25)',
          borderBottom: '1px solid rgba(229,169,59,0.25)',
        }}
      >
        <div className="marquee-track">
          {[...marqueeItems, ...marqueeItems].map((text, idx) => (
            <span
              key={idx}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.75rem',
                paddingRight: '2.5rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
              }}
            >
              <Droplets size={14} color="#e5a93b" />
              {text}
            </span>
          ))}
        </div>
      </div>

      {/* FEATURED GHEE COLLECTION */}
      <section className="section-pad">
        <div className="container">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: '1.5rem',
              marginBottom: '2rem',
            }}
          >
            <div>
              <span className="eyebrow">Small-Batch Farm Harvest</span>
              <h2 className="section-title">Pure देसी Ghee Collection</h2>
              <p className="section-subtitle">
                Every jar of pure desi ghee and A2 cow ghee is slow-simmered in small batches,
                lab-verified for A2 purity, and sealed in glass to preserve its nutty danedar aroma.
              </p>
            </div>
            <Link to="/shop" className="btn-outline">
              View All Products <ArrowRight size={16} />
            </Link>
          </div>

          {/* Category Filter Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', marginBottom: '2.2rem' }}>
            {categories.map((cat) => {
              const active = cat === activeCat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCat(cat)}
                  style={{
                    padding: '0.55rem 1.1rem',
                    borderRadius: '999px',
                    border: active ? '1.5px solid var(--forest-800)' : '1px solid var(--border-warm)',
                    background: active ? 'var(--forest-800)' : 'var(--bg-card)',
                    color: active ? '#fffdf8' : 'var(--ink-700)',
                    fontWeight: active ? 700 : 500,
                    fontSize: '0.86rem',
                    transition: 'all 0.2s ease',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Product Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
              gap: '1.6rem',
            }}
          >
            {filteredProducts.map((product, i) => (
              <ProductCard key={product.id} product={product} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* SIGNATURE MOTION SECTION: JAR TO SPOON */}
      <section
        className="section-pad"
        style={{
          background: 'linear-gradient(180deg, #f3ead8 0%, #fbf7ee 100%)',
          borderTop: '1px solid var(--border-warm)',
          borderBottom: '1px solid var(--border-warm)',
        }}
      >
        <div
          className="container"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 310px), 1fr))',
            alignItems: 'center',
            gap: '3.2rem',
          }}
        >
          <motion.div
            initial={{ opacity: 0, x: -25 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.55 }}
          >
            <ProductGifShowcase />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 25 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.55 }}
          >
            <span className="eyebrow">Texture You Can Feel</span>
            <h2 className="section-title">From Glass Jar to Brass Spoon</h2>
            <p className="section-subtitle" style={{ marginBottom: '1.75rem' }}>
              True Bilona ghee isn’t flat or waxy. When your spoon dips into a jar of Pure देसी,
              you’ll see golden <em>danedar</em> (granular) crystals that melt instantly on your
              palate and release a warm, toasted-nut aroma.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              {[
                {
                  icon: <Flame size={19} color="#c88a1e" />,
                  title: '252°C High Smoke Point',
                  desc: 'Safe for Indian tadka, roasting & deep frying without oxidizing.',
                },
                {
                  icon: <ShieldCheck size={19} color="#143d29" />,
                  title: 'Butyric Acid & CLA',
                  desc: 'Cultured curd churning naturally boosts gut-healing short-chain fats.',
                },
                {
                  icon: <Award size={19} color="#9c4a2b" />,
                  title: 'Zero Cream Shortcut',
                  desc: 'Never made from industrial milk cream—only whole cultured butter.',
                },
                {
                  icon: <Leaf size={19} color="#1e5439" />,
                  title: 'Glass Jar Packed',
                  desc: 'Preserves aroma & purity with zero microplastic leaching.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  style={{
                    padding: '1rem',
                    borderRadius: '16px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  <div style={{ marginBottom: '0.45rem' }}>{item.icon}</div>
                  <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--forest-800)', marginBottom: '0.25rem' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--ink-700)', lineHeight: 1.45 }}>
                    {item.desc}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* VEDIC BILONA 5-STEP PROCESS */}
      <BilonaProcessShowcase />

      {/* CUSTOMER REVIEWS SECTION */}
      <section className="section-pad">
        <div className="container">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: '1.5rem',
              marginBottom: '2rem',
            }}
          >
            <div>
              <span className="eyebrow">Loved by Indian Kitchens</span>
              <h2 className="section-title">Verified Customer Reviews</h2>
              <p className="section-subtitle">
                Rated {reviewStats.averageRating} / 5.0
                {reviewStats.totalCount > 0 ? ` across ${reviewStats.totalCount} verified reviews` : ''} for
                authentic Bilona aroma, danedar texture, and glass-safe delivery.
              </p>
            </div>
            <Link to="/reviews" className="btn-outline">
              {reviews.length > 0 ? 'View All & Write Review' : 'Write a Review'} <ArrowRight size={16} />
            </Link>
          </div>

          {reviews.length > 0 ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
                gap: '1.4rem',
              }}
            >
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  style={{
                    padding: '1.45rem',
                    borderRadius: '22px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-warm)',
                    boxShadow: 'var(--shadow-soft)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.7rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'inline-flex', gap: '0.2rem' }}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          size={15}
                          fill={s <= rev.rating ? '#e5a93b' : 'transparent'}
                          color={s <= rev.rating ? '#e5a93b' : '#c8bca6'}
                        />
                      ))}
                    </div>
                    {rev.isVerifiedPurchase && (
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '0.2rem 0.55rem',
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
                    <div style={{ fontWeight: 700, color: 'var(--forest-800)', fontSize: '1rem' }}>
                      {rev.title}
                    </div>
                  )}

                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-700)', lineHeight: 1.55, flex: 1 }}>
                    “{rev.comment}”
                  </p>

                  <div
                    style={{
                      paddingTop: '0.7rem',
                      borderTop: '1px solid var(--border-warm)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.82rem',
                      color: 'var(--ink-500)',
                    }}
                  >
                    <span style={{ fontWeight: 700, color: 'var(--forest-800)' }}>
                      {rev.customerName}
                      {rev.city ? ` • ${rev.city}` : ''}
                    </span>
                    {rev.productName && (
                      <span style={{ color: 'var(--gold-600)', fontWeight: 600 }}>{rev.productName}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                padding: '2rem',
                borderRadius: '22px',
                background: 'var(--bg-parchment)',
                border: '1px solid var(--border-warm)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--forest-800)' }}>
                  Ordered Pure देसी recently?
                </div>
                <div style={{ fontSize: '0.9rem', color: 'var(--ink-700)', marginTop: '0.25rem' }}>
                  Share your experience with our A2 Gir Cow Bilona Ghee and help fellow families.
                </div>
              </div>
              <Link to="/reviews" className="btn-primary">
                <Star size={16} /> Share Your Review
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* LOYALTY REWARD SECTION */}
      <LoyaltyRewardSection />

      {/* HERITAGE FARM BANNER */}
      <section style={{ paddingBottom: '2rem' }}>
        <div className="container">
          <div
            style={{
              position: 'relative',
              borderRadius: '28px',
              overflow: 'hidden',
              minHeight: '360px',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <img
              src={heritageBanner.image || '/images/farm-heritage.jpg'}
              alt="Pure Desi Gir Cow Farm"
              loading="lazy"
              decoding="async"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(90deg, rgba(14, 44, 29,0.9) 0%, rgba(14, 44, 29,0.65) 55%, rgba(14, 44, 29,0.2) 100%)',
              }}
            />
            <div style={{ position: 'relative', zIndex: 2, padding: '3rem', maxWidth: '580px', color: '#fbf7ee' }}>
              <span
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  color: '#f6dfad',
                }}
              >
                {heritageBanner.eyebrow}
              </span>
              <h2 style={{ fontSize: 'clamp(2rem, 3.6vw, 2.9rem)', margin: '0.5rem 0 1rem', lineHeight: 1.1 }}>
                {heritageBanner.title}
              </h2>
              <p style={{ fontSize: '0.98rem', color: '#e5dcc8', marginBottom: '1.6rem' }}>
                {heritageBanner.description}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
                <Link to="/lab-reports" className="btn-gold">
                  View Batch Lab Reports
                </Link>
                <Link
                  to="/our-story"
                  className="btn-outline"
                  style={{ borderColor: '#f6dfad', color: '#f6dfad' }}
                >
                  Read Our Farm Story
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </motion.div>
  );
}
