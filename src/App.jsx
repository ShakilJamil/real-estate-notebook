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
  Plus,
  LogOut,
  UserPlus,
} from 'lucide-react';
import { api, getAuthToken, setAuthToken, getStoredPin, setStoredPin } from './utils/api.js';
import { toBanglaDigits } from './utils/formatters.js';
import AuthView from './components/AuthView.jsx';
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
  const [loginRequired, setLoginRequired] = useState(false);
  const [pinRequired, setPinRequired] = useState(false);
  const [authMeta, setAuthMeta] = useState({ app_title: 'ভূমি ও প্রপার্টি নোটবুক', app_subtitle: '' });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [currentUser, setCurrentUser] = useState(null);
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
  const [showQuickAddMenu, setShowQuickAddMenu] = useState(false);
  const [detailEntry, setDetailEntry] = useState(null); // { kind, data }
  const [showSettings, setShowSettings] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  const searchContainerRef = useRef(null);

  async function loadAllData() {
    setLoading(true);
    try {
      const token = getAuthToken();
      if (!token) {
        setLoginRequired(true);
        setPinRequired(false);
        setLoading(false);
        return;
      }

      const me = await api.getMe();
      setCurrentUser(me.user);
      setAuthMeta({ app_title: me.app_title, app_subtitle: me.app_subtitle });
      setLoginRequired(false);

      if (me.has_pin && !getStoredPin()) {
        setPinRequired(true);
        setLoading(false);
        return;
      }

      const data = await api.bootstrap();
      setCurrentUser(data.user);
      setSettings(data.settings);
      setBuyers(data.buyers);
      setSellers(data.sellers);
      setPurchased(data.purchased);
      setPinRequired(false);
      document.title = data.settings.app_title || 'ভূমি ও প্রপার্টি নোটবুক';
    } catch (err) {
      if (err.code === 'PIN_REQUIRED') {
        setStoredPin('');
        setPinRequired(true);
      } else if (err.status === 401 || err.code === 'AUTH_REQUIRED') {
        setAuthToken('');
        setStoredPin('');
        setCurrentUser(null);
        setLoginRequired(true);
        setPinRequired(false);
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

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // Ignore logout network error
    }
    setAuthToken('');
    setStoredPin('');
    setCurrentUser(null);
    setBuyers([]);
    setSellers([]);
    setPurchased([]);
    setShowSettings(false);
    setLoginRequired(true);
    setPinRequired(false);
  }

  function handlePrimaryAddClick() {
    if (activeTab === 'buyers') {
      setFormModal({ kind: 'buyer', initial: null });
    } else if (activeTab === 'sellers') {
      setFormModal({ kind: 'seller', initial: null });
    } else if (activeTab === 'purchased') {
      setFormModal({ kind: 'purchased', initial: null });
    } else {
      setShowQuickAddMenu(true);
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

  if (loginRequired) {
    return <AuthView onAuthenticated={loadAllData} />;
  }

  if (pinRequired) {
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
          <button type="button" className="btn btn-secondary full-width" onClick={handleLogout}>
            <LogOut size={15} /> অন্য অ্যাকাউন্টে লগইন করুন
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
            <small>{settings.owner_name || currentUser?.display_name}</small>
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
          <div className="sidebar-user-chip">
            <span className="user-dot" />
            <div>
              <strong>{currentUser?.display_name}</strong>
              <small>{currentUser?.username}</small>
            </div>
          </div>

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
          <button
            type="button"
            className="nav-btn logout-nav-btn"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>লগআউট</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-column">
        {/* Top Bar with Overall Global Search & Prominent Add Button */}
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

          <div className="header-right-actions">
            <button
              type="button"
              className="btn btn-primary header-add-btn"
              onClick={handlePrimaryAddClick}
            >
              <Plus size={18} />
              <span>নতুন যোগ</span>
            </button>

            <button
              type="button"
              className="icon-btn header-settings-btn"
              onClick={() => setShowSettings(true)}
              title="সেটিংস, অ্যাকাউন্ট ও ব্যাকআপ"
            >
              <Settings size={20} />
            </button>
          </div>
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

      {/* Always-accessible Floating Add Button */}
      <button
        type="button"
        className="floating-add-btn"
        onClick={() => setShowQuickAddMenu(true)}
        title="নতুন ক্রেতা, বিক্রেতা বা সম্পত্তি যোগ করুন"
      >
        <Plus size={22} />
        <span>যোগ করুন</span>
      </button>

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

      {/* Quick Add Category Chooser Modal */}
      {showQuickAddMenu && (
        <div className="modal-backdrop" onClick={() => setShowQuickAddMenu(false)}>
          <div className="modal-card quick-add-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>আপনি কী যোগ করতে চান?</h3>
              <button type="button" className="icon-btn" onClick={() => setShowQuickAddMenu(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body quick-add-grid">
              <button
                type="button"
                className="quick-add-option buyer"
                onClick={() => {
                  setShowQuickAddMenu(false);
                  setFormModal({ kind: 'buyer', initial: null });
                }}
              >
                <div className="qa-icon"><UserPlus size={24} /></div>
                <div>
                  <strong>নতুন ক্রেতা যোগ করুন</strong>
                  <small>যারা জমি বা ফ্ল্যাট কিনতে চান (ছবি, ফোন, বাজেট ও পছন্দের এলাকা)</small>
                </div>
              </button>

              <button
                type="button"
                className="quick-add-option seller"
                onClick={() => {
                  setShowQuickAddMenu(false);
                  setFormModal({ kind: 'seller', initial: null });
                }}
              >
                <div className="qa-icon"><Store size={24} /></div>
                <div>
                  <strong>নতুন বিক্রেতা যোগ করুন</strong>
                  <small>যারা জমি বা ফ্ল্যাট বিক্রি করবেন (বিক্রেতা ও জমির ছবি, দাম ও ঠিকানা)</small>
                </div>
              </button>

              <button
                type="button"
                className="quick-add-option purchased"
                onClick={() => {
                  setShowQuickAddMenu(false);
                  setFormModal({ kind: 'purchased', initial: null });
                }}
              >
                <div className="qa-icon"><Landmark size={24} /></div>
                <div>
                  <strong>ক্রয়কৃত জমি / ফ্ল্যাট যোগ করুন</strong>
                  <small>আপনার কেনা সম্পত্তি (জেলা, এলাকা, বাড়ি নং ও দলিল নম্বরসহ)</small>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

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
          user={currentUser}
          settings={settings}
          canInstall={Boolean(installPrompt)}
          onInstallApp={handleInstallApp}
          onLogout={handleLogout}
          onClose={() => setShowSettings(false)}
          onSettingsUpdated={(updated) => {
            setSettings(updated);
            document.title = updated.app_title || 'ভূমি ও প্রপার্টি নোটবুক';
          }}
          onDataReplaced={(data) => {
            if (data.user) setCurrentUser(data.user);
            setSettings(data.settings);
            setBuyers(data.buyers);
            setSellers(data.sellers);
            setPurchased(data.purchased);
            document.title = data.settings.app_title || 'ভূমি ও প্রপার্টি নোটবুক';
          }}
        />
      )}
    </div>
  );
}
