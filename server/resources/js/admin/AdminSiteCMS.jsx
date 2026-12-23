import { useState, useEffect, useRef } from 'react';
import { Save, Plus, Trash2, Upload, ArrowLeft, ArrowRight, Image as ImageIcon } from 'lucide-react';
import { api } from '../api/client';
import { DEFAULT_SITE_SETTINGS } from '../context/SiteSettingsContext';
import { cardBox, inputStyle, labelStyle } from './adminStyles';
import ImageUploadField from './ImageUploadField';

export default function AdminSiteCMS({ settings, onSaved, notify }) {
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [uploadingBilona, setUploadingBilona] = useState(false);
  const bilonaInputRef = useRef(null);

  useEffect(() => {
    setForm({
      ...settings,
      media: { ...DEFAULT_SITE_SETTINGS.media, ...(settings?.media || {}) },
    });
  }, [settings]);

  const updateMedia = (key, value) => {
    setForm((prev) => ({
      ...prev,
      media: { ...DEFAULT_SITE_SETTINGS.media, ...(prev.media || {}), [key]: value },
    }));
  };

  const handleBilonaUpload = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    setUploadingBilona(true);
    try {
      const res = await api.uploadMultipleMedia(fileList, 'bilona');
      const uploadedFiles = Array.isArray(res?.files) ? res.files : [];
      if (uploadedFiles.length > 0) {
        const currentGallery = Array.isArray(form.media?.bilonaGallery) ? form.media.bilonaGallery : [];
        const newItems = uploadedFiles.map((f, idx) => ({
          url: f.url,
          caption: `Bilona Process Step ${currentGallery.length + idx + 1}`,
        }));
        const nextGallery = [...currentGallery, ...newItems];
        updateMedia('bilonaGallery', nextGallery);
        notify(`Uploaded ${uploadedFiles.length} Bilona image(s). Click "Save & Publish" to go live!`);
      }
    } catch (err) {
      notify(err.message || 'Failed to upload Bilona images', true);
    } finally {
      setUploadingBilona(false);
      if (bilonaInputRef.current) bilonaInputRef.current.value = '';
    }
  };

  const moveBilonaItem = (index, direction) => {
    const gallery = [...(form.media?.bilonaGallery || [])];
    const target = index + direction;
    if (target < 0 || target >= gallery.length) return;
    [gallery[index], gallery[target]] = [gallery[target], gallery[index]];
    updateMedia('bilonaGallery', gallery);
  };

  const removeBilonaItem = (index) => {
    const gallery = (form.media?.bilonaGallery || []).filter((_, i) => i !== index);
    updateMedia('bilonaGallery', gallery);
  };

  const updateBilonaCaption = (index, caption) => {
    const gallery = (form.media?.bilonaGallery || []).map((item, i) =>
      i === index ? { ...item, caption } : item
    );
    updateMedia('bilonaGallery', gallery);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanMedia = {
        ...DEFAULT_SITE_SETTINGS.media,
        ...(form.media || {}),
        bilonaAutoScrollMs: Math.max(1200, Math.min(15000, Number(form.media?.bilonaAutoScrollMs) || 3200)),
        bilonaGallery: (form.media?.bilonaGallery || [])
          .filter((item) => item && typeof item.url === 'string' && item.url.trim() !== '')
          .map((item) => ({ url: item.url.trim(), caption: (item.caption || '').trim() })),
      };
      const payload = {
        ...form,
        media: cleanMedia,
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
              <label style={labelStyle}>Shipping Fee Outside Indore (₹)</label>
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
          <ImageUploadField
            label="Heritage Banner Image (Upload from Device)"
            value={form.heritageBanner?.image || ''}
            onChange={(url) =>
              setForm({
                ...form,
                heritageBanner: { ...form.heritageBanner, image: url },
              })
            }
            folder="site"
            defaultValue="/images/farm-heritage.jpg"
            notify={notify}
            previewWidth={120}
            previewHeight={72}
          />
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

      {/* Dynamic Website Images & Branding */}
      <div style={cardBox}>
        <h3 style={{ margin: '0 0 0.4rem', color: 'var(--forest-800)' }}>
          8. Dynamic Website Images &amp; Branding (Local Upload)
        </h3>
        <p style={{ margin: '0 0 1rem', fontSize: '0.84rem', color: 'var(--ink-500)' }}>
          Upload any image directly from your computer or phone to dynamically replace images across the entire website.
          Remember to click <strong>Save &amp; Publish Website Changes</strong> below after uploading.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
          <ImageUploadField
            label="Brand Logo (Navbar, Footer &amp; Admin)"
            value={form.media?.logo || ''}
            onChange={(url) => updateMedia('logo', url)}
            folder="branding"
            defaultValue="/logo.png"
            notify={notify}
            objectFit="contain"
          />
          <ImageUploadField
            label="Homepage Hero Background"
            value={form.media?.heroBackground || ''}
            onChange={(url) => updateMedia('heroBackground', url)}
            folder="site"
            defaultValue="/images/ghee-on-roti-hero.jpg"
            notify={notify}
          />
          <ImageUploadField
            label="Homepage Hero Ghee Jar Card"
            value={form.media?.heroJarImage || ''}
            onChange={(url) => updateMedia('heroJarImage', url)}
            folder="site"
            defaultValue="/images/a2-gir-ghee.jpg"
            notify={notify}
          />
          <ImageUploadField
            label="Homepage Bilona Process Background"
            value={form.media?.bilonaProcessImage || ''}
            onChange={(url) => updateMedia('bilonaProcessImage', url)}
            folder="bilona"
            defaultValue="/images/real-bilona-churn.jpg"
            notify={notify}
          />
          <ImageUploadField
            label="Our Story Page — Farm Banner"
            value={form.media?.storyFarmImage || ''}
            onChange={(url) => updateMedia('storyFarmImage', url)}
            folder="site"
            defaultValue="/images/farm-heritage.jpg"
            notify={notify}
          />
          <ImageUploadField
            label="Our Story Page — Bilona Churning Photo"
            value={form.media?.storyBilonaImage || ''}
            onChange={(url) => updateMedia('storyBilonaImage', url)}
            folder="bilona"
            defaultValue="/images/real-bilona-churn.jpg"
            notify={notify}
          />
          <ImageUploadField
            label="Recipes Page — Hero Image"
            value={form.media?.recipesHeroImage || ''}
            onChange={(url) => updateMedia('recipesHeroImage', url)}
            folder="site"
            defaultValue="/images/ghee-on-roti-hero.jpg"
            notify={notify}
          />
        </div>
      </div>

      {/* Bilona Process Auto-Scroll Gallery (From Glass Jar to Brass Spoon) */}
      <div style={{ ...cardBox, border: '1.5px solid var(--gold-500)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.6rem' }}>
          <div>
            <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>
              9. &ldquo;From Glass Jar to Brass Spoon&rdquo; — Bilona Process Images (Auto-Scroll)
            </h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.83rem', color: 'var(--ink-500)' }}>
              Upload your prepared traditional <em>bilona</em> churning photos. They will auto-scroll smoothly in the
              &ldquo;From Glass Jar to Brass Spoon&rdquo; section on the homepage and product pages.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-700)', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              Auto-scroll (sec):
              <input
                type="number"
                min="1.5"
                max="15"
                step="0.5"
                value={((Number(form.media?.bilonaAutoScrollMs) || 3200) / 1000).toString()}
                onChange={(e) => updateMedia('bilonaAutoScrollMs', Math.round((parseFloat(e.target.value) || 3.2) * 1000))}
                style={{ ...inputStyle, width: '74px', padding: '0.4rem 0.6rem' }}
              />
            </label>
            <input
              ref={bilonaInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => handleBilonaUpload(e.target.files)}
              style={{ display: 'none' }}
            />
            <button
              type="button"
              disabled={uploadingBilona}
              onClick={() => bilonaInputRef.current?.click()}
              className="btn-gold"
              style={{ padding: '0.52rem 1rem', fontSize: '0.82rem' }}
            >
              <Upload size={15} />
              {uploadingBilona ? 'Uploading Bilona Photos...' : 'Upload Bilona Images'}
            </button>
          </div>
        </div>

        {(form.media?.bilonaGallery || []).length === 0 ? (
          <div
            style={{
              padding: '1.6rem',
              borderRadius: '14px',
              border: '1.5px dashed var(--border-warm)',
              background: 'var(--bg-ivory)',
              textAlign: 'center',
              color: 'var(--ink-500)',
              fontSize: '0.86rem',
            }}
          >
            <ImageIcon size={28} color="#b07314" style={{ margin: '0 auto 0.4rem' }} />
            No Bilona process images uploaded yet. Click <strong>Upload Bilona Images</strong> above to add one or multiple photos from your device.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.9rem', marginTop: '0.85rem' }}>
            {(form.media?.bilonaGallery || []).map((item, idx, arr) => (
              <div
                key={`${item.url}-${idx}`}
                style={{
                  borderRadius: '14px',
                  border: '1px solid var(--border-warm)',
                  background: 'var(--bg-ivory)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div style={{ position: 'relative', aspectRatio: '4 / 3', background: '#f3ead8' }}>
                  <img
                    src={item.url}
                    alt={item.caption || `Bilona step ${idx + 1}`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      top: '8px',
                      left: '8px',
                      background: 'rgba(20, 61, 41,0.88)',
                      color: '#f6dfad',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      padding: '0.18rem 0.55rem',
                      borderRadius: '999px',
                    }}
                  >
                    Slide {idx + 1}
                  </span>
                </div>
                <div style={{ padding: '0.65rem', display: 'grid', gap: '0.5rem' }}>
                  <input
                    placeholder="Caption (e.g. Dawn Wooden Madhani Churning)"
                    value={item.caption || ''}
                    onChange={(e) => updateBilonaCaption(idx, e.target.value)}
                    style={{ ...inputStyle, padding: '0.45rem 0.65rem', fontSize: '0.8rem' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                    <div style={{ display: 'flex', gap: '0.3rem' }}>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveBilonaItem(idx, -1)}
                        title="Move earlier"
                        style={{
                          padding: '0.32rem 0.5rem',
                          borderRadius: '8px',
                          border: '1px solid var(--border-warm)',
                          background: '#fffdf8',
                          opacity: idx === 0 ? 0.4 : 1,
                        }}
                      >
                        <ArrowLeft size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === arr.length - 1}
                        onClick={() => moveBilonaItem(idx, 1)}
                        title="Move later"
                        style={{
                          padding: '0.32rem 0.5rem',
                          borderRadius: '8px',
                          border: '1px solid var(--border-warm)',
                          background: '#fffdf8',
                          opacity: idx === arr.length - 1 ? 0.4 : 1,
                        }}
                      >
                        <ArrowRight size={13} />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeBilonaItem(idx)}
                      title="Remove image"
                      style={{
                        padding: '0.34rem 0.58rem',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#fdecec',
                        color: '#9c2b2b',
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="submit" disabled={saving} className="btn-primary">
          <Save size={17} /> {saving ? 'Publishing Changes...' : 'Save & Publish Website Changes'}
        </button>
      </div>
    </form>
  );
}
