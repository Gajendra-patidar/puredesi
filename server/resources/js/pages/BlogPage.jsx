import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, Clock, Calendar, User, ArrowRight, BookOpen } from 'lucide-react';
import { api } from '../api/client';
import SeoHead from '../components/SeoHead';

function formatBlogDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function BlogPage() {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let mounted = true;
    api
      .getBlogs()
      .then((data) => {
        if (mounted && Array.isArray(data)) {
          setBlogs(data);
        }
      })
      .catch(() => {
        if (mounted) setBlogs([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set(blogs.map((b) => b.category).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [blogs]);

  const filteredBlogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return blogs.filter((b) => {
      if (activeCategory !== 'All' && b.category !== activeCategory) return false;
      if (!q) return true;
      return (
        b.title?.toLowerCase().includes(q) ||
        b.excerpt?.toLowerCase().includes(q) ||
        b.category?.toLowerCase().includes(q) ||
        (Array.isArray(b.tags) && b.tags.some((t) => String(t).toLowerCase().includes(q)))
      );
    });
  }, [blogs, activeCategory, searchQuery]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '3rem', paddingBottom: '4.5rem' }}
    >
      <SeoHead
        title="Pure देसी Blog — Pure Desi Ghee, Desi Cow Ghee & A2 Bilona Wisdom"
        description="Read Pure देसी articles on pure desi ghee, desi cow ghee, A2 cow ghee, Vedic Bilona churning, Ayurveda, and Lakadong Haldi benefits."
        path="/blog"
      />

      <div className="container">
        {/* Hero Header */}
        <div style={{ textAlign: 'center', maxWidth: '760px', margin: '0 auto 2.8rem' }}>
          <span className="eyebrow">Pure देसी Journal</span>
          <h1 className="section-title" style={{ fontSize: 'clamp(2.2rem, 4.2vw, 3.4rem)', marginBottom: '0.8rem' }}>
            Ayurveda, Bilona &amp; Mindful Living
          </h1>
          <p className="section-subtitle" style={{ margin: '0 auto' }}>
            Stories, wellness guides, and traditional wisdom around A2 Gir Cow Ghee, slow-churned nutrition,
            and everyday Indian kitchen rituals.
          </p>
        </div>

        {/* Search & Category Filters */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '1rem',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '2.2rem',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {categories.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  style={{
                    padding: '0.5rem 1rem',
                    borderRadius: '999px',
                    border: active ? '1px solid var(--forest-800)' : '1px solid var(--border-warm)',
                    background: active ? 'var(--forest-800)' : 'var(--bg-card)',
                    color: active ? '#fff' : 'var(--ink-800)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div style={{ position: 'relative', minWidth: '240px', flex: '0 1 300px' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--ink-600)',
              }}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search articles, topics, tags..."
              style={{
                width: '100%',
                padding: '0.62rem 0.9rem 0.62rem 2.3rem',
                borderRadius: '999px',
                border: '1px solid var(--border-warm)',
                background: 'var(--bg-card)',
                fontSize: '0.86rem',
                color: 'var(--ink-900)',
              }}
            />
          </div>
        </div>

        {/* Articles Grid */}
        {loading ? (
          <div
            style={{
              textAlign: 'center',
              padding: '3.5rem 1rem',
              color: 'var(--ink-600)',
              fontWeight: 500,
            }}
          >
            Loading articles...
          </div>
        ) : filteredBlogs.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '3.5rem 1.5rem',
              borderRadius: '22px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <BookOpen size={36} color="var(--gold-600)" style={{ marginBottom: '0.75rem' }} />
            <h2 style={{ margin: '0 0 0.4rem', fontSize: '1.35rem' }}>
              {blogs.length === 0 ? 'Journal Articles Coming Soon' : 'No matching articles found'}
            </h2>
            <p style={{ margin: '0 0 1.25rem', color: 'var(--ink-600)', fontSize: '0.92rem' }}>
              {blogs.length === 0
                ? 'Our team is crafting fresh stories on Vedic Bilona Ghee & Ayurvedic nutrition.'
                : 'Try clearing your search or selecting another category.'}
            </p>
            <Link to="/shop" className="btn-primary">
              Explore Our Ghee Collection <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
              gap: '1.75rem',
            }}
          >
            {filteredBlogs.map((post, idx) => (
              <motion.article
                key={post._id || post.slug}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: Math.min(idx * 0.06, 0.25) }}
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
                <Link to={`/blog/${post.slug}`} style={{ display: 'block', overflow: 'hidden' }}>
                  <img
                    src={post.image || '/images/a2-gir-ghee.jpg'}
                    alt={post.title}
                    loading="lazy"
                    style={{
                      width: '100%',
                      height: '215px',
                      objectFit: 'cover',
                      display: 'block',
                      transition: 'transform 0.35s ease',
                    }}
                  />
                </Link>

                <div style={{ padding: '1.35rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.5rem',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: 'var(--gold-600)',
                      marginBottom: '0.55rem',
                    }}
                  >
                    <span
                      style={{
                        background: 'rgba(184, 122, 20, 0.12)',
                        padding: '0.2rem 0.6rem',
                        borderRadius: '999px',
                      }}
                    >
                      {post.category || 'Ayurveda & Wellness'}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: 'var(--ink-600)' }}>
                      <Clock size={12} /> {post.readTime || '4 min read'}
                    </span>
                  </div>

                  <Link to={`/blog/${post.slug}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <h2 style={{ margin: '0 0 0.55rem', fontSize: '1.28rem', lineHeight: 1.32 }}>
                      {post.title}
                    </h2>
                  </Link>

                  <p
                    style={{
                      margin: '0 0 1rem',
                      fontSize: '0.88rem',
                      color: 'var(--ink-700)',
                      lineHeight: 1.6,
                      flex: 1,
                    }}
                  >
                    {post.excerpt}
                  </p>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingTop: '0.85rem',
                      borderTop: '1px solid var(--border-warm)',
                      fontSize: '0.78rem',
                      color: 'var(--ink-600)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                      <User size={13} /> {post.author || 'Pure Desi Editorial'}
                      {post.publishedAt && (
                        <>
                          {' · '}
                          <Calendar size={12} /> {formatBlogDate(post.publishedAt)}
                        </>
                      )}
                    </span>
                    <Link
                      to={`/blog/${post.slug}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        fontWeight: 700,
                        color: 'var(--forest-800)',
                        textDecoration: 'none',
                      }}
                    >
                      Read <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
