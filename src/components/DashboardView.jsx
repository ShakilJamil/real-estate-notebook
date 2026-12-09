import React, { useMemo } from 'react';
import {
  Users,
  Store,
  Landmark,
  MapPin,
  Plus,
  Sparkles,
  ArrowRight,
  FileText,
  Building2,
  Trees,
} from 'lucide-react';
import { formatBDTShort, toBanglaDigits } from '../utils/formatters.js';

export default function DashboardView({
  buyers,
  sellers,
  purchased,
  onNavigate,
  onOpenAdd,
  onViewEntry,
  onSelectPurchasedDistrict,
}) {
  const stats = useMemo(() => {
    const totalBuyerBudget = buyers.reduce((sum, b) => sum + (Number(b.budget) || 0), 0);
    const totalSellerValue = sellers.reduce((sum, s) => sum + (Number(s.asking_price) || 0), 0);
    const purchasedLand = purchased.filter((p) => p.property_type === 'জমি').length;
    const purchasedFlat = purchased.filter((p) => p.property_type === 'ফ্ল্যাট').length;

    const districtMap = {};
    for (const p of purchased) {
      const dist = p.district || 'অন্যান্য';
      if (!districtMap[dist]) {
        districtMap[dist] = { district: dist, total: 0, land: 0, flat: 0 };
      }
      districtMap[dist].total += 1;
      if (p.property_type === 'জমি') districtMap[dist].land += 1;
      else districtMap[dist].flat += 1;
    }

    const districtStats = Object.values(districtMap).sort((a, b) => b.total - a.total);
    return {
      totalBuyerBudget,
      totalSellerValue,
      purchasedLand,
      purchasedFlat,
      districtStats,
    };
  }, [buyers, sellers, purchased]);

  const smartMatches = useMemo(() => {
    const matches = [];
    for (const buyer of buyers) {
      for (const seller of sellers) {
        const sameDistrict =
          buyer.preferred_district &&
          seller.property_district &&
          buyer.preferred_district === seller.property_district;
        const typeCompatible =
          buyer.property_type === 'জমি ও ফ্ল্যাট' ||
          buyer.property_type === seller.property_type;
        const budgetOk =
          !buyer.budget ||
          !seller.asking_price ||
          Number(seller.asking_price) <= Number(buyer.budget) * 1.15;

        if (sameDistrict && typeCompatible && budgetOk) {
          const sameArea =
            buyer.preferred_area &&
            seller.property_area &&
            (seller.property_area.includes(buyer.preferred_area) ||
              buyer.preferred_area.includes(seller.preferred_area));
          matches.push({
            id: `${buyer.id}-${seller.id}`,
            buyer,
            seller,
            sameArea,
          });
        }
      }
    }
    return matches.sort((a, b) => Number(b.sameArea) - Number(a.sameArea)).slice(0, 6);
  }, [buyers, sellers]);

  const recentPurchased = purchased.slice(0, 4);

  return (
    <div className="dashboard-view">
      {/* Quick Action Hero Banner */}
      <section className="hero-banner">
        <div className="hero-text">
          <h2>স্বাগতম, আপনার প্রপার্টি ড্যাশবোর্ড</h2>
          <p>
            এক জায়গাতেই ক্রেতা, বিক্রেতা এবং আপনার ক্রয়কৃত জমি ও ফ্ল্যাটের দলিলসহ সব হিসাব রাখুন ও মুহূর্তেই খুঁজে পান।
          </p>
        </div>
        <div className="hero-actions">
          <button type="button" className="btn btn-light" onClick={() => onOpenAdd('buyer')}>
            <Plus size={16} /> ক্রেতা যোগ
          </button>
          <button type="button" className="btn btn-light" onClick={() => onOpenAdd('seller')}>
            <Plus size={16} /> বিক্রেতা যোগ
          </button>
          <button type="button" className="btn btn-gold" onClick={() => onOpenAdd('purchased')}>
            <Plus size={16} /> ক্রয়কৃত সম্পত্তি
          </button>
        </div>
      </section>

      {/* KPI Grid */}
      <section className="kpi-grid">
        <button type="button" className="kpi-card kpi-buyer" onClick={() => onNavigate('buyers')}>
          <div className="kpi-icon"><Users size={22} /></div>
          <div className="kpi-meta">
            <span>মোট ক্রেতা</span>
            <strong>{toBanglaDigits(buyers.length)} জন</strong>
            <small>মোট বাজেট: {formatBDTShort(stats.totalBuyerBudget)}</small>
          </div>
          <ArrowRight size={16} className="kpi-arrow" />
        </button>

        <button type="button" className="kpi-card kpi-seller" onClick={() => onNavigate('sellers')}>
          <div className="kpi-icon"><Store size={22} /></div>
          <div className="kpi-meta">
            <span>মোট বিক্রেতা</span>
            <strong>{toBanglaDigits(sellers.length)} জন</strong>
            <small>মোট মূল্য: {formatBDTShort(stats.totalSellerValue)}</small>
          </div>
          <ArrowRight size={16} className="kpi-arrow" />
        </button>

        <button type="button" className="kpi-card kpi-purchased" onClick={() => onNavigate('purchased')}>
          <div className="kpi-icon"><Landmark size={22} /></div>
          <div className="kpi-meta">
            <span>আমার ক্রয়কৃত সম্পত্তি</span>
            <strong>{toBanglaDigits(purchased.length)} টি</strong>
            <small>
              জমি: {toBanglaDigits(stats.purchasedLand)} • ফ্ল্যাট: {toBanglaDigits(stats.purchasedFlat)}
            </small>
          </div>
          <ArrowRight size={16} className="kpi-arrow" />
        </button>

        <button type="button" className="kpi-card kpi-district" onClick={() => onNavigate('purchased')}>
          <div className="kpi-icon"><MapPin size={22} /></div>
          <div className="kpi-meta">
            <span>সম্পত্তি থাকা জেলা</span>
            <strong>{toBanglaDigits(stats.districtStats.length)} টি জেলা</strong>
            <small>জেলা অনুযায়ী দ্রুত ফিল্টার করুন</small>
          </div>
          <ArrowRight size={16} className="kpi-arrow" />
        </button>
      </section>

      <div className="dashboard-columns">
        {/* District Breakdown of Purchased Properties */}
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h3>জেলা অনুযায়ী আমার জমি ও ফ্ল্যাট</h3>
              <p>যেকোনো জেলায় ক্লিক করলে ওই জেলার সব সম্পত্তি ও দলিল নম্বর দেখবেন</p>
            </div>
            <button type="button" className="text-link-btn" onClick={() => onNavigate('purchased')}>
              সব দেখুন
            </button>
          </div>

          {stats.districtStats.length === 0 ? (
            <div className="empty-mini">
              এখনো কোনো ক্রয়কৃত জমি বা ফ্ল্যাট যুক্ত করা হয়নি।
            </div>
          ) : (
            <div className="district-bars">
              {stats.districtStats.map((d) => {
                const maxTotal = stats.districtStats[0]?.total || 1;
                const widthPct = Math.max(18, Math.round((d.total / maxTotal) * 100));
                return (
                  <button
                    type="button"
                    key={d.district}
                    className="district-bar-item"
                    onClick={() => onSelectPurchasedDistrict(d.district)}
                  >
                    <div className="district-bar-top">
                      <span className="district-name">
                        <MapPin size={14} /> {d.district}
                      </span>
                      <span className="district-counts">
                        <span className="mini-tag"><Trees size={12} /> জমি {toBanglaDigits(d.land)}</span>
                        <span className="mini-tag"><Building2 size={12} /> ফ্ল্যাট {toBanglaDigits(d.flat)}</span>
                        <strong>মোট {toBanglaDigits(d.total)}</strong>
                      </span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${widthPct}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Smart Buyer-Seller Matchmaker */}
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h3 className="with-icon">
                <Sparkles size={18} className="gold-icon" /> সম্ভাব্য ক্রেতা-বিক্রেতা মিল
              </h3>
              <p>এলাকা ও বাজেট অনুযায়ী ক্রেতার সাথে মিলে যাওয়া বিক্রেতার সম্পত্তি</p>
            </div>
          </div>

          {smartMatches.length === 0 ? (
            <div className="empty-mini">
              ক্রেতা ও বিক্রেতা যোগ করলে এলাকা ও বাজেট মিলিয়ে এখানে স্বয়ংক্রিয় ম্যাচ দেখাবে।
            </div>
          ) : (
            <div className="match-list">
              {smartMatches.map((m) => (
                <div key={m.id} className="match-card">
                  <div className="match-badges">
                    <span className="pill-badge pill-purchased">{m.seller.property_type}</span>
                    <span className="pill-badge pill-area">
                      {m.seller.property_district}
                      {m.seller.property_area ? ` • ${m.seller.property_area}` : ''}
                    </span>
                    {m.sameArea && <span className="pill-badge pill-exact">এলাকা মিলেছে!</span>}
                  </div>
                  <div className="match-parties">
                    <button
                      type="button"
                      className="party-chip"
                      onClick={() => onViewEntry('buyer', m.buyer)}
                    >
                      <span>ক্রেতা:</span>
                      <strong>{m.buyer.name}</strong>
                      <small>বাজেট {formatBDTShort(m.buyer.budget)}</small>
                    </button>
                    <ArrowRight size={16} className="match-arrow" />
                    <button
                      type="button"
                      className="party-chip"
                      onClick={() => onViewEntry('seller', m.seller)}
                    >
                      <span>বিক্রেতা:</span>
                      <strong>{m.seller.seller_name}</strong>
                      <small>দাম {formatBDTShort(m.seller.asking_price)}</small>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Purchased Deeds Quick Table */}
      <section className="panel-card">
        <div className="panel-header">
          <div>
            <h3>সাম্প্রতিক ক্রয়কৃত সম্পত্তি ও দলিল নম্বর</h3>
            <p>কোন এলাকার সম্পত্তির কোন দলিল নিতে হবে তা দ্রুত দেখে নিন</p>
          </div>
          <button type="button" className="text-link-btn" onClick={() => onNavigate('purchased')}>
            উন্নত সার্চ খুলুন
          </button>
        </div>

        {recentPurchased.length === 0 ? (
          <div className="empty-mini">কোনো ক্রয়কৃত সম্পত্তি যুক্ত নেই।</div>
        ) : (
          <div className="recent-deeds-grid">
            {recentPurchased.map((p) => (
              <button
                type="button"
                key={p.id}
                className="deed-quick-card"
                onClick={() => onViewEntry('purchased', p)}
              >
                <div className="deed-quick-top">
                  <span className="pill-badge pill-purchased">{p.property_type}</span>
                  <span className="deed-chip">
                    <FileText size={13} /> {p.deed_number}
                  </span>
                </div>
                <h4>{p.title || `${p.area} ${p.property_type}`}</h4>
                <p className="muted-line">
                  <MapPin size={13} /> {p.district} — {p.area}
                </p>
                {p.house_number && (
                  <p className="muted-line">বাড়ি/প্লট নং: <strong>{p.house_number}</strong></p>
                )}
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
