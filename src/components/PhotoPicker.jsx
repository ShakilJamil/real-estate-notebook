import React, { useRef, useState } from 'react';
import { Camera, X, Plus, Loader2 } from 'lucide-react';
import { compressImageFile } from '../utils/formatters.js';

export function SinglePhotoPicker({ label, value, onChange }) {
  const inputRef = useRef(null);
  const [loading, setLoading] = useState(false);

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const compressed = await compressImageFile(file);
      onChange(compressed);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  }

  return (
    <div className="photo-picker">
      <label className="field-label">{label}</label>
      <div className="single-photo-box">
        {value ? (
          <div className="photo-preview-wrap">
            <img src={value} alt={label} className="photo-preview-img" />
            <button
              type="button"
              className="photo-remove-btn"
              onClick={() => onChange('')}
              title="ছবি সরান"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="photo-upload-trigger"
            onClick={() => inputRef.current?.click()}
            disabled={loading}
          >
            {loading ? <Loader2 size={20} className="spin" /> : <Camera size={20} />}
            <span>{loading ? 'প্রসেস হচ্ছে...' : 'ছবি যুক্ত করুন'}</span>
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={handleFile}
          hidden
        />
      </div>
    </div>
  );
}

export function MultiPhotoPicker({ label, values = [], onChange, maxPhotos = 6 }) {
  const inputRef = useRef(null);
  const [loading, setLoading] = useState(false);

  async function handleFiles(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const remaining = maxPhotos - values.length;
    const selected = files.slice(0, Math.max(0, remaining));
    if (!selected.length) return;

    setLoading(true);
    try {
      const compressedList = await Promise.all(selected.map((f) => compressImageFile(f)));
      onChange([...values, ...compressedList]);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  }

  function removeAt(idx) {
    onChange(values.filter((_, i) => i !== idx));
  }

  return (
    <div className="photo-picker">
      <label className="field-label">{label} ({values.length}/{maxPhotos})</label>
      <div className="multi-photo-grid">
        {values.map((src, idx) => (
          <div key={idx} className="photo-preview-wrap">
            <img src={src} alt={`${label} ${idx + 1}`} className="photo-preview-img" />
            <button
              type="button"
              className="photo-remove-btn"
              onClick={() => removeAt(idx)}
              title="ছবি সরান"
            >
              <X size={14} />
            </button>
          </div>
        ))}
        {values.length < maxPhotos && (
          <button
            type="button"
            className="photo-upload-trigger multi"
            onClick={() => inputRef.current?.click()}
            disabled={loading}
          >
            {loading ? <Loader2 size={20} className="spin" /> : <Plus size={20} />}
            <span>{loading ? 'অপেক্ষা...' : 'ছবি যোগ'}</span>
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFiles}
          hidden
        />
      </div>
    </div>
  );
}
