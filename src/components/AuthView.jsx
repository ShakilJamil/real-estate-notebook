import React, { useState } from 'react';
import { Building, LogIn, UserPlus, ShieldCheck, Smartphone, Loader2 } from 'lucide-react';
import { api, setAuthToken, setStoredPin } from '../utils/api.js';

export default function AuthView({ onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [form, setForm] = useState({
    display_name: '',
    identifier: '',
    phone: '',
    password: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      setStoredPin('');
      if (mode === 'register') {
        const res = await api.register({
          display_name: form.display_name,
          identifier: form.identifier,
          phone: form.phone || form.identifier,
          password: form.password,
        });
        setAuthToken(res.token);
        onAuthenticated();
      } else {
        const res = await api.login({
          identifier: form.identifier,
          password: form.password,
        });
        setAuthToken(res.token);
        onAuthenticated();
      }
    } catch (err) {
      setError(err.message || 'লগইন করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-logo">
            <Building size={28} />
          </div>
          <div>
            <h1>ভূমি ও প্রপার্টি নোটবুক</h1>
            <p>প্রত্যেক ব্যবহারকারীর নিজস্ব আলাদা ও নিরাপদ নোটবুক</p>
          </div>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            <LogIn size={16} /> লগইন করুন
          </button>
          <button
            type="button"
            className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            <UserPlus size={16} /> নতুন অ্যাকাউন্ট
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'register' && (
            <div className="form-field">
              <label className="field-label">আপনার নাম / প্রতিষ্ঠানের নাম *</label>
              <input
                type="text"
                required
                placeholder="যেমন: মোঃ করিম প্রপার্টিজ"
                value={form.display_name}
                onChange={(e) => setForm((f) => ({ ...f, display_name: e.target.value }))}
              />
            </div>
          )}

          <div className="form-field">
            <label className="field-label">মোবাইল নম্বর অথবা ইউজারনেম *</label>
            <input
              type="text"
              required
              autoComplete="username"
              placeholder="যেমন: 01711223344 অথবা karim"
              value={form.identifier}
              onChange={(e) => setForm((f) => ({ ...f, identifier: e.target.value }))}
            />
          </div>

          <div className="form-field">
            <label className="field-label">পাসওয়ার্ড *</label>
            <input
              type="password"
              required
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              placeholder="কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
          </div>

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="btn btn-primary full-width auth-submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 size={17} className="spin" /> অপেক্ষা করুন...
              </>
            ) : mode === 'register' ? (
              <>
                <UserPlus size={17} /> নতুন নোটবুক তৈরি করুন
              </>
            ) : (
              <>
                <LogIn size={17} /> আমার নোটবুকে প্রবেশ করুন
              </>
            )}
          </button>
        </form>

        <div className="auth-features">
          <div className="auth-feature-item">
            <ShieldCheck size={16} />
            <span>আপনার সব ক্রেতা, বিক্রেতা ও দলিলের তথ্য শুধু আপনার অ্যাকাউন্টেই থাকবে।</span>
          </div>
          <div className="auth-feature-item">
            <Smartphone size={16} />
            <span>মোবাইল ও ল্যাপটপে একই নম্বর ও পাসওয়ার্ড দিয়ে লগইন করলে ডাটা সিঙ্ক থাকবে।</span>
          </div>
        </div>
      </div>
    </div>
  );
}
