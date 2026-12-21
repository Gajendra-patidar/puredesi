import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Clock, Sparkles, ArrowRight } from 'lucide-react';
import { useRecipes } from '../hooks/useRecipes';
import { useSiteSettings } from '../context/SiteSettingsContext';
import SeoHead from '../components/SeoHead';

export default function RecipesPage() {
  const { recipes } = useRecipes();
  const { settings } = useSiteSettings();
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '3rem' }}
    >
      <SeoHead
        title="Ayurvedic Recipes with Pure Desi Ghee & A2 Cow Ghee"
        description="Explore traditional Ayurvedic kitchen rituals and recipes using pure desi ghee, desi cow ghee, and Lakadong haldi A2 cow ghee."
        path="/recipes"
      />
      <div className="container">
        {/* Top Split with Photorealistic Ghee on Roti Visual */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: '2.8rem',
            alignItems: 'center',
            marginBottom: '4.5rem',
          }}
        >
          <div>
            <span className="eyebrow">Ayurvedic Kitchen Rituals</span>
            <h1 className="section-title" style={{ fontSize: 'clamp(2.3rem, 4.4vw, 3.6rem)' }}>
              One Spoon of Gold, Infinite Nourishment
            </h1>
            <p className="section-subtitle" style={{ marginBottom: '1.5rem' }}>
              In Ayurveda, pure cow ghee is <em>Yogavahi</em>—a sacred carrier that unlocks fat-soluble
              nutrients in spices, grains, and herbs.
            </p>
            <Link to="/shop" className="btn-primary">
              Shop Ghee for Your Kitchen <ArrowRight size={17} />
            </Link>
          </div>
          <div
            style={{
              borderRadius: '26px',
              overflow: 'hidden',
              border: '1px solid var(--border-warm)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            <img
              src={settings.media?.recipesHeroImage || '/images/ghee-on-roti-hero.jpg'}
              alt="Golden Pure Desi cow ghee poured onto hot phulka roti"
              style={{ width: '100%', display: 'block', objectFit: 'cover' }}
            />
          </div>
        </div>

        {/* Recipe Cards */}
        <h2 className="section-title" style={{ marginBottom: '1.8rem' }}>
          Everyday Pure देसी Rituals
        </h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '1.75rem',
          }}
        >
          {recipes.map((recipe, idx) => (
            <motion.article
              key={recipe._id || recipe.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.08 }}
              style={{
                borderRadius: '22px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                overflow: 'hidden',
                boxShadow: 'var(--shadow-soft)',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <img
                src={recipe.image}
                alt={recipe.title}
                style={{ width: '100%', height: '210px', objectFit: 'cover' }}
              />
              <div style={{ padding: '1.3rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: 'var(--gold-600)',
                    marginBottom: '0.5rem',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Clock size={13} /> {recipe.time}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Sparkles size={13} /> {recipe.dosha}
                  </span>
                </div>
                <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.4rem', color: 'var(--forest-800)' }}>
                  {recipe.title}
                </h3>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-700)', marginBottom: '1rem' }}>
                  {recipe.benefit}
                </p>
                <ol style={{ margin: 0, paddingLeft: '1.15rem', fontSize: '0.85rem', color: 'var(--ink-700)', display: 'grid', gap: '0.4rem' }}>
                  {recipe.steps.map((st, i) => (
                    <li key={i}>{st}</li>
                  ))}
                </ol>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
