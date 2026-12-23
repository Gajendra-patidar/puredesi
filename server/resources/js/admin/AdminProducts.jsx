import { useState, useMemo, useRef } from 'react';
import { Plus, Pencil, Trash2, Eye, EyeOff, Search, X, Save, Upload, Image as ImageIcon, ArrowLeft, ArrowRight, Star } from 'lucide-react';
import { api } from '../api/client';
import { invalidateProductsCache } from '../hooks/useProducts';
import { cardBox, inputStyle, labelStyle, IMAGE_PRESETS } from './adminStyles';

function emptyProductForm(defaultCategory = 'A2 Cow Ghee') {
  return {
    name: '',
    slug: '',
    hindiTag: '',
    category: defaultCategory,
    badge: 'Pure Bilona',
    batchNo: 'PD-2614',
    smokePoint: '252°C',
    rating: 4.9,
    reviews: 0,
    shortDesc: '',
    description: '',
    image: '/images/a2-gir-ghee.jpg',
    images: ['/images/a2-gir-ghee.jpg'],
    isActive: true,
    variants: [{ size: '500 ml', price: 1190, mrp: 1350, stock: 50 }],
    highlightsText: '100% Pure Bilona Craft\nLab Tested Purity\nGlass Jar Packed',
    nutritionRows: [
      { key: 'energy', val: '898 kcal / 100g' },
      { key: 'totalFat', val: '99.7g' },
    ],
  };
}

function productToForm(p) {
  const nutritionObj = p.nutrition || {};
  const nutritionRows = Object.entries(nutritionObj).map(([key, val]) => ({ key, val }));
  const primaryImage = p.image || '/images/a2-gir-ghee.jpg';
  const rawGallery = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
  const mergedGallery = [primaryImage, ...rawGallery.filter((u) => u !== primaryImage)];
  return {
    name: p.name || '',
    slug: p.slug || '',
    hindiTag: p.hindiTag || '',
    category: p.category || 'A2 Cow Ghee',
    badge: p.badge || 'Pure Bilona',
    batchNo: p.batchNo || 'PD-2612',
    smokePoint: p.smokePoint || '250°C',
    rating: p.rating ?? 4.9,
    reviews: p.reviews ?? 0,
    shortDesc: p.shortDesc || '',
    description: p.description || '',
    image: primaryImage,
    images: mergedGallery,
    isActive: p.isActive !== false,
    variants:
      p.variants?.length > 0
        ? p.variants.map((v) => ({
            size: v.size || '',
            price: v.price ?? 0,
            mrp: v.mrp ?? 0,
            stock: v.stock ?? 50,
          }))
        : [{ size: '500 ml', price: 990, mrp: 1150, stock: 50 }],
    highlightsText: (p.highlights || []).join('\n'),
    nutritionRows: nutritionRows.length > 0 ? nutritionRows : [{ key: 'energy', val: '898 kcal / 100g' }],
  };
}

export default function AdminProducts({ products, categories, onRefresh, notify }) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [editingId, setEditingId] = useState(null); // null | 'new' | product._id
  const [form, setForm] = useState(() => emptyProductForm(categories[0] || 'A2 Cow Ghee'));
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const fileInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  const availableCats = categories.length > 0 ? categories : ['A2 Cow Ghee', 'Spiced Ghee', 'Combos'];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'All' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.batchNo?.toLowerCase().includes(q)
      );
    });
  }, [products, search, catFilter]);

  const startCreate = () => {
    setEditingId('new');
    setForm(emptyProductForm(availableCats[0]));
  };

  const startEdit = (product) => {
    setEditingId(product._id);
    setForm(productToForm(product));
  };

  const handleImageFileChange = async (file) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const res = await api.uploadProductImage(file);
      const nextGallery = [res.url, ...(form.images || []).filter((u) => u && u !== res.url)];
      setForm((prev) => ({
        ...prev,
        image: res.url,
        images: [res.url, ...(prev.images || []).filter((u) => u && u !== res.url)],
      }));
      if (editingId && editingId !== 'new') {
        await api.updateProduct(editingId, { image: res.url, images: nextGallery });
        invalidateProductsCache();
        await onRefresh();
        notify('Main image uploaded & saved to product!');
      } else {
        notify('Image uploaded from device');
      }
    } catch (err) {
      notify(err.message, true);
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleGalleryUpload = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    setUploadingGallery(true);
    try {
      const res = await api.uploadMultipleMedia(fileList, 'products');
      const newUrls = Array.isArray(res?.urls) ? res.urls.filter(Boolean) : [];
      if (newUrls.length > 0) {
        const current = Array.isArray(form.images) ? form.images.filter(Boolean) : [];
        const merged = Array.from(new Set([...(form.image ? [form.image] : []), ...current, ...newUrls]));
        const nextPrimary = form.image || merged[0] || '/images/a2-gir-ghee.jpg';
        setForm((prev) => ({ ...prev, image: nextPrimary, images: merged }));
        if (editingId && editingId !== 'new') {
          await api.updateProduct(editingId, { image: nextPrimary, images: merged });
          invalidateProductsCache();
          await onRefresh();
        }
        notify(`Added ${newUrls.length} image(s) to product gallery!`);
      }
    } catch (err) {
      notify(err.message || 'Gallery upload failed', true);
    } finally {
      setUploadingGallery(false);
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const setPrimaryGalleryImage = (url) => {
    setForm((prev) => {
      const rest = (prev.images || []).filter((u) => u && u !== url);
      return { ...prev, image: url, images: [url, ...rest] };
    });
  };

  const moveGalleryImage = (idx, dir) => {
    setForm((prev) => {
      const next = [...(prev.images || [])];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, image: next[0] || prev.image, images: next };
    });
  };

  const removeGalleryImage = (url) => {
    setForm((prev) => {
      const next = (prev.images || []).filter((u) => u && u !== url);
      const nextPrimary = prev.image === url ? next[0] || '/images/a2-gir-ghee.jpg' : prev.image;
      return { ...prev, image: nextPrimary, images: next.length > 0 ? next : [nextPrimary] };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const nutrition = {};
      for (const row of form.nutritionRows) {
        if (row.key.trim() && row.val.trim()) {
          nutrition[row.key.trim()] = row.val.trim();
        }
      }
      const payload = {
        name: form.name.trim(),
        ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
        hindiTag: form.hindiTag.trim(),
        category: form.category,
        badge: form.badge.trim(),
        batchNo: form.batchNo.trim(),
        smokePoint: form.smokePoint.trim(),
        rating: Number(form.rating) || 4.9,
        reviews: Number(form.reviews) || 0,
        shortDesc: form.shortDesc.trim(),
        description: form.description.trim() || form.shortDesc.trim(),
        image: form.image.trim() || '/images/a2-gir-ghee.jpg',
        images: Array.from(
          new Set([
            form.image.trim() || '/images/a2-gir-ghee.jpg',
            ...((form.images || []).map((u) => String(u || '').trim()).filter(Boolean)),
          ])
        ),
        isActive: form.isActive,
        variants: form.variants
          .filter((v) => v.size.trim())
          .map((v) => ({
            size: v.size.trim(),
            price: Number(v.price) || 0,
            mrp: Number(v.mrp) || Number(v.price) || 0,
            stock: Number(v.stock) || 0,
          })),
        highlights: form.highlightsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        nutrition,
      };

      if (editingId === 'new') {
        await api.createProduct(payload);
        notify('Product created and published');
      } else {
        await api.updateProduct(editingId, payload);
        notify('Product updated');
      }
      invalidateProductsCache();
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (product) => {
    try {
      await api.updateProduct(product._id, { isActive: product.isActive === false });
      invalidateProductsCache();
      notify(`${product.name} is now ${product.isActive === false ? 'visible' : 'hidden'} on website`);
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`Delete "${product.name}"?`)) return;
    try {
      await api.deleteProduct(product._id);
      invalidateProductsCache();
      notify('Product deleted');
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {/* Top Toolbar */}
      <div
        style={{
          ...cardBox,
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.8rem',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', flex: 1 }}>
          <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: '340px' }}>
            <Search
              size={16}
              color="#6e6659"
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products or batch..."
              style={{ ...inputStyle, paddingLeft: '2.3rem' }}
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            style={{ ...inputStyle, width: 'auto', minWidth: '150px' }}
          >
            <option value="All">All Categories</option>
            {availableCats.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <button type="button" onClick={startCreate} className="btn-primary">
          <Plus size={16} /> Add Product
        </button>
      </div>

      {/* Create / Edit Form */}
      {editingId && (
        <form onSubmit={handleSave} style={{ ...cardBox, border: '2px solid var(--forest-800)' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1.2rem',
            }}
          >
            <h3 style={{ margin: 0, color: 'var(--forest-800)', fontSize: '1.35rem' }}>
              {editingId === 'new' ? 'Create New Ghee Product' : `Edit: ${form.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              style={{ background: 'none', border: 'none', color: 'var(--ink-500)' }}
            >
              <X size={20} />
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.9rem',
              marginBottom: '1rem',
            }}
          >
            <div>
              <label style={labelStyle}>Product Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>URL Slug</label>
              <input
                placeholder="auto-generated if empty"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Hindi Tag</label>
              <input
                value={form.hindiTag}
                onChange={(e) => setForm({ ...form, hindiTag: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                style={inputStyle}
              >
                {availableCats.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Badge</label>
              <input
                value={form.badge}
                onChange={(e) => setForm({ ...form, badge: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Batch Code</label>
              <input
                value={form.batchNo}
                onChange={(e) => setForm({ ...form, batchNo: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Smoke Point</label>
              <input
                value={form.smokePoint}
                onChange={(e) => setForm({ ...form, smokePoint: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Rating / Reviews</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <input
                  type="number"
                  step="0.1"
                  max="5"
                  min="1"
                  value={form.rating}
                  onChange={(e) => setForm({ ...form, rating: e.target.value })}
                  style={inputStyle}
                />
                <input
                  type="number"
                  min="0"
                  value={form.reviews}
                  onChange={(e) => setForm({ ...form, reviews: e.target.value })}
                  style={inputStyle}
                />
              </div>
            </div>
          </div>

          {/* Local Device Image Upload & Presets */}
          <div style={{ marginBottom: '1rem' }}>
            <label style={labelStyle}>Product Image (Upload from Device) *</label>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '1rem',
                padding: '0.9rem',
                borderRadius: '14px',
                border: '1.5px dashed var(--border-warm)',
                background: 'var(--bg-ivory)',
                marginBottom: '0.6rem',
              }}
            >
              <div
                style={{
                  width: '84px',
                  height: '84px',
                  borderRadius: '12px',
                  overflow: 'hidden',
                  border: '1px solid var(--border-warm)',
                  background: '#fffdf8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {form.image ? (
                  <img
                    src={form.image}
                    alt="Product preview"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <ImageIcon size={26} color="#9e9586" />
                )}
              </div>

              <div style={{ flex: '1 1 220px', display: 'grid', gap: '0.45rem' }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => handleImageFileChange(e.target.files?.[0])}
                  style={{ display: 'none' }}
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-outline"
                    style={{ padding: '0.52rem 0.95rem', fontSize: '0.82rem' }}
                  >
                    <Upload size={15} />
                    {uploadingImage ? 'Uploading Image...' : 'Choose Image from Device'}
                  </button>
                  <span style={{ fontSize: '0.76rem', color: 'var(--ink-500)' }}>
                    JPG, PNG, WebP, GIF (max 10 MB)
                  </span>
                </div>
                {form.image && (
                  <div style={{ fontSize: '0.74rem', color: 'var(--ink-500)', wordBreak: 'break-all' }}>
                    Selected: <code>{form.image}</code>
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--ink-500)', fontWeight: 600 }}>
                Or pick gallery preset:
              </span>
              {IMAGE_PRESETS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      image: preset.url,
                      images: [preset.url, ...(prev.images || []).filter((u) => u && u !== preset.url)],
                    }))
                  }
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.25rem 0.6rem',
                    borderRadius: '999px',
                    border:
                      form.image === preset.url
                        ? '1.5px solid var(--forest-800)'
                        : '1px solid var(--border-warm)',
                    background: form.image === preset.url ? 'var(--bg-parchment)' : '#fffdf8',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                  }}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    style={{ width: '18px', height: '18px', borderRadius: '50%', objectFit: 'cover' }}
                  />
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Multiple Product Gallery Images */}
            <div
              style={{
                marginTop: '1rem',
                padding: '0.95rem',
                borderRadius: '14px',
                border: '1px solid var(--border-warm)',
                background: 'var(--bg-parchment)',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', marginBottom: '0.7rem' }}>
                <div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--forest-800)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Product Gallery ({(form.images || []).length} Image{(form.images || []).length === 1 ? '' : 's'})
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--ink-500)' }}>
                    Upload multiple angles/photos from your device to show on the product details screen.
                  </div>
                </div>
                <div>
                  <input
                    ref={galleryInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => handleGalleryUpload(e.target.files)}
                    style={{ display: 'none' }}
                  />
                  <button
                    type="button"
                    disabled={uploadingGallery}
                    onClick={() => galleryInputRef.current?.click()}
                    className="btn-gold"
                    style={{ padding: '0.45rem 0.9rem', fontSize: '0.78rem' }}
                  >
                    <Upload size={14} />
                    {uploadingGallery ? 'Uploading Photos...' : '+ Add Multiple Photos'}
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(128px, 1fr))', gap: '0.7rem' }}>
                {(form.images || []).map((url, idx, arr) => {
                  const isMain = url === form.image;
                  return (
                    <div
                      key={`${url}-${idx}`}
                      style={{
                        borderRadius: '12px',
                        overflow: 'hidden',
                        border: isMain ? '2px solid var(--forest-800)' : '1px solid var(--border-warm)',
                        background: '#fffdf8',
                      }}
                    >
                      <div style={{ position: 'relative', aspectRatio: '1 / 1' }}>
                        <img
                          src={url}
                          alt={`Product gallery ${idx + 1}`}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                        {isMain && (
                          <span
                            style={{
                              position: 'absolute',
                              top: '6px',
                              left: '6px',
                              background: '#143d29',
                              color: '#f6dfad',
                              fontSize: '0.62rem',
                              fontWeight: 700,
                              padding: '0.14rem 0.42rem',
                              borderRadius: '999px',
                            }}
                          >
                            Main
                          </span>
                        )}
                      </div>
                      <div style={{ padding: '0.35rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.2rem' }}>
                        <div style={{ display: 'flex', gap: '0.2rem' }}>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveGalleryImage(idx, -1)}
                            title="Move left"
                            style={{ padding: '0.22rem 0.34rem', borderRadius: '6px', border: '1px solid var(--border-warm)', background: '#fff', opacity: idx === 0 ? 0.35 : 1 }}
                          >
                            <ArrowLeft size={11} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === arr.length - 1}
                            onClick={() => moveGalleryImage(idx, 1)}
                            title="Move right"
                            style={{ padding: '0.22rem 0.34rem', borderRadius: '6px', border: '1px solid var(--border-warm)', background: '#fff', opacity: idx === arr.length - 1 ? 0.35 : 1 }}
                          >
                            <ArrowRight size={11} />
                          </button>
                        </div>
                        {!isMain && (
                          <button
                            type="button"
                            onClick={() => setPrimaryGalleryImage(url)}
                            title="Set as main cover"
                            style={{ padding: '0.22rem 0.34rem', borderRadius: '6px', border: '1px solid var(--border-warm)', background: '#fffdf8', color: '#b07314' }}
                          >
                            <Star size={11} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeGalleryImage(url)}
                          title="Remove photo"
                          style={{ padding: '0.22rem 0.34rem', borderRadius: '6px', border: 'none', background: '#fdecec', color: '#9c2b2b' }}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Descriptions */}
          <div style={{ display: 'grid', gap: '0.85rem', marginBottom: '1rem' }}>
            <div>
              <label style={labelStyle}>Short Description *</label>
              <input
                required
                value={form.shortDesc}
                onChange={(e) => setForm({ ...form, shortDesc: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Full Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                style={{ ...inputStyle, resize: 'vertical' }}
              />
            </div>
          </div>

          {/* Variants Editor */}
          <div style={{ marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
              <label style={{ ...labelStyle, margin: 0 }}>Pack Variants (Size, Price, MRP, Stock)</label>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    variants: [...form.variants, { size: '', price: 0, mrp: 0, stock: 50 }],
                  })
                }
                style={{
                  background: 'var(--bg-parchment)',
                  border: '1px solid var(--border-warm)',
                  borderRadius: '999px',
                  padding: '0.28rem 0.7rem',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: 'var(--forest-800)',
                }}
              >
                + Add Variant
              </button>
            </div>
            <div style={{ display: 'grid', gap: '0.5rem' }}>
              {form.variants.map((v, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '2fr 1fr 1fr 1fr auto',
                    gap: '0.5rem',
                    alignItems: 'center',
                  }}
                >
                  <input
                    required
                    placeholder="Size (e.g. 500 ml)"
                    value={v.size}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx] = { ...next[idx], size: e.target.value };
                      setForm({ ...form, variants: next });
                    }}
                    style={inputStyle}
                  />
                  <input
                    required
                    type="number"
                    placeholder="Price ₹"
                    value={v.price}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx] = { ...next[idx], price: e.target.value };
                      setForm({ ...form, variants: next });
                    }}
                    style={inputStyle}
                  />
                  <input
                    required
                    type="number"
                    placeholder="MRP ₹"
                    value={v.mrp}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx] = { ...next[idx], mrp: e.target.value };
                      setForm({ ...form, variants: next });
                    }}
                    style={inputStyle}
                  />
                  <input
                    type="number"
                    placeholder="Stock"
                    value={v.stock}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx] = { ...next[idx], stock: e.target.value };
                      setForm({ ...form, variants: next });
                    }}
                    style={inputStyle}
                  />
                  {form.variants.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          variants: form.variants.filter((_, i) => i !== idx),
                        })
                      }
                      style={{
                        background: '#fdecec',
                        border: 'none',
                        color: '#9c2b2b',
                        borderRadius: '8px',
                        padding: '0.55rem',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Highlights & Nutrition */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '1rem',
              marginBottom: '1rem',
            }}
          >
            <div>
              <label style={labelStyle}>Highlights (One per line)</label>
              <textarea
                rows={4}
                value={form.highlightsText}
                onChange={(e) => setForm({ ...form, highlightsText: e.target.value })}
                style={{ ...inputStyle, resize: 'vertical' }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.32rem' }}>
                <label style={{ ...labelStyle, margin: 0 }}>Nutrition Facts</label>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      nutritionRows: [...form.nutritionRows, { key: '', val: '' }],
                    })
                  }
                  style={{
                    background: 'var(--bg-parchment)',
                    border: '1px solid var(--border-warm)',
                    borderRadius: '999px',
                    padding: '0.2rem 0.6rem',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                  }}
                >
                  + Row
                </button>
              </div>
              <div style={{ display: 'grid', gap: '0.45rem' }}>
                {form.nutritionRows.map((row, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.45rem' }}>
                    <input
                      placeholder="Nutrient (e.g. butyricAcid)"
                      value={row.key}
                      onChange={(e) => {
                        const next = [...form.nutritionRows];
                        next[idx] = { ...next[idx], key: e.target.value };
                        setForm({ ...form, nutritionRows: next });
                      }}
                      style={inputStyle}
                    />
                    <input
                      placeholder="Value (e.g. 4.1g)"
                      value={row.val}
                      onChange={(e) => {
                        const next = [...form.nutritionRows];
                        next[idx] = { ...next[idx], val: e.target.value };
                        setForm({ ...form, nutritionRows: next });
                      }}
                      style={inputStyle}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          nutritionRows: form.nutritionRows.filter((_, i) => i !== idx),
                        })
                      }
                      style={{
                        background: '#fdecec',
                        border: 'none',
                        color: '#9c2b2b',
                        borderRadius: '8px',
                        padding: '0.5rem',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, fontSize: '0.88rem' }}>
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Visible on Storefront Website
            </label>

            <div style={{ display: 'flex', gap: '0.7rem' }}>
              <button type="button" onClick={() => setEditingId(null)} className="btn-outline">
                Cancel
              </button>
              <button type="submit" disabled={saving || uploadingImage || uploadingGallery} className="btn-primary">
                <Save size={16} /> {saving ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Products List */}
      <div style={{ display: 'grid', gap: '0.85rem' }}>
        {filtered.map((p) => {
          const active = p.isActive !== false;
          return (
            <div
              key={p._id}
              style={{
                ...cardBox,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                opacity: active ? 1 : 0.65,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.95rem' }}>
                <img
                  src={p.image}
                  alt={p.name}
                  style={{ width: '62px', height: '62px', borderRadius: '12px', objectFit: 'cover' }}
                />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ color: 'var(--forest-800)', fontSize: '1rem' }}>{p.name}</strong>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '0.15rem 0.55rem',
                        borderRadius: '999px',
                        background: active ? '#f6e8ea' : '#fdecec',
                        color: active ? '#143d29' : '#9c2b2b',
                      }}
                    >
                      {active ? 'Live' : 'Hidden'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)', marginTop: '0.2rem' }}>
                    {p.category} • Batch {p.batchNo} • {(Array.isArray(p.images) ? p.images.length : 1)} photo(s) •{' '}
                    {(p.variants || []).map((v) => `${v.size}: ₹${v.price}`).join(' | ')}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => handleToggleActive(p)}
                  title={active ? 'Hide from website' : 'Show on website'}
                  style={{
                    background: 'var(--bg-parchment)',
                    border: '1px solid var(--border-warm)',
                    color: 'var(--forest-800)',
                    borderRadius: '10px',
                    padding: '0.48rem 0.7rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                  }}
                >
                  {active ? <Eye size={15} /> : <EyeOff size={15} />}
                  {active ? 'Live' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(p)}
                  style={{
                    background: '#e8eef5',
                    border: 'none',
                    color: '#1e4b7a',
                    borderRadius: '10px',
                    padding: '0.5rem 0.75rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                  }}
                >
                  <Pencil size={14} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(p)}
                  style={{
                    background: '#fdecec',
                    border: 'none',
                    color: '#9c2b2b',
                    borderRadius: '10px',
                    padding: '0.5rem 0.7rem',
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
