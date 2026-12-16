import { useState, useEffect } from 'react';
import { Save, Plus, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { cardBox, inputStyle, labelStyle } from './adminStyles';

export default function AdminSiteCMS({ settings, onSaved, notify }) {
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        freeShippingThreshold: Number(form.freeShippingThreshold) || 0,
        shippingFee: Number(form.shippingFee) || 0,
        categories: (form.categories || []).map((c) => c.trim()).filter(Boolean),
        marqueeItems: (form.marqueeItems || []).map((m) => m.trim()).filter(Boolean),
      };
      const updated = await api.updateSiteSettings(payload);
      if (updated && typeof updated === 'object') {
        setForm(updated);
      }
      await onSaved();
      notify('Website content & settings saved live!');
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} style={{ display: 'grid', gap: '1.35rem' }}>
      {/* Store Bar & Shipping */}
      <div style={cardBox}>
        <h3 style={{ margin: '0 0 1rem', color: 'var(--forest-800)' }}>
          1. Storefront Header & Shipping Rules
        </h3>
        <div style={{ display: 'grid', gap: '0.9rem' }}>
          <div>
            <label style={labelStyle}>Top Announcement Strip</label>
            <input
              value={form.announcementText || ''}
              onChange={(e) => setForm({ ...form, announcementText: e.target.value })}
              style={inputStyle}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.9rem' }}>
            <div>
              <label style={labelStyle}>Brand Name</label>
              <input
                value={form.brandName || ''}
                onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Free Shipping Above (₹)</label>
              <input
                type="number"
                value={form.freeShippingThreshold ?? 999}
                onChange={(e) => setForm({ ...form, freeShippingThreshold: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Standard Shipping Fee (₹)</label>
              <input
                type="number"
                value={form.shippingFee ?? 79}
                onChange={(e) => setForm({ ...form, shippingFee: e.target.value })}
                style={inputStyle}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Hero Section */}
      <div style={cardBox}>
        <h3 style={{ margin: '0 0 1rem', color: 'var(--forest-800)' }}>
          2. Homepage Hero Section
        </h3>
        <div style={{ display: 'grid', gap: '0.9rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem' }}>
            <div>
              <label style={labelStyle}>Eyebrow Tag</label>
              <input
                value={form.hero?.eyebrow || ''}
                onChange={(e) => setForm({ ...form, hero: { ...form.hero, eyebrow: e.target.value } })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Headline Line 1</label>
              <input
                value={form.hero?.titleLine1 || ''}
                onChange={(e) => setForm({ ...form, hero: { ...form.hero, titleLine1: e.target.value } })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Headline Highlight (Italic Gold)</label>
              <input
                value={form.hero?.titleHighlight || ''}
                onChange={(e) =>
                  setForm({ ...form, hero: { ...form.hero, titleHighlight: e.target.value } })
                }
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>Hero Subtitle Description</label>
            <textarea
              rows={3}
              value={form.hero?.description || ''}
              onChange={(e) =>
                setForm({ ...form, hero: { ...form.hero, description: e.target.value } })
              }
              style={inputStyle}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
            <div>
              <label style={labelStyle}>Primary Button Text</label>
              <input
                value={form.hero?.primaryCtaText || ''}
                onChange={(e) =>
                  setForm({ ...form, hero: { ...form.hero, primaryCtaText: e.target.value } })
                }
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Secondary Button Text</label>
              <input
                value={form.hero?.secondaryCtaText || ''}
                onChange={(e) =>
                  setForm({ ...form, hero: { ...form.hero, secondaryCtaText: e.target.value } })
                }
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>Hero Trust Stats (3 Columns)</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.7rem' }}>
              {(form.hero?.stats || []).map((st, idx) => (
                <div key={idx} style={{ display: 'grid', gap: '0.4rem', padding: '0.75rem', borderRadius: '12px', background: 'var(--bg-ivory)', border: '1px solid var(--border-warm)' }}>
                  <input
                    placeholder="Value (e.g. 30:1)"
                    value={st.val || ''}
                    onChange={(e) => {
                      const stats = [...(form.hero?.stats || [])];
                      stats[idx] = { ...stats[idx], val: e.target.value };
                      setForm({ ...form, hero: { ...form.hero, stats } });
                    }}
                    style={inputStyle}
                  />
                  <input
                    placeholder="Label"
                    value={st.label || ''}
                    onChange={(e) => {
                      const stats = [...(form.hero?.stats || [])];
                      stats[idx] = { ...stats[idx], label: e.target.value };
                      setForm({ ...form, hero: { ...form.hero, stats } });
                    }}
                    style={inputStyle}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Categories & Marquee */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
        <div style={cardBox}>
          <h3 style={{ margin: '0 0 0.85rem', color: 'var(--forest-800)' }}>
            3. Product Categories (One per line)
          </h3>
          <textarea
            rows={6}
            value={(form.categories || []).join('\n')}
            onChange={(e) => setForm({ ...form, categories: e.target.value.split('\n') })}
            style={inputStyle}
          />
        </div>

        <div style={cardBox}>
          <h3 style={{ margin: '0 0 0.85rem', color: 'var(--forest-800)' }}>
            4. Marquee Strip Highlights (One per line)
          </h3>
          <textarea
            rows={6}
            value={(form.marqueeItems || []).join('\n')}
            onChange={(e) => setForm({ ...form, marqueeItems: e.target.value.split('\n') })}
            style={inputStyle}
          />
        </div>
      </div>

      {/* Heritage Banner */}
      <div style={cardBox}>
        <h3 style={{ margin: '0 0 1rem', color: 'var(--forest-800)' }}>
          5. Heritage Farm Traceability Banner
        </h3>
        <div style={{ display: 'grid', gap: '0.85rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
            <div>
              <label style={labelStyle}>Eyebrow</label>
              <input
                value={form.heritageBanner?.eyebrow || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    heritageBanner: { ...form.heritageBanner, eyebrow: e.target.value },
                  })
                }
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Banner Image URL</label>
              <input
                value={form.heritageBanner?.image || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    heritageBanner: { ...form.heritageBanner, image: e.target.value },
                  })
                }
                style={inputStyle}
              />
            </div>
          </div>
          <div>
            <label style={labelStyle}>Banner Title</label>
            <input
              value={form.heritageBanner?.title || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  heritageBanner: { ...form.heritageBanner, title: e.target.value },
                })
              }
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Banner Description</label>
            <textarea
              rows={2}
              value={form.heritageBanner?.description || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  heritageBanner: { ...form.heritageBanner, description: e.target.value },
                })
              }
              style={inputStyle}
            />
          </div>
        </div>
      </div>

      {/* Lab Metrics */}
      <div style={cardBox}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
          <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>6. NABL Lab Report Parameters</h3>
          <button
            type="button"
            onClick={() =>
              setForm({
                ...form,
                labMetrics: [...(form.labMetrics || []), { test: '', result: '', standard: '' }],
              })
            }
            style={{
              background: 'var(--bg-parchment)',
              border: '1px solid var(--border-warm)',
              borderRadius: '999px',
              padding: '0.3rem 0.75rem',
              fontSize: '0.76rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.25rem',
            }}
          >
            <Plus size={14} /> Add Metric
          </button>
        </div>
        <div style={{ display: 'grid', gap: '0.55rem' }}>
          {(form.labMetrics || []).map((m, idx) => (
            <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '0.5rem' }}>
              <input
                placeholder="Test Name"
                value={m.test || ''}
                onChange={(e) => {
                  const next = [...form.labMetrics];
                  next[idx] = { ...next[idx], test: e.target.value };
                  setForm({ ...form, labMetrics: next });
                }}
                style={inputStyle}
              />
              <input
                placeholder="Result"
                value={m.result || ''}
                onChange={(e) => {
                  const next = [...form.labMetrics];
                  next[idx] = { ...next[idx], result: e.target.value };
                  setForm({ ...form, labMetrics: next });
                }}
                style={inputStyle}
              />
              <input
                placeholder="Standard"
                value={m.standard || ''}
                onChange={(e) => {
                  const next = [...form.labMetrics];
                  next[idx] = { ...next[idx], standard: e.target.value };
                  setForm({ ...form, labMetrics: next });
                }}
                style={inputStyle}
              />
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    labMetrics: form.labMetrics.filter((_, i) => i !== idx),
                  })
                }
                style={{
                  background: '#fdecec',
                  border: 'none',
                  color: '#9c2b2b',
                  borderRadius: '10px',
                  padding: '0.5rem',
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Contact & Footer */}
      <div style={cardBox}>
        <h3 style={{ margin: '0 0 1rem', color: 'var(--forest-800)' }}>
          7. Contact, Kendra &amp; Footer Details
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem', marginBottom: '0.9rem' }}>
          <div>
            <label style={labelStyle}>Bilona Kendra / Store Name</label>
            <input
              value={form.contact?.gaushalaName || ''}
              onChange={(e) =>
                setForm({ ...form, contact: { ...form.contact, gaushalaName: e.target.value } })
              }
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Address</label>
            <input
              value={form.contact?.address || ''}
              onChange={(e) =>
                setForm({ ...form, contact: { ...form.contact, address: e.target.value } })
              }
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Phone</label>
            <input
              value={form.contact?.phone || ''}
              onChange={(e) =>
                setForm({ ...form, contact: { ...form.contact, phone: e.target.value } })
              }
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Support Hours</label>
            <input
              value={form.contact?.hours || ''}
              onChange={(e) =>
                setForm({ ...form, contact: { ...form.contact, hours: e.target.value } })
              }
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Email</label>
            <input
              value={form.contact?.email || ''}
              onChange={(e) =>
                setForm({ ...form, contact: { ...form.contact, email: e.target.value } })
              }
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Footer Certifications Bar</label>
            <input
              value={form.footer?.certificationsText || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  footer: { ...form.footer, certificationsText: e.target.value },
                })
              }
              style={inputStyle}
            />
          </div>
        </div>
        <div>
          <label style={labelStyle}>Footer Brand Tagline</label>
          <textarea
            rows={2}
            value={form.footer?.tagline || ''}
            onChange={(e) =>
              setForm({ ...form, footer: { ...form.footer, tagline: e.target.value } })
            }
            style={inputStyle}
          />
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="submit" disabled={saving} className="btn-primary">
          <Save size={17} /> {saving ? 'Publishing Changes...' : 'Save & Publish Website Changes'}
        </button>
      </div>
    </form>
  );
}
