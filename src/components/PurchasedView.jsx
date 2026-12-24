import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  MapPin,
  FileText,
  Home,
  Edit3,
  Trash2,
  SlidersHorizontal,
  Image as ImageIcon,
  Landmark,
  X,
  RotateCcw,
} from 'lucide-react';
import { BD_DISTRICTS, POPULAR_AREAS_BY_DISTRICT } from '../data/districts.js';
import {
  formatBDT,
  formatBDTShort,
  toBanglaDigits,
} from '../utils/formatters.js';
import {
  searchAndRank,
  getPurchasedWeightedFields,
  normalizeSearchText,
} from '../utils/search.js';
import { MultiPhotoPicker } from './PhotoPicker.jsx';

export function PurchasedFormModal({ initial, onClose, onSave }) {
  const [form, setForm] = useState({
    title: initial?.title || '',
    property_type: initial?.property_type || 'জমি',
    district: initial?.district || 'ঢাকা',
    area: initial?.area || '',
    address: initial?.address || '',
    house_number: initial?.house_number || '',
    deed_number: initial?.deed_number || '',
    khatian_dag: initial?.khatian_dag || '',
    purchase_date: initial?.purchase_date || '',
    purchase_price: initial?.purchase_price ? String(initial.purchase_price) : '',
    property_size: initial?.property_size || '',
    photos: initial?.photos || [],
    notes: initial?.notes || '',
  });
  const [saving, setSaving] = useState(false);

  const areaSuggestions = POPULAR_AREAS_BY_DISTRICT[form.district] || [];

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.district.trim() || !form.area.trim() || !form.deed_number.trim()) {
      alert('অনুগ্রহ করে জেলা, এলাকা এবং দলিল নম্বর অবশ্যই লিখুন।');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        ...form,
        purchase_price: Number(form.purchase_price) || 0,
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
          <h3>{initial ? 'ক্রয়কৃত সম্পত্তির তথ্য আপডেট' : 'নতুন ক্রয়কৃত জমি / ফ্ল্যাট যোগ করুন'}</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body form-grid">
            <div className="form-full">
              <MultiPhotoPicker
                label="জমি বা ফ্ল্যাটের ছবি"
                values={form.photos}
                onChange={(photos) => setForm((f) => ({ ...f, photos }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">সম্পত্তির ধরন *</label>
              <select
                value={form.property_type}
                onChange={(e) => setForm((f) => ({ ...f, property_type: e.target.value }))}
              >
                <option value="জমি">জমি</option>
                <option value="ফ্ল্যাট">ফ্ল্যাট</option>
              </select>
            </div>

            <div className="form-field">
              <label className="field-label">শিরোনাম (সহজে চেনার নাম)</label>
              <input
                type="text"
                placeholder="যেমন: মিরপুর-১২ আবাসিক ফ্ল্যাট"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">জেলা (District) *</label>
              <select
                required
                value={form.district}
                onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
              >
                {BD_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="field-label">এলাকা / মহল্লা (Area) *</label>
              <input
                type="text"
                required
                list="purchased-area-suggestions"
                placeholder="যেমন: উত্তরা, মিরপুর-১২, পূবাইল"
                value={form.area}
                onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
              />
              <datalist id="purchased-area-suggestions">
                {areaSuggestions.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </div>

            <div className="form-field">
              <label className="field-label">বাড়ি / হোল্ডিং / প্লট নম্বর</label>
              <input
                type="text"
                placeholder="যেমন: বাড়ি-১৮/এ বা প্লট-৭৪"
                value={form.house_number}
                onChange={(e) => setForm((f) => ({ ...f, house_number: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">দলিল নম্বর (Deed Number) *</label>
              <input
                type="text"
                required
                placeholder="যেমন: দলিল নং-৪৮২৯/২০২৩"
                value={form.deed_number}
                onChange={(e) => setForm((f) => ({ ...f, deed_number: e.target.value }))}
              />
            </div>

            <div className="form-field form-full">
              <label className="field-label">বিস্তারিত ঠিকানা (Address)</label>
              <input
                type="text"
                placeholder="রোড, সেক্টর, ব্লক, গ্রাম/মৌজা..."
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">খতিয়ান ও দাগ নম্বর (ঐচ্ছিক)</label>
              <input
                type="text"
                placeholder="যেমন: আরএস খতিয়ান-৪১২, দাগ-৯০৮"
                value={form.khatian_dag}
                onChange={(e) => setForm((f) => ({ ...f, khatian_dag: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">জমি / ফ্ল্যাটের পরিমাণ</label>
              <input
                type="text"
                placeholder="যেমন: ৫ কাঠা বা ১২৮০ বর্গফুট"
                value={form.property_size}
                onChange={(e) => setForm((f) => ({ ...f, property_size: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">ক্রয় মূল্য (টাকা)</label>
              <input
                type="number"
                min="0"
                placeholder="যেমন: 6800000"
                value={form.purchase_price}
                onChange={(e) => setForm((f) => ({ ...f, purchase_price: e.target.value }))}
              />
              {Number(form.purchase_price) > 0 && (
                <small className="helper-hint">{formatBDTShort(form.purchase_price)}</small>
              )}
            </div>

            <div className="form-field">
              <label className="field-label">ক্রয়ের তারিখ</label>
              <input
                type="date"
                value={form.purchase_date}
                onChange={(e) => setForm((f) => ({ ...f, purchase_date: e.target.value }))}
              />
            </div>

            <div className="form-field form-full">
              <label className="field-label">নোট (দলিল কোথায় রাখা আছে / সাব-রেজিস্ট্রি অফিস)</label>
              <textarea
                rows={3}
                placeholder="কোন সাব-রেজিস্ট্রি অফিস, দলিলের ফাইল অবস্থান, খাজনা/নামজারি তথ্য..."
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
              {saving ? 'সংরক্ষণ হচ্ছে...' : initial ? 'আপডেট করুন' : 'সম্পত্তি সংরক্ষণ করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function PurchasedView({
  purchased,
  selectedDistrict,
  onSelectDistrict,
  onAdd,
  onEdit,
  onDelete,
  onView,
}) {
  const [query, setQuery] = useState('');
  const [selectedArea, setSelectedArea] = useState('');
  const [typeFilter, setTypeFilter] = useState('সব');
  const [deedFilter, setDeedFilter] = useState('');
  const [houseFilter, setHouseFilter] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  // District counts
  const districtCounts = useMemo(() => {
    const map = {};
    for (const p of purchased) {
      const d = p.district || 'অন্যান্য';
      map[d] = (map[d] || 0) + 1;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [purchased]);

  // Area counts inside the selected district
  const areaCounts = useMemo(() => {
    if (!selectedDistrict) return [];
    const map = {};
    for (const p of purchased) {
      if (p.district === selectedDistrict && p.area) {
        map[p.area] = (map[p.area] || 0) + 1;
      }
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [purchased, selectedDistrict]);

  function handleDistrictClick(district) {
    onSelectDistrict(district);
    setSelectedArea('');
  }

  function resetAllFilters() {
    setQuery('');
    onSelectDistrict('');
    setSelectedArea('');
    setTypeFilter('সব');
    setDeedFilter('');
    setHouseFilter('');
  }

  const filtered = useMemo(() => {
    const normDeed = normalizeSearchText(deedFilter);
    const normHouse = normalizeSearchText(houseFilter);

    const base = purchased.filter((p) => {
      if (selectedDistrict && p.district !== selectedDistrict) return false;
      if (selectedArea && p.area !== selectedArea) return false;
      if (typeFilter !== 'সব' && p.property_type !== typeFilter) return false;
      if (normDeed && !normalizeSearchText(p.deed_number).includes(normDeed)) return false;
      if (normHouse && !normalizeSearchText(p.house_number).includes(normHouse)) return false;
      return true;
    });

    return searchAndRank(base, query, getPurchasedWeightedFields);
  }, [purchased, selectedDistrict, selectedArea, typeFilter, deedFilter, houseFilter, query]);

  const hasActiveFilters =
    query || selectedDistrict || selectedArea || typeFilter !== 'সব' || deedFilter || houseFilter;

  return (
    <div className="section-view">
      <div className="section-header">
        <div>
          <h2>আমার ক্রয়কৃত জমি ও ফ্ল্যাট (দলিল নোটবুক)</h2>
          <p>জেলা ও এলাকা অনুযায়ী নিজের সব জমি/ফ্ল্যাট এবং দলিল নম্বর মুহূর্তেই খুঁজে বের করুন</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          <Plus size={18} /> নতুন সম্পত্তি যোগ
        </button>
      </div>

      {/* District -> Area Hierarchy Selector */}
      <div className="district-navigator">
        <div className="navigator-row">
          <span className="nav-label"><MapPin size={15} /> জেলা নির্বাচন করুন:</span>
          <div className="district-pills">
            <button
              type="button"
              className={`district-pill ${!selectedDistrict ? 'active' : ''}`}
              onClick={() => handleDistrictClick('')}
            >
              সব জেলা ({toBanglaDigits(purchased.length)})
            </button>
            {districtCounts.map(([dist, count]) => (
              <button
                type="button"
                key={dist}
                className={`district-pill ${selectedDistrict === dist ? 'active' : ''}`}
                onClick={() => handleDistrictClick(dist)}
              >
                {dist} ({toBanglaDigits(count)})
              </button>
            ))}
          </div>
        </div>

        {selectedDistrict && areaCounts.length > 0 && (
          <div className="navigator-row area-subrow">
            <span className="nav-label">{selectedDistrict} জেলার এলাকা:</span>
            <div className="district-pills">
              <button
                type="button"
                className={`area-pill ${!selectedArea ? 'active' : ''}`}
                onClick={() => setSelectedArea('')}
              >
                সব এলাকা
              </button>
              {areaCounts.map(([area, count]) => (
                <button
                  type="button"
                  key={area}
                  className={`area-pill ${selectedArea === area ? 'active' : ''}`}
                  onClick={() => setSelectedArea(area)}
                >
                  {area} ({toBanglaDigits(count)})
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Advanced Search Bar */}
      <div className="filter-bar advanced-bar">
        <div className="search-row-top">
          <div className="search-input-wrap">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="দলিল নম্বর, বাড়ি/প্লট নম্বর, এলাকা, ঠিকানা, খতিয়ান বা যেকোনো শব্দ লিখুন..."
            />
            {query && (
              <button type="button" className="clear-input" onClick={() => setQuery('')}>
                <X size={16} />
              </button>
            )}
          </div>

          <button
            type="button"
            className={`btn btn-secondary adv-toggle ${showAdvanced ? 'active' : ''}`}
            onClick={() => setShowAdvanced((v) => !v)}
          >
            <SlidersHorizontal size={16} /> উন্নত সার্চ
          </button>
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

          {hasActiveFilters && (
            <button type="button" className="reset-btn" onClick={resetAllFilters}>
              <RotateCcw size={14} /> সব ফিল্টার রিসেট
            </button>
          )}
        </div>

        {showAdvanced && (
          <div className="advanced-fields-panel">
            <div className="form-field">
              <label className="field-label">দলিল নম্বর দিয়ে খুঁজুন</label>
              <input
                type="text"
                placeholder="যেমন: ৪৮২৯ বা 4829"
                value={deedFilter}
                onChange={(e) => setDeedFilter(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label className="field-label">বাড়ি / প্লট / হোল্ডিং নম্বর দিয়ে খুঁজুন</label>
              <input
                type="text"
                placeholder="যেমন: বাড়ি-১৮ বা প্লট-৭৪"
                value={houseFilter}
                onChange={(e) => setHouseFilter(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label className="field-label">সরাসরি জেলা ড্রপডাউন</label>
              <select
                value={selectedDistrict}
                onChange={(e) => handleDistrictClick(e.target.value)}
              >
                <option value="">সব জেলা</option>
                {BD_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      <div className="result-summary">
        পাওয়া গেছে: <strong>{toBanglaDigits(filtered.length)} টি ক্রয়কৃত সম্পত্তি</strong>
        {selectedDistrict ? ` (${selectedDistrict}${selectedArea ? ` • ${selectedArea}` : ''})` : ''}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <Landmark size={40} />
          <h4>{purchased.length === 0 ? 'এখনো কোনো ক্রয়কৃত সম্পত্তি যোগ করা হয়নি' : 'কোনো ক্রয়কৃত সম্পত্তি পাওয়া যায়নি'}</h4>
          <p>{purchased.length === 0 ? 'আপনার ক্রয়কৃত জমি বা ফ্ল্যাট দলিল নম্বরসহ যোগ করুন।' : 'অন্য জেলা/এলাকা নির্বাচন করুন অথবা নতুন সম্পত্তি যোগ করুন।'}</p>
          <button type="button" className="btn btn-primary empty-cta-btn" onClick={onAdd}>
            <Plus size={18} /> নতুন সম্পত্তি যোগ করুন
          </button>
        </div>
      ) : (
        <div className="cards-grid">
          {filtered.map(({ item: p }) => {
            const cover = p.photos?.[0];
            return (
              <article key={p.id} className="entity-card purchased-card">
                <div className="property-cover" onClick={() => onView('purchased', p)}>
                  {cover ? (
                    <img src={cover} alt={p.title || p.area} />
                  ) : (
                    <div className="cover-placeholder purchased">
                      <ImageIcon size={28} />
                      <span>{p.property_type}</span>
                    </div>
                  )}
                  <span className="cover-type-badge">{p.property_type}</span>
                  {p.photos?.length > 1 && (
                    <span className="cover-count-badge">
                      +{toBanglaDigits(p.photos.length)} ছবি
                    </span>
                  )}
                </div>

                <div className="card-info-rows" onClick={() => onView('purchased', p)}>
                  {/* Prominent Deed Number Banner */}
                  <div className="deed-banner">
                    <FileText size={16} />
                    <div>
                      <small>প্রয়োজনীয় দলিল নম্বর</small>
                      <strong>{p.deed_number}</strong>
                    </div>
                  </div>

                  <h4 className="purchased-title">
                    {p.title || `${p.area} ${p.property_type}`}
                  </h4>

                  <div className="info-line">
                    <MapPin size={15} />
                    <span>
                      <strong>{p.district}</strong> — {p.area}
                    </span>
                  </div>

                  {p.house_number && (
                    <div className="info-line">
                      <Home size={15} />
                      <span>
                        বাড়ি / প্লট নং: <strong>{p.house_number}</strong>
                      </span>
                    </div>
                  )}

                  {p.address && <p className="address-line">{p.address}</p>}
                  {p.khatian_dag && (
                    <p className="khatian-line">{p.khatian_dag}</p>
                  )}
                  {p.notes && <p className="note-preview">{p.notes}</p>}
                </div>

                <div className="card-actions-bar">
                  <button
                    type="button"
                    className="mini-action view-btn"
                    onClick={() => onView('purchased', p)}
                  >
                    বিস্তারিত ও ছবি দেখুন
                  </button>
                  <div className="crud-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="এডিট"
                      onClick={() => onEdit('purchased', p)}
                    >
                      <Edit3 size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="মুছুন"
                      onClick={() => onDelete('purchased', p)}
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
