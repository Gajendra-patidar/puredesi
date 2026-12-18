import { useState } from 'react';
import { Plus, Pencil, Trash2, Save, X, Eye, EyeOff, Upload, ExternalLink } from 'lucide-react';
import { api } from '../api/client';
import { cardBox, inputStyle, labelStyle, IMAGE_PRESETS } from './adminStyles';

function emptyBlog() {
  return {
    title: '',
    slug: '',
    category: 'Ayurveda & Wellness',
    author: 'Pure Desi Editorial',
    readTime: '4 min read',
    image: '/images/a2-gir-ghee.jpg',
    excerpt: '',
    content: '',
    tagsText: 'A2 Ghee, Bilona, Ayurveda',
    isActive: true,
  };
}

export default function AdminBlogs({ blogs, onRefresh, notify }) {
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyBlog);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const startCreate = () => {
    setEditingId('new');
    setForm(emptyBlog());
  };

  const startEdit = (b) => {
    setEditingId(b._id);
    setForm({
      title: b.title || '',
      slug: b.slug || '',
      category: b.category || 'Ayurveda & Wellness',
      author: b.author || 'Pure Desi Editorial',
      readTime: b.readTime || '4 min read',
      image: b.image || '/images/a2-gir-ghee.jpg',
      excerpt: b.excerpt || '',
      content: b.content || '',
      tagsText: Array.isArray(b.tags) ? b.tags.join(', ') : '',
      isActive: b.isActive !== false,
    });
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.uploadProductImage(file);
      if (res?.url) {
        setForm((prev) => ({ ...prev, image: res.url }));
        notify('Cover image uploaded');
      }
    } catch (err) {
      notify(err.message, true);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.excerpt.trim() || !form.content.trim()) {
      notify('Title, excerpt, and article content are required', true);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        slug: form.slug.trim(),
        category: form.category.trim() || 'Ayurveda & Wellness',
        author: form.author.trim() || 'Pure Desi Editorial',
        readTime: form.readTime.trim() || '4 min read',
        image: form.image.trim() || '/images/a2-gir-ghee.jpg',
        excerpt: form.excerpt.trim(),
        content: form.content.trim(),
        tags: form.tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        isActive: form.isActive,
      };

      if (editingId === 'new') {
        await api.createBlog(payload);
        notify('Blog post published');
      } else {
        await api.updateBlog(editingId, payload);
        notify('Blog post updated');
      }
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (b) => {
    try {
      await api.updateBlog(b._id, { isActive: b.isActive === false });
      notify(`Blog post ${b.isActive === false ? 'published' : 'hidden'}`);
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleDelete = async (b) => {
    if (!window.confirm(`Delete blog post "${b.title}"?`)) return;
    try {
      await api.deleteBlog(b._id);
      notify('Blog post deleted');
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <p style={{ margin: 0, color: 'var(--ink-700)', fontSize: '0.9rem' }}>
          Articles added here power the public <strong>/blog</strong> page &amp; XML sitemap dynamically.
        </p>
        <button type="button" onClick={startCreate} className="btn-primary">
          <Plus size={16} /> Write New Blog Post
        </button>
      </div>

      {editingId && (
        <form onSubmit={handleSave} style={{ ...cardBox, display: 'grid', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: '1.3rem' }}>
              {editingId === 'new' ? 'Write New Blog Post' : `Edit: ${form.title}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              style={{
                background: '#f5efe2',
                border: 'none',
                borderRadius: '8px',
                padding: '0.4rem',
                cursor: 'pointer',
              }}
            >
              <X size={18} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            <div>
              <label style={labelStyle}>Article Title *</label>
              <input
                required
                style={inputStyle}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Why Vedic Bilona A2 Ghee Is Liquid Gold"
              />
            </div>

            <div>
              <label style={labelStyle}>URL Slug (optional — auto-generated)</label>
              <input
                style={inputStyle}
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="why-vedic-bilona-a2-ghee-is-liquid-gold"
              />
            </div>

            <div>
              <label style={labelStyle}>Category</label>
              <input
                style={inputStyle}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="Ayurveda & Wellness"
              />
            </div>

            <div>
              <label style={labelStyle}>Author</label>
              <input
                style={inputStyle}
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
                placeholder="Pure Desi Editorial"
              />
            </div>

            <div>
              <label style={labelStyle}>Read Time</label>
              <input
                style={inputStyle}
                value={form.readTime}
                onChange={(e) => setForm({ ...form, readTime: e.target.value })}
                placeholder="4 min read"
              />
            </div>

            <div>
              <label style={labelStyle}>Tags (comma-separated)</label>
              <input
                style={inputStyle}
                value={form.tagsText}
                onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
                placeholder="A2 Ghee, Bilona, Gut Health"
              />
            </div>
          </div>

          {/* Cover Image Upload / Preset / URL */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '0.85rem', alignItems: 'end' }}>
            <div>
              <label style={labelStyle}>Cover Image URL or Preset</label>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <input
                  style={{ ...inputStyle, flex: '1 1 240px' }}
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  placeholder="/images/a2-gir-ghee.jpg"
                />
                <select
                  style={{ ...inputStyle, width: 'auto' }}
                  value={IMAGE_PRESETS.some((p) => p.value === form.image) ? form.image : ''}
                  onChange={(e) => e.target.value && setForm({ ...form, image: e.target.value })}
                >
                  <option value="">Choose Preset...</option>
                  {IMAGE_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <label
                  className="btn-outline"
                  style={{
                    cursor: uploading ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.55rem 0.9rem',
                  }}
                >
                  <Upload size={15} /> {uploading ? 'Uploading...' : 'Upload Image'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    disabled={uploading}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
            </div>
            {form.image && (
              <img
                src={form.image}
                alt="Preview"
                style={{ width: '68px', height: '52px', objectFit: 'cover', borderRadius: '10px', border: '1px solid var(--border-warm)' }}
              />
            )}
          </div>

          <div>
            <label style={labelStyle}>Short Excerpt / SEO Summary *</label>
            <textarea
              required
              rows={2}
              style={{ ...inputStyle, resize: 'vertical' }}
              value={form.excerpt}
              onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
              placeholder="A brief 1-2 sentence summary shown on the blog listing page and Google search snippets."
            />
          </div>

          <div>
            <label style={labelStyle}>
              Full Article Content * (Use blank lines between paragraphs; start headings with ##)
            </label>
            <textarea
              required
              rows={9}
              style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.65 }}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder={'## Why Bilona Ghee Matters\n\nWrite your article paragraphs here...'}
            />
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, fontSize: '0.88rem' }}>
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Publish immediately on /blog
          </label>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button type="submit" disabled={saving} className="btn-primary">
              <Save size={16} /> {saving ? 'Saving...' : 'Save Blog Post'}
            </button>
            <button type="button" onClick={() => setEditingId(null)} className="btn-outline">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Existing Blog Posts */}
      {blogs.length === 0 ? (
        <div style={{ ...cardBox, textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--ink-600)' }}>
          No blog posts yet. Click <strong>Write New Blog Post</strong> to publish your first article.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '0.9rem' }}>
          {blogs.map((b) => (
            <div
              key={b._id}
              style={{
                ...cardBox,
                display: 'flex',
                flexWrap: 'wrap',
                gap: '1rem',
                alignItems: 'center',
                justifyContent: 'space-between',
                opacity: b.isActive === false ? 0.65 : 1,
              }}
            >
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flex: '1 1 320px' }}>
                <img
                  src={b.image || '/images/a2-gir-ghee.jpg'}
                  alt={b.title}
                  style={{ width: '76px', height: '58px', objectFit: 'cover', borderRadius: '12px', flexShrink: 0 }}
                />
                <div>
                  <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '0.2rem' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--gold-600)' }}>
                      {b.category}
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--ink-600)' }}>• {b.readTime}</span>
                    {b.isActive === false && (
                      <span
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '0.15rem 0.5rem',
                          borderRadius: '999px',
                          background: '#fdecec',
                          color: '#9c2b2b',
                        }}
                      >
                        Hidden
                      </span>
                    )}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>{b.title}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--ink-600)' }}>
                    /blog/{b.slug} · By {b.author}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                <a
                  href={`/blog/${b.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-outline"
                  style={{ padding: '0.4rem 0.7rem', fontSize: '0.78rem' }}
                >
                  <ExternalLink size={14} /> View
                </a>
                <button
                  type="button"
                  onClick={() => handleToggle(b)}
                  className="btn-outline"
                  style={{ padding: '0.4rem 0.7rem', fontSize: '0.78rem' }}
                >
                  {b.isActive === false ? <Eye size={14} /> : <EyeOff size={14} />}
                  {b.isActive === false ? 'Publish' : 'Hide'}
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(b)}
                  className="btn-outline"
                  style={{ padding: '0.4rem 0.7rem', fontSize: '0.78rem' }}
                >
                  <Pencil size={14} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(b)}
                  style={{
                    background: '#fdecec',
                    border: 'none',
                    color: '#9c2b2b',
                    borderRadius: '10px',
                    padding: '0.42rem 0.65rem',
                    cursor: 'pointer',
                  }}
                  title="Delete blog post"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
