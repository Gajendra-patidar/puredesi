import { useState, useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Calendar, Clock, User, Tag, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import SeoHead from '../components/SeoHead';

function formatBlogDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function BlogDetailPage() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let mounted = true;

    Promise.all([api.getBlogBySlug(slug), api.getBlogs().catch(() => [])])
      .then(([detail, allBlogs]) => {
        if (!mounted) return;
        setPost(detail);
        setNotFound(false);
        if (Array.isArray(allBlogs)) {
          setRelated(allBlogs.filter((b) => b.slug !== slug).slice(0, 3));
        }
      })
      .catch(() => {
        if (mounted) {
          setPost(null);
          setNotFound(true);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [slug]);

  const paragraphs = useMemo(() => {
    if (!post?.content) return [];
    return String(post.content)
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [post]);

  const articleSchema = useMemo(() => {
    if (!post) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.excerpt,
      image: post.image?.startsWith('http')
        ? post.image
        : `https://pure-desi.com${post.image || '/images/a2-gir-ghee.jpg'}`,
      author: {
        '@type': 'Person',
        name: post.author || 'Pure Desi Editorial',
      },
      publisher: {
        '@type': 'Organization',
        name: 'Pure देसी (Pure Desi)',
        logo: {
          '@type': 'ImageObject',
          url: 'https://pure-desi.com/google-logo.png',
          width: 512,
          height: 512,
        },
      },
      datePublished: post.publishedAt || post.createdAt,
      dateModified: post.updatedAt || post.publishedAt,
      mainEntityOfPage: `https://pure-desi.com/blog/${post.slug}`,
    };
  }, [post]);

  if (loading) {
    return (
      <div className="section-pad" style={{ textAlign: 'center', minHeight: '55vh', paddingTop: '5rem' }}>
        Loading article...
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="section-pad" style={{ textAlign: 'center', minHeight: '55vh', paddingTop: '4rem' }}>
        <div className="container" style={{ maxWidth: '580px' }}>
          <h1 className="section-title" style={{ marginBottom: '0.6rem' }}>Article Not Found</h1>
          <p style={{ color: 'var(--ink-700)', marginBottom: '1.5rem' }}>
            This blog post may have been moved or unpublished.
          </p>
          <Link to="/blog" className="btn-primary">
            <ArrowLeft size={16} /> Back to All Articles
          </Link>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '2.5rem', paddingBottom: '4.5rem' }}
    >
      <SeoHead
        title={post.title}
        description={post.excerpt}
        path={`/blog/${post.slug}`}
        image={post.image}
        schema={articleSchema}
      />

      <div className="container" style={{ maxWidth: '860px' }}>
        <Link
          to="/blog"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            color: 'var(--forest-800)',
            fontWeight: 600,
            fontSize: '0.88rem',
            textDecoration: 'none',
            marginBottom: '1.4rem',
          }}
        >
          <ArrowLeft size={16} /> Back to Pure देसी Blog
        </Link>

        <article>
          <div style={{ marginBottom: '1rem' }}>
            <span
              style={{
                display: 'inline-block',
                background: 'rgba(184, 122, 20, 0.14)',
                color: 'var(--gold-700, #8a5a00)',
                padding: '0.28rem 0.78rem',
                borderRadius: '999px',
                fontSize: '0.78rem',
                fontWeight: 700,
                marginBottom: '0.75rem',
              }}
            >
              {post.category || 'Ayurveda & Wellness'}
            </span>

            <h1
              className="section-title"
              style={{ fontSize: 'clamp(1.85rem, 3.8vw, 2.85rem)', lineHeight: 1.2, marginBottom: '0.9rem' }}
            >
              {post.title}
            </h1>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '1.1rem',
                fontSize: '0.84rem',
                color: 'var(--ink-600)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <User size={15} /> {post.author || 'Pure Desi Editorial'}
              </span>
              {post.publishedAt && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Calendar size={15} /> {formatBlogDate(post.publishedAt)}
                </span>
              )}
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Clock size={15} /> {post.readTime || '4 min read'}
              </span>
            </div>
          </div>

          <div
            style={{
              borderRadius: '22px',
              overflow: 'hidden',
              border: '1px solid var(--border-warm)',
              boxShadow: 'var(--shadow-soft)',
              marginBottom: '2rem',
            }}
          >
            <img
              src={post.image || '/images/a2-gir-ghee.jpg'}
              alt={post.title}
              style={{ width: '100%', maxHeight: '460px', objectFit: 'cover', display: 'block' }}
            />
          </div>

          {post.excerpt && (
            <p
              style={{
                fontSize: '1.08rem',
                lineHeight: 1.7,
                fontWeight: 500,
                color: 'var(--forest-900)',
                background: 'var(--bg-card)',
                borderLeft: '4px solid var(--gold-500)',
                padding: '1rem 1.25rem',
                borderRadius: '0 14px 14px 0',
                marginBottom: '1.8rem',
              }}
            >
              {post.excerpt}
            </p>
          )}

          <div style={{ display: 'grid', gap: '1.15rem', fontSize: '1.02rem', lineHeight: 1.82, color: 'var(--ink-800)' }}>
            {paragraphs.map((para, idx) => {
              if (para.startsWith('## ')) {
                return (
                  <h2 key={idx} style={{ fontSize: '1.45rem', margin: '0.8rem 0 0.2rem', color: 'var(--forest-900)' }}>
                    {para.replace(/^##\s+/, '')}
                  </h2>
                );
              }
              if (para.startsWith('### ')) {
                return (
                  <h3 key={idx} style={{ fontSize: '1.2rem', margin: '0.6rem 0 0.1rem', color: 'var(--forest-800)' }}>
                    {para.replace(/^###\s+/, '')}
                  </h3>
                );
              }
              return (
                <p key={idx} style={{ margin: 0, whiteSpace: 'pre-line' }}>
                  {para}
                </p>
              );
            })}
          </div>

          {Array.isArray(post.tags) && post.tags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '2rem', alignItems: 'center' }}>
              <Tag size={15} color="var(--ink-600)" />
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  style={{
                    fontSize: '0.78rem',
                    padding: '0.25rem 0.7rem',
                    borderRadius: '999px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-warm)',
                    color: 'var(--ink-700)',
                  }}
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </article>

        {/* Shop CTA Banner */}
        <div
          style={{
            marginTop: '3rem',
            padding: '1.8rem',
            borderRadius: '22px',
            background: 'var(--forest-800)',
            color: '#fbf7ee',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
          }}
        >
          <div>
            <h3 style={{ margin: '0 0 0.35rem', color: '#f6dfad', fontSize: '1.35rem' }}>
              Experience Authentic Vedic Bilona A2 Ghee
            </h3>
            <p style={{ margin: 0, color: '#d7cdb8', fontSize: '0.9rem' }}>
              Small-batch hand-churned A2 Gir Cow Ghee delivered fresh in glass jars.
            </p>
          </div>
          <Link to="/shop" className="btn-gold">
            Shop A2 Ghee <ArrowRight size={16} />
          </Link>
        </div>

        {/* Related Articles */}
        {related.length > 0 && (
          <div style={{ marginTop: '3.2rem' }}>
            <h2 className="section-title" style={{ fontSize: '1.55rem', marginBottom: '1.25rem' }}>
              More from Pure देसी Journal
            </h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                gap: '1.25rem',
              }}
            >
              {related.map((item) => (
                <Link
                  key={item._id || item.slug}
                  to={`/blog/${item.slug}`}
                  style={{
                    textDecoration: 'none',
                    color: 'inherit',
                    borderRadius: '18px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-warm)',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <img
                    src={item.image || '/images/a2-gir-ghee.jpg'}
                    alt={item.title}
                    style={{ width: '100%', height: '140px', objectFit: 'cover' }}
                  />
                  <div style={{ padding: '0.9rem' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--gold-600)', marginBottom: '0.25rem' }}>
                      {item.category}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', lineHeight: 1.35 }}>{item.title}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
