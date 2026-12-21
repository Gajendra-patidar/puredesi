import { useState } from 'react';
import { Plus, Pencil, Trash2, Save, X, Eye, EyeOff } from 'lucide-react';
import { api } from '../api/client';
import { cardBox, inputStyle, labelStyle, IMAGE_PRESETS } from './adminStyles';
import ImageUploadField from './ImageUploadField';

function emptyRecipe() {
  return {
    title: '',
    time: '5 mins',
    dosha: 'Balances Vata & Pitta',
    image: '/images/a2-gir-ghee.jpg',
    benefit: '',
    stepsText: '',
    isActive: true,
  };
}

export default function AdminRecipes({ recipes, onRefresh, notify }) {
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyRecipe);
  const [saving, setSaving] = useState(false);

  const startCreate = () => {
    setEditingId('new');
    setForm(emptyRecipe());
  };

  const startEdit = (r) => {
    setEditingId(r._id);
    setForm({
      title: r.title || '',
      time: r.time || '5 mins',
      dosha: r.dosha || '',
      image: r.image || '/images/a2-gir-ghee.jpg',
      benefit: r.benefit || '',
      stepsText: (r.steps || []).join('\n'),
      isActive: r.isActive !== false,
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        time: form.time.trim(),
        dosha: form.dosha.trim(),
        image: form.image.trim() || '/images/a2-gir-ghee.jpg',
        benefit: form.benefit.trim(),
        steps: form.stepsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        isActive: form.isActive,
      };
      if (editingId === 'new') {
        await api.createRecipe(payload);
        notify('Recipe added');
      } else {
        await api.updateRecipe(editingId, payload);
        notify('Recipe updated');
      }
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (r) => {
    try {
      await api.updateRecipe(r._id, { isActive: r.isActive === false });
      notify(`Recipe ${r.isActive === false ? 'published' : 'hidden'}`);
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleDelete = async (r) => {
    if (!window.confirm(`Delete recipe "${r.title}"?`)) return;
    try {
      await api.deleteRecipe(r._id);
      notify('Recipe deleted');
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <p style={{ margin: 0, color: 'var(--ink-700)', fontSize: '0.9rem' }}>
          Recipes here power the public <strong>/recipes</strong> page dynamically.
        </p>
        <button type="button" onClick={startCreate} className="btn-primary">
          <Plus size={16} /> Add Ayurvedic Recipe
        </button>
      </div>

      {editingId && (
        <form onSubmit={handleSave} style={{ ...cardBox, border: '2px solid var(--forest-800)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>
              {editingId === 'new' ? 'New Ayurvedic Recipe' : `Edit: ${form.title}`}
            </h3>
            <button type="button" onClick={() => setEditingId(null)} style={{ background: 'none', border: 'none' }}>
              <X size={20} />
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.85rem',
              marginBottom: '0.9rem',
            }}
          >
            <div>
              <label style={labelStyle}>Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Prep Time</label>
              <input
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Ayurvedic Benefit Tag</label>
              <input
                value={form.dosha}
                onChange={(e) => setForm({ ...form, dosha: e.target.value })}
                style={inputStyle}
              />
            </div>
          </div>

          <div style={{ marginBottom: '0.9rem', display: 'grid', gap: '0.5rem' }}>
            <ImageUploadField
              label="Recipe Image (Upload from Device)"
              value={form.image}
              onChange={(url) => setForm({ ...form, image: url })}
              folder="recipes"
              defaultValue="/images/a2-gir-ghee.jpg"
              notify={notify}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.72rem', color: 'var(--ink-500)', fontWeight: 600 }}>Or preset:</span>
              {IMAGE_PRESETS.slice(0, 5).map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setForm({ ...form, image: preset.url })}
                  style={{
                    padding: '0.22rem 0.6rem',
                    borderRadius: '999px',
                    border: form.image === preset.url ? '1.5px solid var(--forest-800)' : '1px solid var(--border-warm)',
                    background: form.image === preset.url ? 'var(--bg-parchment)' : '#fffdf8',
                    fontSize: '0.74rem',
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gap: '0.85rem', marginBottom: '1rem' }}>
            <div>
              <label style={labelStyle}>Health Benefit Summary *</label>
              <textarea
                required
                rows={2}
                value={form.benefit}
                onChange={(e) => setForm({ ...form, benefit: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Steps (One step per line)</label>
              <textarea
                rows={4}
                value={form.stepsText}
                onChange={(e) => setForm({ ...form, stepsText: e.target.value })}
                style={inputStyle}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600, fontSize: '0.86rem' }}>
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Visible on Website
            </label>
            <div style={{ display: 'flex', gap: '0.65rem' }}>
              <button type="button" onClick={() => setEditingId(null)} className="btn-outline">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary">
                <Save size={15} /> {saving ? 'Saving...' : 'Save Recipe'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div style={{ display: 'grid', gap: '0.9rem' }}>
        {recipes.map((r) => {
          const active = r.isActive !== false;
          return (
            <div
              key={r._id}
              style={{
                ...cardBox,
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
                opacity: active ? 1 : 0.65,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                <img
                  src={r.image}
                  alt={r.title}
                  style={{ width: '64px', height: '64px', borderRadius: '12px', objectFit: 'cover' }}
                />
                <div>
                  <strong style={{ color: 'var(--forest-800)' }}>{r.title}</strong>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>
                    {r.time} • {r.dosha} • {(r.steps || []).length} steps
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => handleToggle(r)}
                  style={{
                    background: 'var(--bg-parchment)',
                    border: '1px solid var(--border-warm)',
                    borderRadius: '10px',
                    padding: '0.45rem 0.7rem',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                  }}
                >
                  {active ? <Eye size={14} /> : <EyeOff size={14} />}
                  {active ? 'Live' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(r)}
                  style={{
                    background: '#e8eef5',
                    border: 'none',
                    color: '#1e4b7a',
                    borderRadius: '10px',
                    padding: '0.48rem 0.75rem',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                  }}
                >
                  <Pencil size={14} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(r)}
                  style={{
                    background: '#fdecec',
                    border: 'none',
                    color: '#9c2b2b',
                    borderRadius: '10px',
                    padding: '0.48rem 0.7rem',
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
