import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Phone,
  MessageCircle,
  MapPin,
  Edit3,
  Trash2,
  User,
  Image as ImageIcon,
  Maximize2,
  X,
} from 'lucide-react';
import { BD_DISTRICTS, POPULAR_AREAS_BY_DISTRICT } from '../data/districts.js';
import {
  formatBDT,
  formatBDTShort,
  cleanPhoneForLink,
  getWhatsAppUrl,
  toBanglaDigits,
} from '../utils/formatters.js';
import { searchAndRank, getSellerWeightedFields } from '../utils/search.js';
import { SinglePhotoPicker, MultiPhotoPicker } from './PhotoPicker.jsx';

export function SellerFormModal({ initial, onClose, onSave }) {
  const [form, setForm] = useState({
    seller_name: initial?.seller_name || '',
    seller_phone: initial?.seller_phone || '',
    seller_address: initial?.seller_address || '',
    seller_photo_url: initial?.seller_photo_url || '',
    property_type: initial?.property_type || 'জমি',
    property_district: initial?.property_district || 'ঢাকা',
    property_area: initial?.property_area || '',
    property_address: initial?.property_address || '',
    property_photos: initial?.property_photos || [],
    asking_price: initial?.asking_price ? String(initial.asking_price) : '',
    property_size: initial?.property_size || '',
    notes: initial?.notes || '',
  });
  const [saving, setSaving] = useState(false);

  const areaSuggestions = POPULAR_AREAS_BY_DISTRICT[form.property_district] || [];

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.seller_name.trim() || !form.seller_phone.trim()) {
      alert('অনুগ্রহ করে বিক্রেতার নাম এবং মোবাইল নম্বর লিখুন।');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        ...form,
        asking_price: Number(form.asking_price) || 0,
      });
      onClose();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{initial ? 'বিক্রেতা ও সম্পত্তির তথ্য আপডেট' : 'নতুন বিক্রেতা যোগ করুন'}</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body form-grid">
            <div className="form-section-title form-full">বিক্রেতার তথ্য</div>

            <div className="form-full">
              <SinglePhotoPicker
                label="বিক্রেতার ছবি"
                value={form.seller_photo_url}
                onChange={(seller_photo_url) => setForm((f) => ({ ...f, seller_photo_url }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">বিক্রেতার নাম *</label>
              <input
                type="text"
                required
                placeholder="যেমন: হাজী আব্দুল করিম"
                value={form.seller_name}
                onChange={(e) => setForm((f) => ({ ...f, seller_name: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">বিক্রেতার মোবাইল নম্বর *</label>
              <input
                type="tel"
                required
                placeholder="যেমন: 01715-XXXXXX"
                value={form.seller_phone}
                onChange={(e) => setForm((f) => ({ ...f, seller_phone: e.target.value }))}
              />
            </div>

            <div className="form-field form-full">
              <label className="field-label">বিক্রেতার ঠিকানা</label>
              <input
                type="text"
                placeholder="বিক্রেতার নিজস্ব ঠিকানা"
                value={form.seller_address}
                onChange={(e) => setForm((f) => ({ ...f, seller_address: e.target.value }))}
              />
            </div>

            <div className="form-section-title form-full">বিক্রয়যোগ্য জমি / ফ্ল্যাটের তথ্য</div>

            <div className="form-full">
              <MultiPhotoPicker
                label="জমি বা ফ্ল্যাটের ছবি"
                values={form.property_photos}
                onChange={(property_photos) => setForm((f) => ({ ...f, property_photos }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">সম্পত্তির ধরন</label>
              <select
                value={form.property_type}
                onChange={(e) => setForm((f) => ({ ...f, property_type: e.target.value }))}
              >
                <option value="জমি">জমি</option>
                <option value="ফ্ল্যাট">ফ্ল্যাট</option>
              </select>
            </div>

            <div className="form-field">
              <label className="field-label">বিক্রয় মূল্য / দাম (টাকা)</label>
              <input
                type="number"
                min="0"
                placeholder="যেমন: 8200000"
                value={form.asking_price}
                onChange={(e) => setForm((f) => ({ ...f, asking_price: e.target.value }))}
              />
              {Number(form.asking_price) > 0 && (
                <small className="helper-hint">{formatBDTShort(form.asking_price)}</small>
              )}
            </div>

            <div className="form-field">
              <label className="field-label">জমি / ফ্ল্যাটের জেলা</label>
              <select
                value={form.property_district}
                onChange={(e) => setForm((f) => ({ ...f, property_district: e.target.value }))}
              >
                <option value="">জেলা নির্বাচন করুন</option>
                {BD_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="field-label">এলাকা</label>
              <input
                type="text"
                list="seller-area-suggestions"
                placeholder="যেমন: উত্তরা সেক্টর-১০, পূবাইল"
                value={form.property_area}
                onChange={(e) => setForm((f) => ({ ...f, property_area: e.target.value }))}
              />
              <datalist id="seller-area-suggestions">
                {areaSuggestions.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </div>

            <div className="form-field">
              <label className="field-label">জমি/ফ্ল্যাটের পরিমাণ (কাঠা/বর্গফুট)</label>
              <input
                type="text"
                placeholder="যেমন: ৫ কাঠা বা ১৫০০ বর্গফুট"
                value={form.property_size}
                onChange={(e) => setForm((f) => ({ ...f, property_size: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">জমি/ফ্ল্যাটের বিস্তারিত ঠিকানা</label>
              <input
                type="text"
                placeholder="রোড, প্লট, ব্লক, মৌজা..."
                value={form.property_address}
                onChange={(e) => setForm((f) => ({ ...f, property_address: e.target.value }))}
              />
            </div>

            <div className="form-field form-full">
              <label className="field-label">অতিরিক্ত নোট</label>
              <textarea
                rows={3}
                placeholder="কাগজপত্রের অবস্থা, রাস্তার প্রস্থ, দাম আলোচনা সাপেক্ষ কিনা..."
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              বাতিল
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'সংরক্ষণ হচ্ছে...' : initial ? 'আপডেট করুন' : 'বিক্রেতা সংরক্ষণ করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function SellersView({
  sellers,
  onAdd,
  onEdit,
  onDelete,
  onView,
}) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('সব');
  const [districtFilter, setDistrictFilter] = useState('');

  const availableDistricts = useMemo(() => {
    const set = new Set(sellers.map((s) => s.property_district).filter(Boolean));
    return Array.from(set);
  }, [sellers]);

  const filtered = useMemo(() => {
    const base = sellers.filter((s) => {
      if (typeFilter !== 'সব' && s.property_type !== typeFilter) return false;
      if (districtFilter && s.property_district !== districtFilter) return false;
      return true;
    });
    return searchAndRank(base, query, getSellerWeightedFields);
  }, [sellers, query, typeFilter, districtFilter]);

  return (
    <div className="section-view">
      <div className="section-header">
        <div>
          <h2>বিক্রেতা তালিকা (যারা জমি বা ফ্ল্যাট বিক্রি করতে চান)</h2>
          <p>বিক্রেতা ও জমি/ফ্ল্যাটের ছবি, দাম, ঠিকানা এবং এলাকা অনুযায়ী দ্রুত খুঁজুন</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          <Plus size={18} /> নতুন বিক্রেতা
        </button>
      </div>

      <div className="filter-bar">
        <div className="search-input-wrap">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="বিক্রেতার নাম, ফোন, জমি/ফ্ল্যাটের এলাকা, ঠিকানা বা দাম লিখুন..."
          />
          {query && (
            <button type="button" className="clear-input" onClick={() => setQuery('')}>
              <X size={16} />
            </button>
          )}
        </div>

        <div className="filter-controls">
          <div className="chip-group">
            {['সব', 'জমি', 'ফ্ল্যাট'].map((t) => (
              <button
                type="button"
                key={t}
                className={`filter-chip ${typeFilter === t ? 'active' : ''}`}
                onClick={() => setTypeFilter(t)}
              >
                {t}
              </button>
            ))}
          </div>

          <select
            className="filter-select"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
          >
            <option value="">সব জেলা</option>
            {availableDistricts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="result-summary">
        মোট পাওয়া গেছে: <strong>{toBanglaDigits(filtered.length)} টি বিক্রয়যোগ্য তথ্য</strong>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <ImageIcon size={40} />
          <h4>{sellers.length === 0 ? 'এখনো কোনো বিক্রেতা যোগ করা হয়নি' : 'কোনো বিক্রেতা পাওয়া যায়নি'}</h4>
          <p>{sellers.length === 0 ? 'আপনার প্রথম বিক্রেতা ও জমি/ফ্ল্যাটের তথ্য যোগ করুন।' : 'সার্চ পরিবর্তন করুন অথবা নতুন বিক্রেতা যোগ করুন।'}</p>
          <button type="button" className="btn btn-primary empty-cta-btn" onClick={onAdd}>
            <Plus size={18} /> নতুন বিক্রেতা যোগ করুন
          </button>
        </div>
      ) : (
        <div className="cards-grid">
          {filtered.map(({ item: s }) => {
            const cover = s.property_photos?.[0];
            return (
              <article key={s.id} className="entity-card seller-card">
                <div className="property-cover" onClick={() => onView('seller', s)}>
                  {cover ? (
                    <img src={cover} alt={s.property_area || s.property_type} />
                  ) : (
                    <div className="cover-placeholder">
                      <ImageIcon size={28} />
                      <span>{s.property_type}</span>
                    </div>
                  )}
                  <span className="cover-type-badge">{s.property_type}</span>
                  {s.property_photos?.length > 1 && (
                    <span className="cover-count-badge">
                      +{toBanglaDigits(s.property_photos.length)} ছবি
                    </span>
                  )}
                </div>

                <div className="card-info-rows" onClick={() => onView('seller', s)}>
                  <div className="price-banner">
                    <strong>{formatBDT(s.asking_price)}</strong>
                    <span>{formatBDTShort(s.asking_price)}</span>
                  </div>

                  <div className="info-line">
                    <MapPin size={15} />
                    <span>
                      <strong>
                        {s.property_district || 'জেলা উল্লেখ নেই'}
                        {s.property_area ? ` — ${s.property_area}` : ''}
                      </strong>
                    </span>
                  </div>
                  {s.property_address && <p className="address-line">{s.property_address}</p>}
                  {s.property_size && (
                    <div className="info-line">
                      <Maximize2 size={14} />
                      <span>পরিমাণ: <strong>{s.property_size}</strong></span>
                    </div>
                  )}

                  <div className="seller-strip">
                    <div className="mini-avatar-wrap">
                      {s.seller_photo_url ? (
                        <img src={s.seller_photo_url} alt={s.seller_name} className="mini-avatar" />
                      ) : (
                        <span className="mini-avatar placeholder"><User size={15} /></span>
                      )}
                      <div>
                        <strong>{s.seller_name}</strong>
                        <small>{toBanglaDigits(s.seller_phone)}</small>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="card-actions-bar">
                  <div className="contact-actions">
                    <a href={`tel:${cleanPhoneForLink(s.seller_phone)}`} className="mini-action call">
                      <Phone size={13} /> কল
                    </a>
                    <a
                      href={getWhatsAppUrl(s.seller_phone)}
                      target="_blank"
                      rel="noreferrer"
                      className="mini-action wa"
                    >
                      <MessageCircle size={13} /> WhatsApp
                    </a>
                  </div>
                  <div className="crud-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="এডিট"
                      onClick={() => onEdit('seller', s)}
                    >
                      <Edit3 size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="মুছুন"
                      onClick={() => onDelete('seller', s)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
