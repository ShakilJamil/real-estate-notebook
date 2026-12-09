import React, { useRef, useState } from 'react';
import {
  X,
  Database,
  Download,
  Upload,
  Lock,
  Sparkles,
  Trash2,
  CheckCircle2,
  Smartphone,
} from 'lucide-react';
import { api, setStoredPin } from '../utils/api.js';

export default function SettingsModal({
  settings,
  canInstall,
  onInstallApp,
  onClose,
  onSettingsUpdated,
  onDataReplaced,
}) {
  const [form, setForm] = useState({
    app_title: settings.app_title || 'ভূমি ও প্রপার্টি নোটবুক',
    app_subtitle: settings.app_subtitle || '',
    owner_name: settings.owner_name || '',
    owner_phone: settings.owner_phone || '',
    pin_code: '',
    clear_pin: false,
  });
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const restoreRef = useRef(null);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    try {
      const updated = await api.updateSettings(form);
      if (form.clear_pin) {
        setStoredPin('');
      } else if (form.pin_code) {
        setStoredPin(form.pin_code);
      }
      onSettingsUpdated(updated);
      setStatusMsg('সেটিংস সফলভাবে সংরক্ষণ হয়েছে!');
      setForm((f) => ({ ...f, pin_code: '', clear_pin: false }));
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleRestoreFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const data = await api.restoreBackup(json);
      onDataReplaced(data);
      setStatusMsg('ব্যাকআপ ডাটা সফলভাবে যুক্ত হয়েছে!');
    } catch (err) {
      alert(err.message || 'ব্যাকআপ ফাইল পড়া যায়নি।');
    } finally {
      e.target.value = '';
    }
  }

  async function handleDemo(action) {
    try {
      const data = action === 'load' ? await api.loadDemo() : await api.clearDemo();
      onDataReplaced(data);
      setStatusMsg(action === 'load' ? 'ডেমো ডাটা লোড হয়েছে।' : 'ডেমো ডাটা মুছে ফেলা হয়েছে।');
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>সেটিংস, ব্র্যান্ডিং ও ডাটাবেজ ব্যাকআপ</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="storage-info-banner">
            <Database size={20} />
            <div>
              <strong>সেন্ট্রাল ডাটাবেজ স্টোরেজ সক্রিয় (SQLite + ছবি স্টোরেজ)</strong>
              <p>
                আপনি মোবাইল এবং ল্যাপটপ উভয় ডিভাইস থেকে একই লিংকে লগইন করে তাৎক্ষণিক সব ছবি, ক্রেতা-বিক্রেতা ও দলিলের তথ্য সিঙ্ক অবস্থায় পাবেন।
              </p>
            </div>
          </div>

          {statusMsg && (
            <div className="status-toast">
              <CheckCircle2 size={16} /> {statusMsg}
            </div>
          )}

          <form onSubmit={handleSave} className="form-grid">
            <div className="form-section-title form-full">হোয়াইট-লেবেল ব্র্যান্ডিং (গ্রাহকের নামে সেট করুন)</div>

            <div className="form-field">
              <label className="field-label">সাইটের নাম / শিরোনাম</label>
              <input
                type="text"
                value={form.app_title}
                onChange={(e) => setForm((f) => ({ ...f, app_title: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">উপ-শিরোনাম</label>
              <input
                type="text"
                value={form.app_subtitle}
                onChange={(e) => setForm((f) => ({ ...f, app_subtitle: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">মালিক / এজেন্সির নাম</label>
              <input
                type="text"
                value={form.owner_name}
                onChange={(e) => setForm((f) => ({ ...f, owner_name: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="field-label">যোগাযোগের মোবাইল নম্বর</label>
              <input
                type="text"
                value={form.owner_phone}
                onChange={(e) => setForm((f) => ({ ...f, owner_phone: e.target.value }))}
              />
            </div>

            <div className="form-section-title form-full">
              <Lock size={14} className="inline-icon" /> নিরাপত্তা পিন লক (ঐচ্ছিক)
            </div>

            <div className="form-field">
              <label className="field-label">
                {settings.has_pin ? 'নতুন পিন কোড (পরিবর্তন করতে চাইলে)' : 'পিন কোড সেট করুন (৪-৬ সংখ্যা)'}
              </label>
              <input
                type="password"
                inputMode="numeric"
                placeholder={settings.has_pin ? 'নতুন পিন লিখুন' : 'খালি রাখলে কোনো পিন লাগবে না'}
                value={form.pin_code}
                onChange={(e) => setForm((f) => ({ ...f, pin_code: e.target.value, clear_pin: false }))}
              />
            </div>

            {settings.has_pin && (
              <div className="form-field checkbox-align">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={form.clear_pin}
                    onChange={(e) => setForm((f) => ({ ...f, clear_pin: e.target.checked, pin_code: '' }))}
                  />
                  পিন লক বন্ধ করুন
                </label>
              </div>
            )}

            <div className="form-full">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'সংরক্ষণ হচ্ছে...' : 'ব্র্যান্ডিং ও সেটিংস সেভ করুন'}
              </button>
            </div>
          </form>

          <hr className="divider" />

          <div className="backup-section">
            <h4>ব্যাকআপ ও ডেমো ডাটা নিয়ন্ত্রণ</h4>
            <div className="backup-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => api.downloadBackup()}
              >
                <Download size={16} /> সম্পূর্ণ ব্যাকআপ ডাউনলোড (.json)
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => restoreRef.current?.click()}
              >
                <Upload size={16} /> ব্যাকআপ রিস্টোর করুন
              </button>
              <input
                ref={restoreRef}
                type="file"
                accept="application/json"
                onChange={handleRestoreFile}
                hidden
              />

              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleDemo('load')}
              >
                <Sparkles size={16} /> ডেমো ডাটা যোগ
              </button>

              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => handleDemo('clear')}
              >
                <Trash2 size={16} /> শুধু ডেমো ডাটা মুছুন
              </button>
            </div>
          </div>

          <hr className="divider" />

          <div className="install-guide-section">
            <h4><Smartphone size={16} className="inline-icon" /> মোবাইল ও ল্যাপটপে অ্যাপ হিসেবে ইনস্টল করুন</h4>
            {canInstall && (
              <button
                type="button"
                className="btn btn-primary"
                style={{ marginBottom: '10px' }}
                onClick={onInstallApp}
              >
                <Smartphone size={16} /> এখনই ডিভাইসে ইনস্টল করুন
              </button>
            )}
            <ul className="install-steps">
              <li><strong>Android (Chrome):</strong> ব্রাউজারের মেনু (⋮) থেকে <em>"Add to Home screen"</em> বা <em>"Install app"</em> চাপুন।</li>
              <li><strong>iPhone (Safari):</strong> নিচের Share আইকনে ট্যাপ করে <em>"Add to Home Screen"</em> নির্বাচন করুন।</li>
              <li><strong>Laptop (Chrome / Edge):</strong> এড্রেস বারের ডানদিকের <em>Install (⊕)</em> আইকনে ক্লিক করুন।</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
