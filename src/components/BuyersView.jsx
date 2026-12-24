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
  Wallet,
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
import { searchAndRank, getBuyerWeightedFields } from '../utils/search.js';
import { SinglePhotoPicker } from './PhotoPicker.jsx';

export function BuyerFormModal({ initial, onClose, onSave }) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    phone: initial?.phone || '',
    address: initial?.address || '',
    property_type: initial?.property_type || 'জমি',
    preferred_district: initial?.preferred_district || 'ঢাকা',
    preferred_area: initial?.preferred_area || '',
    budget: initial?.budget ? String(initial.budget) : '',
    photo_url: initial?.photo_url || '',
    notes: initial?.notes || '',
  });
  const [saving, setSaving] = useState(false);

  const areaSuggestions = POPULAR_AREAS_BY_DISTRICT[form.preferred_district] || [];

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim()) {
      alert('অনুগ্রহ করে ক্রেতার নাম এবং মোবাইল নম্বর লিখুন।');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        ...form,
        budget: Number(form.budget) || 0,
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
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{initial ? 'ক্রেতার তথ্য আপডেট করুন' : 'নতুন ক্রেতা যোগ করুন'}</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body form-grid">
            <div className="form-full">
              <SinglePhotoPicker
                label="ক্রেতার ছবি"
                value={form.photo_url}
                onChange={(photo_url) => setForm((f) => ({ ...f, photo_url }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">ক্রেতার নাম *</label>
              <input
                type="text"
                required
                placeholder="যেমন: মোঃ রফিকুল ইসলাম"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">মোবাইল নম্বর *</label>
              <input
                type="tel"
                required
                placeholder="যেমন: 01711-XXXXXX"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">কী কিনতে চান?</label>
              <select
                value={form.property_type}
                onChange={(e) => setForm((f) => ({ ...f, property_type: e.target.value }))}
              >
                <option value="জমি">জমি</option>
                <option value="ফ্ল্যাট">ফ্ল্যাট</option>
                <option value="জমি ও ফ্ল্যাট">জমি ও ফ্ল্যাট (উভয়)</option>
              </select>
            </div>

            <div className="form-field">
              <label className="field-label">সম্ভাব্য বাজেট (টাকা)</label>
              <input
                type="number"
                min="0"
                placeholder="যেমন: 5000000"
                value={form.budget}
                onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value }))}
              />
              {Number(form.budget) > 0 && (
                <small className="helper-hint">{formatBDTShort(form.budget)}</small>
              )}
            </div>

            <div className="form-field">
              <label className="field-label">পছন্দের জেলা</label>
              <select
                value={form.preferred_district}
                onChange={(e) => setForm((f) => ({ ...f, preferred_district: e.target.value }))}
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
              <label className="field-label">পছন্দের এলাকা</label>
              <input
                type="text"
                list="buyer-area-suggestions"
                placeholder="যেমন: উত্তরা, মিরপুর, পূবাইল"
                value={form.preferred_area}
                onChange={(e) => setForm((f) => ({ ...f, preferred_area: e.target.value }))}
              />
              <datalist id="buyer-area-suggestions">
                {areaSuggestions.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </div>

            <div className="form-field form-full">
              <label className="field-label">ক্রেতার বর্তমান ঠিকানা</label>
              <input
                type="text"
                placeholder="বাড়ি/রোড/এলাকা/জেলা"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              />
            </div>

            <div className="form-field form-full">
              <label className="field-label">অতিরিক্ত নোট</label>
              <textarea
                rows={3}
                placeholder="কত কাঠা/বর্গফুট লাগবে, কোন ফ্লোর পছন্দ ইত্যাদি..."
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
              {saving ? 'সংরক্ষণ হচ্ছে...' : initial ? 'আপডেট করুন' : 'ক্রেতা সংরক্ষণ করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function BuyersView({
  buyers,
  onAdd,
  onEdit,
  onDelete,
  onView,
}) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('সব');
  const [districtFilter, setDistrictFilter] = useState('');

  const availableDistricts = useMemo(() => {
    const set = new Set(buyers.map((b) => b.preferred_district).filter(Boolean));
    return Array.from(set);
  }, [buyers]);

  const filtered = useMemo(() => {
    const base = buyers.filter((b) => {
      if (typeFilter !== 'সব' && b.property_type !== typeFilter) return false;
      if (districtFilter && b.preferred_district !== districtFilter) return false;
      return true;
    });
    return searchAndRank(base, query, getBuyerWeightedFields);
  }, [buyers, query, typeFilter, districtFilter]);

  return (
    <div className="section-view">
      <div className="section-header">
        <div>
          <h2>ক্রেতা তালিকা (যারা জমি বা ফ্ল্যাট কিনতে চান)</h2>
          <p>যেকোনো শব্দ, অক্ষর, মোবাইল নম্বর বা এলাকা লিখে সাথে সাথে ক্রেতা খুঁজুন</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          <Plus size={18} /> নতুন ক্রেতা
        </button>
      </div>

      {/* Search & Filters */}
      <div className="filter-bar">
        <div className="search-input-wrap">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ক্রেতার নাম, ফোন, পছন্দের এলাকা, বাজেট বা যেকোনো অক্ষর লিখুন..."
          />
          {query && (
            <button type="button" className="clear-input" onClick={() => setQuery('')}>
              <X size={16} />
            </button>
          )}
        </div>

        <div className="filter-controls">
          <div className="chip-group">
            {['সব', 'জমি', 'ফ্ল্যাট', 'জমি ও ফ্ল্যাট'].map((t) => (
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
            <option value="">সব পছন্দের জেলা</option>
            {availableDistricts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="result-summary">
        মোট পাওয়া গেছে: <strong>{toBanglaDigits(filtered.length)} জন ক্রেতা</strong>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <User size={40} />
          <h4>{buyers.length === 0 ? 'এখনো কোনো ক্রেতা যোগ করা হয়নি' : 'কোনো ক্রেতা পাওয়া যায়নি'}</h4>
          <p>{buyers.length === 0 ? 'আপনার প্রথম ক্রেতার তথ্য যোগ করে নোটবুক শুরু করুন।' : 'সার্চ পরিবর্তন করুন অথবা নতুন ক্রেতা যোগ করুন।'}</p>
          <button type="button" className="btn btn-primary empty-cta-btn" onClick={onAdd}>
            <Plus size={18} /> নতুন ক্রেতা যোগ করুন
          </button>
        </div>
      ) : (
        <div className="cards-grid">
          {filtered.map(({ item: b }) => (
            <article key={b.id} className="entity-card buyer-card">
              <div className="card-top-row" onClick={() => onView('buyer', b)}>
                <div className="avatar-box">
                  {b.photo_url ? (
                    <img src={b.photo_url} alt={b.name} />
                  ) : (
                    <User size={24} />
                  )}
                </div>
                <div className="card-title-block">
                  <span className="pill-badge pill-buyer">{b.property_type}</span>
                  <h4>{b.name}</h4>
                  <span className="phone-text">{toBanglaDigits(b.phone)}</span>
                </div>
              </div>

              <div className="card-info-rows" onClick={() => onView('buyer', b)}>
                <div className="info-line">
                  <MapPin size={15} />
                  <span>
                    পছন্দের এলাকা:{' '}
                    <strong>
                      {b.preferred_district || 'উল্লেখ নেই'}
                      {b.preferred_area ? `, ${b.preferred_area}` : ''}
                    </strong>
                  </span>
                </div>
                <div className="info-line budget-line">
                  <Wallet size={15} />
                  <span>
                    বাজেট: <strong>{formatBDT(b.budget)}</strong>{' '}
                    <small>({formatBDTShort(b.budget)})</small>
                  </span>
                </div>
                {b.address && <p className="address-line">ঠিকানা: {b.address}</p>}
                {b.notes && <p className="note-preview">{b.notes}</p>}
              </div>

              <div className="card-actions-bar">
                <div className="contact-actions">
                  <a href={`tel:${cleanPhoneForLink(b.phone)}`} className="mini-action call">
                    <Phone size={13} /> কল
                  </a>
                  <a
                    href={getWhatsAppUrl(b.phone)}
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
                    onClick={() => onEdit('buyer', b)}
                  >
                    <Edit3 size={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    title="মুছুন"
                    onClick={() => onDelete('buyer', b)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
