import React, { useMemo } from 'react';
import { Users, Store, Landmark, MapPin, FileText, X, ArrowRight } from 'lucide-react';
import {
  searchAndRank,
  getBuyerWeightedFields,
  getSellerWeightedFields,
  getPurchasedWeightedFields,
} from '../utils/search.js';
import { formatBDTShort, toBanglaDigits } from '../utils/formatters.js';

export default function GlobalSearchOverlay({
  query,
  buyers,
  sellers,
  purchased,
  onClear,
  onSelectResult,
}) {
  const results = useMemo(() => {
    if (!query.trim()) return null;
    const buyerHits = searchAndRank(buyers, query, getBuyerWeightedFields).slice(0, 6);
    const sellerHits = searchAndRank(sellers, query, getSellerWeightedFields).slice(0, 6);
    const purchasedHits = searchAndRank(purchased, query, getPurchasedWeightedFields).slice(0, 6);

    return {
      buyerHits,
      sellerHits,
      purchasedHits,
      total: buyerHits.length + sellerHits.length + purchasedHits.length,
    };
  }, [query, buyers, sellers, purchased]);

  if (!results) return null;

  return (
    <div className="global-search-dropdown">
      <div className="gs-header">
        <span>
          সর্বমোট ফলাফল: <strong>{toBanglaDigits(results.total)} টি</strong> ("{query}")
        </span>
        <button type="button" className="icon-btn" onClick={onClear} title="বন্ধ করুন">
          <X size={16} />
        </button>
      </div>

      {results.total === 0 ? (
        <div className="gs-empty">
          "{query}" এর সাথে মিলে এমন কোনো ক্রেতা, বিক্রেতা বা দলিল পাওয়া যায়নি।
        </div>
      ) : (
        <div className="gs-groups">
          {results.buyerHits.length > 0 && (
            <div className="gs-group">
              <div className="gs-group-title">
                <Users size={14} /> ক্রেতা ({toBanglaDigits(results.buyerHits.length)})
              </div>
              {results.buyerHits.map(({ item: b }) => (
                <button
                  type="button"
                  key={`b-${b.id}`}
                  className="gs-item"
                  onClick={() => onSelectResult('buyer', b)}
                >
                  <div>
                    <strong>{b.name}</strong>
                    <small>
                      {toBanglaDigits(b.phone)} • {b.preferred_district || ''} {b.preferred_area ? `(${b.preferred_area})` : ''} • বাজেট {formatBDTShort(b.budget)}
                    </small>
                  </div>
                  <ArrowRight size={15} />
                </button>
              ))}
            </div>
          )}

          {results.sellerHits.length > 0 && (
            <div className="gs-group">
              <div className="gs-group-title">
                <Store size={14} /> বিক্রেতা ({toBanglaDigits(results.sellerHits.length)})
              </div>
              {results.sellerHits.map(({ item: s }) => (
                <button
                  type="button"
                  key={`s-${s.id}`}
                  className="gs-item"
                  onClick={() => onSelectResult('seller', s)}
                >
                  <div>
                    <strong>
                      {s.seller_name} — {s.property_type}
                    </strong>
                    <small>
                      <MapPin size={12} className="inline-icon" /> {s.property_district} {s.property_area ? `(${s.property_area})` : ''} • দাম {formatBDTShort(s.asking_price)}
                    </small>
                  </div>
                  <ArrowRight size={15} />
                </button>
              ))}
            </div>
          )}

          {results.purchasedHits.length > 0 && (
            <div className="gs-group">
              <div className="gs-group-title">
                <Landmark size={14} /> আমার ক্রয়কৃত সম্পত্তি ({toBanglaDigits(results.purchasedHits.length)})
              </div>
              {results.purchasedHits.map(({ item: p }) => (
                <button
                  type="button"
                  key={`p-${p.id}`}
                  className="gs-item"
                  onClick={() => onSelectResult('purchased', p)}
                >
                  <div>
                    <strong>{p.title || `${p.area} ${p.property_type}`}</strong>
                    <small>
                      <FileText size={12} className="inline-icon" /> {p.deed_number} • {p.district} ({p.area}) {p.house_number ? `• ${p.house_number}` : ''}
                    </small>
                  </div>
                  <ArrowRight size={15} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
