import { useRef, useState } from 'react';
import { Upload, Image as ImageIcon, RotateCcw } from 'lucide-react';
import { api } from '../api/client';
import { labelStyle } from './adminStyles';

export default function ImageUploadField({
  label,
  value,
  onChange,
  folder = 'site',
  defaultValue = '',
  helperText = 'JPG, PNG, WebP, GIF (max 10 MB)',
  notify,
  previewWidth = 84,
  previewHeight = 64,
  objectFit = 'cover',
}) {
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.uploadMedia(file, folder);
      if (res?.url) {
        onChange(res.url);
        notify?.('Image uploaded from your device');
      }
    } catch (err) {
      notify?.(err.message || 'Image upload failed', true);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div style={{ display: 'grid', gap: '0.4rem' }}>
      <label style={{ ...labelStyle, margin: 0 }}>{label}</label>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.85rem',
          padding: '0.75rem',
          borderRadius: '14px',
          border: '1.5px dashed var(--border-warm)',
          background: 'var(--bg-ivory)',
        }}
      >
        <div
          style={{
            width: `${previewWidth}px`,
            height: `${previewHeight}px`,
            borderRadius: '10px',
            overflow: 'hidden',
            border: '1px solid var(--border-warm)',
            background: '#fffdf8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {value ? (
            <img
              src={value}
              alt={label}
              style={{ width: '100%', height: '100%', objectFit }}
            />
          ) : (
            <ImageIcon size={22} color="#9e9586" />
          )}
        </div>

        <div style={{ flex: '1 1 180px', display: 'grid', gap: '0.35rem' }}>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => handleFile(e.target.files?.[0])}
            style={{ display: 'none' }}
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="btn-outline"
              style={{ padding: '0.42rem 0.85rem', fontSize: '0.78rem' }}
            >
              <Upload size={14} />
              {uploading ? 'Uploading...' : 'Upload from Device'}
            </button>
            {defaultValue && value !== defaultValue && (
              <button
                type="button"
                onClick={() => onChange(defaultValue)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.28rem',
                  padding: '0.38rem 0.7rem',
                  borderRadius: '999px',
                  border: '1px solid var(--border-warm)',
                  background: '#fffdf8',
                  color: 'var(--ink-700)',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                }}
              >
                <RotateCcw size={12} /> Reset Default
              </button>
            )}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--ink-500)', wordBreak: 'break-all' }}>
            {value ? <code>{value}</code> : helperText}
          </div>
        </div>
      </div>
    </div>
  );
}
