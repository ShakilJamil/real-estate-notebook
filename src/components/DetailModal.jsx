import React, { useState } from 'react';
import {
  X,
  Phone,
  MessageCircle,
  MapPin,
  FileText,
  Home,
  Edit3,
  Trash2,
  Calendar,
  Maximize2,
  User,
} from 'lucide-react';
import {
  formatBDT,
  formatBDTShort,
  cleanPhoneForLink,
  getWhatsAppUrl,
  toBanglaDigits,
} from '../utils/formatters.js';

export default function DetailModal({ entry, onClose, onEdit, onDelete }) {
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  if (!entry) return null;

  const { kind, data } = entry;

  let photos = [];
  if (kind === 'buyer' && data.photo_url) photos = [data.photo_url];
  if (kind === 'seller') {
    photos = [...(data.property_photos || [])];
    if (data.seller_photo_url) photos.push(data.seller_photo_url);
  }
  if (kind === 'purchased') {
    photos = [...(data.photos || [])];
  }

  const safeIdx = activePhotoIdx < photos.length ? activePhotoIdx : 0;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-detail" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className={`pill-badge pill-${kind}`}>
              {kind === 'buyer' ? 'ক্রেতা তথ্য' : kind === 'seller' ? 'বিক্রেতা ও সম্পত্তি' : 'আমার ক্রয়কৃত সম্পত্তি'}
            </span>
            <h3>
              {kind === 'buyer'
                ? data.name
                : kind === 'seller'
                  ? `${data.seller_name} (${data.property_type})`
                  : data.title || `${data.area} ${data.property_type}`}
            </h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {photos.length > 0 && (
            <div className="detail-gallery">
              <div className="detail-main-photo">
                <img src={photos[safeIdx]} alt="ছবি" />
              </div>
              {photos.length > 1 && (
                <div className="detail-thumbs">
                  {photos.map((src, idx) => (
                    <button
                      type="button"
                      key={idx}
                      className={`thumb-btn ${idx === safeIdx ? 'active' : ''}`}
                      onClick={() => setActivePhotoIdx(idx)}
                    >
                      <img src={src} alt={`থাম্বনেইল ${idx + 1}`} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {kind === 'buyer' && (
            <div className="detail-grid">
              <div className="detail-item highlight">
                <span className="detail-label">সম্ভাব্য বাজেট</span>
                <strong>{formatBDT(data.budget)}</strong>
                <small>{formatBDTShort(data.budget)}</small>
              </div>
              <div className="detail-item">
                <span className="detail-label">চাহিদাকৃত ধরন</span>
                <strong>{data.property_type}</strong>
              </div>
              <div className="detail-item">
                <span className="detail-label">পছন্দের জেলা ও এলাকা</span>
                <strong>
                  <MapPin size={14} className="inline-icon" /> {data.preferred_district || 'উল্লেখ নেই'}
                  {data.preferred_area ? ` — ${data.preferred_area}` : ''}
                </strong>
              </div>
              <div className="detail-item">
                <span className="detail-label">মোবাইল নম্বর</span>
                <strong>{toBanglaDigits(data.phone)}</strong>
                <div className="action-links">
                  <a href={`tel:${cleanPhoneForLink(data.phone)}`} className="mini-action call">
                    <Phone size={13} /> কল করুন
                  </a>
                  <a
                    href={getWhatsAppUrl(data.phone)}
                    target="_blank"
                    rel="noreferrer"
                    className="mini-action wa"
                  >
                    <MessageCircle size={13} /> WhatsApp
                  </a>
                </div>
              </div>
              <div className="detail-item full">
                <span className="detail-label">বর্তমান ঠিকানা</span>
                <span>{data.address || 'উল্লেখ নেই'}</span>
              </div>
              {data.notes && (
                <div className="detail-item full note-box">
                  <span className="detail-label">নোট / বিস্তারিত</span>
                  <p>{data.notes}</p>
                </div>
              )}
            </div>
          )}

          {kind === 'seller' && (
            <div className="detail-grid">
              <div className="detail-item highlight">
                <span className="detail-label">বিক্রয় মূল্য</span>
                <strong>{formatBDT(data.asking_price)}</strong>
                <small>{formatBDTShort(data.asking_price)}</small>
              </div>
              <div className="detail-item">
                <span className="detail-label">সম্পত্তির ধরন ও পরিমাণ</span>
                <strong>{data.property_type}</strong>
                {data.property_size && <small><Maximize2 size={12} /> {data.property_size}</small>}
              </div>
              <div className="detail-item full">
                <span className="detail-label">জমি / ফ্ল্যাটের অবস্থান</span>
                <strong>
                  <MapPin size={14} className="inline-icon" /> {data.property_district || ''}
                  {data.property_area ? `, ${data.property_area}` : ''}
                </strong>
                <span>{data.property_address || ''}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">বিক্রেতার নাম ও মোবাইল</span>
                <div className="seller-inline">
                  {data.seller_photo_url ? (
                    <img src={data.seller_photo_url} alt={data.seller_name} className="mini-avatar" />
                  ) : (
                    <span className="mini-avatar placeholder"><User size={16} /></span>
                  )}
                  <div>
                    <strong>{data.seller_name}</strong>
                    <div>{toBanglaDigits(data.seller_phone)}</div>
                  </div>
                </div>
                <div className="action-links">
                  <a href={`tel:${cleanPhoneForLink(data.seller_phone)}`} className="mini-action call">
                    <Phone size={13} /> কল করুন
                  </a>
                  <a
                    href={getWhatsAppUrl(data.seller_phone)}
                    target="_blank"
                    rel="noreferrer"
                    className="mini-action wa"
                  >
                    <MessageCircle size={13} /> WhatsApp
                  </a>
                </div>
              </div>
              <div className="detail-item">
                <span className="detail-label">বিক্রেতার ঠিকানা</span>
                <span>{data.seller_address || 'উল্লেখ নেই'}</span>
              </div>
              {data.notes && (
                <div className="detail-item full note-box">
                  <span className="detail-label">নোট / বিস্তারিত</span>
                  <p>{data.notes}</p>
                </div>
              )}
            </div>
          )}

          {kind === 'purchased' && (
            <div className="detail-grid">
              <div className="detail-item deed-highlight">
                <span className="detail-label"><FileText size={14} /> দলিল নম্বর</span>
                <strong>{data.deed_number}</strong>
                {data.khatian_dag && <small>{data.khatian_dag}</small>}
              </div>
              <div className="detail-item">
                <span className="detail-label"><Home size={14} /> বাড়ি / হোল্ডিং / প্লট নং</span>
                <strong>{data.house_number || 'উল্লেখ নেই'}</strong>
                {data.property_size && <small>পরিমাণ: {data.property_size}</small>}
              </div>
              <div className="detail-item full">
                <span className="detail-label"><MapPin size={14} /> জেলা, এলাকা ও ঠিকানা</span>
                <strong>{data.district} — {data.area}</strong>
                <span>{data.address || ''}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">ক্রয় মূল্য</span>
                <strong>{formatBDT(data.purchase_price)}</strong>
                <small>{formatBDTShort(data.purchase_price)}</small>
              </div>
              <div className="detail-item">
                <span className="detail-label"><Calendar size={14} /> ক্রয়ের তারিখ</span>
                <strong>{data.purchase_date ? toBanglaDigits(data.purchase_date) : 'উল্লেখ নেই'}</strong>
              </div>
              {data.notes && (
                <div className="detail-item full note-box">
                  <span className="detail-label">গুরুত্বপূর্ণ নোট</span>
                  <p>{data.notes}</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => {
              onClose();
              onDelete(kind, data);
            }}
          >
            <Trash2 size={16} /> মুছে ফেলুন
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onClose();
              onEdit(kind, data);
            }}
          >
            <Edit3 size={16} /> তথ্য এডিট করুন
          </button>
        </div>
      </div>
    </div>
  );
}
