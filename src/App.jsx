import React, { useEffect, useState, useRef } from 'react';
import {
  LayoutDashboard,
  Users,
  Store,
  Landmark,
  Search,
  Settings,
  Lock,
  Building,
  X,
  Loader2,
  Smartphone,
} from 'lucide-react';
import { api, getStoredPin, setStoredPin } from './utils/api.js';
import { toBanglaDigits } from './utils/formatters.js';
import DashboardView from './components/DashboardView.jsx';
import BuyersView, { BuyerFormModal } from './components/BuyersView.jsx';
import SellersView, { SellerFormModal } from './components/SellersView.jsx';
import PurchasedView, { PurchasedFormModal } from './components/PurchasedView.jsx';
import GlobalSearchOverlay from './components/GlobalSearchOverlay.jsx';
import DetailModal from './components/DetailModal.jsx';
import SettingsModal from './components/SettingsModal.jsx';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [authMeta, setAuthMeta] = useState({ app_title: 'ভূমি ও প্রপার্টি নোটবুক', app_subtitle: '' });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [settings, setSettings] = useState({
    app_title: 'ভূমি ও প্রপার্টি নোটবুক',
    app_subtitle: 'ক্রেতা, বিক্রেতা ও ক্রয়কৃত সম্পত্তির স্মার্ট হিসাব',
    owner_name: 'প্রপার্টি কনসালটেন্ট',
    owner_phone: '',
    has_pin: false,
  });
  const [buyers, setBuyers] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [purchased, setPurchased] = useState([]);

  const [globalQuery, setGlobalQuery] = useState('');
  const [purchasedDistrict, setPurchasedDistrict] = useState('');
  const [formModal, setFormModal] = useState(null); // { kind: 'buyer'|'seller'|'purchased', initial: obj|null }
  const [detailEntry, setDetailEntry] = useState(null); // { kind, data }
  const [showSettings, setShowSettings] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  const searchContainerRef = useRef(null);

  async function loadAllData() {
    setLoading(true);
    try {
      const status = await api.getAuthStatus();
      setAuthMeta(status);
      if (status.has_pin && !getStoredPin()) {
        setAuthRequired(true);
        setLoading(false);
        return;
      }
      const data = await api.bootstrap();
      setSettings(data.settings);
      setBuyers(data.buyers);
      setSellers(data.sellers);
      setPurchased(data.purchased);
      setAuthRequired(false);
      document.title = data.settings.app_title || 'ভূমি ও প্রপার্টি নোটবুক';
    } catch (err) {
      if (err.status === 401) {
        setStoredPin('');
        setAuthRequired(true);
      } else {
        console.error(err);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAllData();
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  async function handleInstallApp() {
    if (!installPrompt) return;
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  }

  useEffect(() => {
    function handleClickOutside(e) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        // Keep query or close? We clear dropdown when clicking outside only if user clicks outside search box
        if (globalQuery) setGlobalQuery('');
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [globalQuery]);

  async function handlePinSubmit(e) {
    e.preventDefault();
    setPinError('');
    try {
      await api.verifyPin(pinInput);
      setStoredPin(pinInput);
      setPinInput('');
      await loadAllData();
    } catch (err) {
      setPinError(err.message);
    }
  }

  // CRUD handlers
  async function handleSaveBuyer(payload) {
    if (formModal?.initial?.id) {
      const updated = await api.updateBuyer(formModal.initial.id, payload);
      setBuyers((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    } else {
      const created = await api.createBuyer(payload);
      setBuyers((prev) => [created, ...prev]);
    }
  }

  async function handleSaveSeller(payload) {
    if (formModal?.initial?.id) {
      const updated = await api.updateSeller(formModal.initial.id, payload);
      setSellers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } else {
      const created = await api.createSeller(payload);
      setSellers((prev) => [created, ...prev]);
    }
  }

  async function handleSavePurchased(payload) {
    if (formModal?.initial?.id) {
      const updated = await api.updatePurchased(formModal.initial.id, payload);
      setPurchased((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } else {
      const created = await api.createPurchased(payload);
      setPurchased((prev) => [created, ...prev]);
    }
  }

  async function handleDelete(kind, item) {
    const label =
      kind === 'buyer'
        ? item.name
        : kind === 'seller'
          ? item.seller_name
          : item.title || item.deed_number;

    if (!window.confirm(`আপনি কি নিশ্চিতভাবে "${label}" মুছে ফেলতে চান?`)) return;

    try {
      if (kind === 'buyer') {
        await api.deleteBuyer(item.id);
        setBuyers((prev) => prev.filter((x) => x.id !== item.id));
      } else if (kind === 'seller') {
        await api.deleteSeller(item.id);
        setSellers((prev) => prev.filter((x) => x.id !== item.id));
      } else {
        await api.deletePurchased(item.id);
        setPurchased((prev) => prev.filter((x) => x.id !== item.id));
      }
    } catch (err) {
      alert(err.message);
    }
  }

  function handleSelectPurchasedDistrict(district) {
    setPurchasedDistrict(district);
    setActiveTab('purchased');
  }

  function handleGlobalResultSelect(kind, data) {
    setGlobalQuery('');
    setDetailEntry({ kind, data });
  }

  if (loading) {
    return (
      <div className="fullscreen-center">
        <Loader2 size={36} className="spin emerald-text" />
        <p>ডাটা লোড হচ্ছে...</p>
      </div>
    );
  }

  if (authRequired) {
    return (
      <div className="fullscreen-center pin-screen">
        <form className="pin-card" onSubmit={handlePinSubmit}>
          <div className="pin-icon-circle">
            <Lock size={28} />
          </div>
          <h2>{authMeta.app_title}</h2>
          <p>নোটবুক খুলতে আপনার নিরাপত্তা পিন কোড দিন</p>
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            placeholder="পিন কোড লিখুন..."
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
          />
          {pinError && <span className="error-text">{pinError}</span>}
          <button type="submit" className="btn btn-primary full-width">
            আনলক করুন
          </button>
        </form>
      </div>
    );
  }

  const navItems = [
    { id: 'dashboard', label: 'ড্যাশবোর্ড', shortLabel: 'হোম', icon: LayoutDashboard, count: null },
    { id: 'buyers', label: 'ক্রেতা তালিকা', shortLabel: 'ক্রেতা', icon: Users, count: buyers.length },
    { id: 'sellers', label: 'বিক্রেতা তালিকা', shortLabel: 'বিক্রেতা', icon: Store, count: sellers.length },
    { id: 'purchased', label: 'ক্রয়কৃত সম্পত্তি', shortLabel: 'আমার জমি', icon: Landmark, count: purchased.length },
  ];

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar">
        <div className="brand-box">
          <div className="brand-logo">
            <Building size={24} />
          </div>
          <div>
            <h1>{settings.app_title}</h1>
            <small>{settings.owner_name}</small>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.id}
                className={`nav-btn ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                {item.count !== null && (
                  <span className="nav-count">{toBanglaDigits(item.count)}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {installPrompt && (
            <button
              type="button"
              className="nav-btn install-nav-btn"
              onClick={handleInstallApp}
            >
              <Smartphone size={18} />
              <span>অ্যাপ ইনস্টল করুন</span>
            </button>
          )}
          <button
            type="button"
            className="nav-btn settings-nav-btn"
            onClick={() => setShowSettings(true)}
          >
            <Settings size={18} />
            <span>সেটিংস ও ব্যাকআপ</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-column">
        {/* Top Bar with Overall Global Search */}
        <header className="top-header">
          <div className="mobile-brand">
            <Building size={20} className="emerald-text" />
            <span>{settings.app_title}</span>
          </div>

          <div className="overall-search-wrap" ref={searchContainerRef}>
            <div className="overall-search-box">
              <Search size={18} className="search-icon" />
              <input
                type="text"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="সর্বজনীন সার্চ: ক্রেতা, বিক্রেতা, এলাকা, দলিল নং, ফোন বা যেকোনো অক্ষর..."
              />
              {globalQuery && (
                <button
                  type="button"
                  className="clear-input"
                  onClick={() => setGlobalQuery('')}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <GlobalSearchOverlay
              query={globalQuery}
              buyers={buyers}
              sellers={sellers}
              purchased={purchased}
              onClear={() => setGlobalQuery('')}
              onSelectResult={handleGlobalResultSelect}
            />
          </div>

          <button
            type="button"
            className="icon-btn header-settings-btn"
            onClick={() => setShowSettings(true)}
            title="সেটিংস ও ব্যাকআপ"
          >
            <Settings size={20} />
          </button>
        </header>

        <main className="page-content">
          {activeTab === 'dashboard' && (
            <DashboardView
              buyers={buyers}
              sellers={sellers}
              purchased={purchased}
              onNavigate={setActiveTab}
              onOpenAdd={(kind) => setFormModal({ kind, initial: null })}
              onViewEntry={(kind, data) => setDetailEntry({ kind, data })}
              onSelectPurchasedDistrict={handleSelectPurchasedDistrict}
            />
          )}

          {activeTab === 'buyers' && (
            <BuyersView
              buyers={buyers}
              onAdd={() => setFormModal({ kind: 'buyer', initial: null })}
              onEdit={(kind, initial) => setFormModal({ kind, initial })}
              onDelete={handleDelete}
              onView={(kind, data) => setDetailEntry({ kind, data })}
            />
          )}

          {activeTab === 'sellers' && (
            <SellersView
              sellers={sellers}
              onAdd={() => setFormModal({ kind: 'seller', initial: null })}
              onEdit={(kind, initial) => setFormModal({ kind, initial })}
              onDelete={handleDelete}
              onView={(kind, data) => setDetailEntry({ kind, data })}
            />
          )}

          {activeTab === 'purchased' && (
            <PurchasedView
              purchased={purchased}
              selectedDistrict={purchasedDistrict}
              onSelectDistrict={setPurchasedDistrict}
              onAdd={() => setFormModal({ kind: 'purchased', initial: null })}
              onEdit={(kind, initial) => setFormModal({ kind, initial })}
              onDelete={handleDelete}
              onView={(kind, data) => setDetailEntry({ kind, data })}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              type="button"
              key={item.id}
              className={`bottom-nav-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              <Icon size={20} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Add/Edit Modals */}
      {formModal?.kind === 'buyer' && (
        <BuyerFormModal
          initial={formModal.initial}
          onClose={() => setFormModal(null)}
          onSave={handleSaveBuyer}
        />
      )}

      {formModal?.kind === 'seller' && (
        <SellerFormModal
          initial={formModal.initial}
          onClose={() => setFormModal(null)}
          onSave={handleSaveSeller}
        />
      )}

      {formModal?.kind === 'purchased' && (
        <PurchasedFormModal
          initial={formModal.initial}
          onClose={() => setFormModal(null)}
          onSave={handleSavePurchased}
        />
      )}

      {/* Detail Lightbox */}
      {detailEntry && (
        <DetailModal
          entry={detailEntry}
          onClose={() => setDetailEntry(null)}
          onEdit={(kind, data) => setFormModal({ kind, initial: data })}
          onDelete={handleDelete}
        />
      )}

      {/* Settings & Backup Modal */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          canInstall={Boolean(installPrompt)}
          onInstallApp={handleInstallApp}
          onClose={() => setShowSettings(false)}
          onSettingsUpdated={(updated) => {
            setSettings(updated);
            document.title = updated.app_title || 'ভূমি ও প্রপার্টি নোটবুক';
          }}
          onDataReplaced={(data) => {
            setSettings(data.settings);
            setBuyers(data.buyers);
            setSellers(data.sellers);
            setPurchased(data.purchased);
          }}
        />
      )}
    </div>
  );
}
