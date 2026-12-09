import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  db,
  UPLOADS_DIR,
  getAllSettings,
  updateSettings,
  seedDemoDataIfEmpty,
  insertDemoData,
  clearDemoData,
} from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 3001);

seedDemoDataIfEmpty();

const app = express();
app.use(express.json({ limit: '20mb' }));
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

function safeJsonParse(str, fallback = []) {
  try {
    const parsed = JSON.parse(str);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function saveBase64Image(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return '';
  if (dataUrl.startsWith('/uploads/')) return dataUrl;
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('অবৈধ ছবির ফরম্যাট। অনুগ্রহ করে JPG, PNG বা WEBP ছবি দিন।');
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 8 * 1024 * 1024) {
    throw new Error('ছবির সাইজ অনেক বড় (সর্বোচ্চ ৮ এমবি অনুমোদিত)।');
  }
  const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
  return `/uploads/${filename}`;
}

function removeUploadIfUnused(url) {
  if (!url || typeof url !== 'string' || !url.startsWith('/uploads/')) return;
  const filename = path.basename(url);
  const fullPath = path.join(UPLOADS_DIR, filename);
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

function formatSeller(row) {
  return {
    ...row,
    property_photos: safeJsonParse(row.property_photos_json, []),
  };
}

function formatPurchased(row) {
  return {
    ...row,
    photos: safeJsonParse(row.photos_json, []),
  };
}

function getBootstrapData() {
  const settings = getAllSettings();
  const publicSettings = {
    ...settings,
    has_pin: Boolean(settings.pin_code),
    pin_code: '',
  };
  const buyers = db.prepare('SELECT * FROM buyers ORDER BY id DESC').all();
  const sellers = db
    .prepare('SELECT * FROM sellers ORDER BY id DESC')
    .all()
    .map(formatSeller);
  const purchased = db
    .prepare('SELECT * FROM purchased_properties ORDER BY id DESC')
    .all()
    .map(formatPurchased);

  return {
    settings: publicSettings,
    buyers,
    sellers,
    purchased,
  };
}

function requirePinIfEnabled(req, res, next) {
  const settings = getAllSettings();
  if (!settings.pin_code) return next();
  const provided = req.headers['x-app-pin'] || '';
  if (provided === settings.pin_code) return next();
  return res.status(401).json({ error: 'পিন কোড সঠিক নয় বা অনুপস্থিত।' });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, storage: 'sqlite', timestamp: new Date().toISOString() });
});

app.get('/api/auth/status', (_req, res) => {
  const settings = getAllSettings();
  res.json({
    has_pin: Boolean(settings.pin_code),
    app_title: settings.app_title,
    app_subtitle: settings.app_subtitle,
  });
});

app.post('/api/auth/verify-pin', (req, res) => {
  const settings = getAllSettings();
  const { pin } = req.body || {};
  if (!settings.pin_code || String(pin || '') === settings.pin_code) {
    return res.json({ ok: true });
  }
  return res.status(401).json({ ok: false, error: 'ভুল পিন কোড! আবার চেষ্টা করুন।' });
});

app.get('/api/bootstrap', requirePinIfEnabled, (_req, res) => {
  res.json(getBootstrapData());
});

app.post('/api/upload', requirePinIfEnabled, (req, res) => {
  try {
    const { dataUrl } = req.body || {};
    const url = saveBase64Image(dataUrl);
    res.json({ url });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Buyers CRUD
app.post('/api/buyers', requirePinIfEnabled, (req, res) => {
  try {
    const b = req.body || {};
    if (!b.name?.trim() || !b.phone?.trim()) {
      return res.status(400).json({ error: 'ক্রেতার নাম ও মোবাইল নম্বর আবশ্যক।' });
    }
    const photoUrl = b.photo_url ? saveBase64Image(b.photo_url) : '';
    const now = new Date().toISOString();
    const info = db
      .prepare(`
        INSERT INTO buyers (name, phone, address, property_type, preferred_district, preferred_area, budget, photo_url, notes, is_demo, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      `)
      .run(
        b.name.trim(),
        b.phone.trim(),
        (b.address || '').trim(),
        b.property_type || 'জমি',
        (b.preferred_district || '').trim(),
        (b.preferred_area || '').trim(),
        Number(b.budget) || 0,
        photoUrl,
        (b.notes || '').trim(),
        now,
        now
      );
    const created = db.prepare('SELECT * FROM buyers WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/buyers/:id', requirePinIfEnabled, (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM buyers WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'ক্রেতা পাওয়া যায়নি।' });

    const b = req.body || {};
    if (!b.name?.trim() || !b.phone?.trim()) {
      return res.status(400).json({ error: 'ক্রেতার নাম ও মোবাইল নম্বর আবশ্যক।' });
    }
    const nextPhoto = b.photo_url ? saveBase64Image(b.photo_url) : '';
    if (existing.photo_url && existing.photo_url !== nextPhoto) {
      removeUploadIfUnused(existing.photo_url);
    }
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE buyers
      SET name = ?, phone = ?, address = ?, property_type = ?, preferred_district = ?, preferred_area = ?, budget = ?, photo_url = ?, notes = ?, is_demo = 0, updated_at = ?
      WHERE id = ?
    `).run(
      b.name.trim(),
      b.phone.trim(),
      (b.address || '').trim(),
      b.property_type || 'জমি',
      (b.preferred_district || '').trim(),
      (b.preferred_area || '').trim(),
      Number(b.budget) || 0,
      nextPhoto,
      (b.notes || '').trim(),
      now,
      id
    );
    const updated = db.prepare('SELECT * FROM buyers WHERE id = ?').get(id);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/buyers/:id', requirePinIfEnabled, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM buyers WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'ক্রেতা পাওয়া যায়নি।' });
  db.prepare('DELETE FROM buyers WHERE id = ?').run(id);
  if (existing.photo_url) removeUploadIfUnused(existing.photo_url);
  res.json({ ok: true });
});

// Sellers CRUD
app.post('/api/sellers', requirePinIfEnabled, (req, res) => {
  try {
    const s = req.body || {};
    if (!s.seller_name?.trim() || !s.seller_phone?.trim()) {
      return res.status(400).json({ error: 'বিক্রেতার নাম ও মোবাইল নম্বর আবশ্যক।' });
    }
    const sellerPhoto = s.seller_photo_url ? saveBase64Image(s.seller_photo_url) : '';
    const propertyPhotos = Array.isArray(s.property_photos)
      ? s.property_photos.map(saveBase64Image).filter(Boolean)
      : [];
    const now = new Date().toISOString();
    const info = db
      .prepare(`
        INSERT INTO sellers (seller_name, seller_phone, seller_address, seller_photo_url, property_type, property_district, property_area, property_address, property_photos_json, asking_price, property_size, notes, is_demo, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      `)
      .run(
        s.seller_name.trim(),
        s.seller_phone.trim(),
        (s.seller_address || '').trim(),
        sellerPhoto,
        s.property_type || 'জমি',
        (s.property_district || '').trim(),
        (s.property_area || '').trim(),
        (s.property_address || '').trim(),
        JSON.stringify(propertyPhotos),
        Number(s.asking_price) || 0,
        (s.property_size || '').trim(),
        (s.notes || '').trim(),
        now,
        now
      );
    const created = db.prepare('SELECT * FROM sellers WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json(formatSeller(created));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/sellers/:id', requirePinIfEnabled, (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM sellers WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'বিক্রেতা পাওয়া যায়নি।' });

    const s = req.body || {};
    if (!s.seller_name?.trim() || !s.seller_phone?.trim()) {
      return res.status(400).json({ error: 'বিক্রেতার নাম ও মোবাইল নম্বর আবশ্যক।' });
    }
    const nextSellerPhoto = s.seller_photo_url ? saveBase64Image(s.seller_photo_url) : '';
    if (existing.seller_photo_url && existing.seller_photo_url !== nextSellerPhoto) {
      removeUploadIfUnused(existing.seller_photo_url);
    }

    const prevPropPhotos = safeJsonParse(existing.property_photos_json, []);
    const nextPropPhotos = Array.isArray(s.property_photos)
      ? s.property_photos.map(saveBase64Image).filter(Boolean)
      : [];
    for (const oldUrl of prevPropPhotos) {
      if (!nextPropPhotos.includes(oldUrl)) removeUploadIfUnused(oldUrl);
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE sellers
      SET seller_name = ?, seller_phone = ?, seller_address = ?, seller_photo_url = ?, property_type = ?, property_district = ?, property_area = ?, property_address = ?, property_photos_json = ?, asking_price = ?, property_size = ?, notes = ?, is_demo = 0, updated_at = ?
      WHERE id = ?
    `).run(
      s.seller_name.trim(),
      s.seller_phone.trim(),
      (s.seller_address || '').trim(),
      nextSellerPhoto,
      s.property_type || 'জমি',
      (s.property_district || '').trim(),
      (s.property_area || '').trim(),
      (s.property_address || '').trim(),
      JSON.stringify(nextPropPhotos),
      Number(s.asking_price) || 0,
      (s.property_size || '').trim(),
      (s.notes || '').trim(),
      now,
      id
    );
    const updated = db.prepare('SELECT * FROM sellers WHERE id = ?').get(id);
    res.json(formatSeller(updated));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/sellers/:id', requirePinIfEnabled, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM sellers WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'বিক্রেতা পাওয়া যায়নি।' });
  db.prepare('DELETE FROM sellers WHERE id = ?').run(id);
  if (existing.seller_photo_url) removeUploadIfUnused(existing.seller_photo_url);
  for (const url of safeJsonParse(existing.property_photos_json, [])) {
    removeUploadIfUnused(url);
  }
  res.json({ ok: true });
});

// Purchased Properties CRUD
app.post('/api/purchased', requirePinIfEnabled, (req, res) => {
  try {
    const p = req.body || {};
    if (!p.district?.trim() || !p.area?.trim() || !p.deed_number?.trim()) {
      return res.status(400).json({ error: 'জেলা, এলাকা এবং দলিল নম্বর আবশ্যক।' });
    }
    const photos = Array.isArray(p.photos)
      ? p.photos.map(saveBase64Image).filter(Boolean)
      : [];
    const now = new Date().toISOString();
    const info = db
      .prepare(`
        INSERT INTO purchased_properties (title, property_type, district, area, address, house_number, deed_number, khatian_dag, purchase_date, purchase_price, property_size, photos_json, notes, is_demo, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      `)
      .run(
        (p.title || `${p.area.trim()} ${p.property_type || 'জমি'}`).trim(),
        p.property_type || 'জমি',
        p.district.trim(),
        p.area.trim(),
        (p.address || '').trim(),
        (p.house_number || '').trim(),
        p.deed_number.trim(),
        (p.khatian_dag || '').trim(),
        (p.purchase_date || '').trim(),
        Number(p.purchase_price) || 0,
        (p.property_size || '').trim(),
        JSON.stringify(photos),
        (p.notes || '').trim(),
        now,
        now
      );
    const created = db
      .prepare('SELECT * FROM purchased_properties WHERE id = ?')
      .get(info.lastInsertRowid);
    res.status(201).json(formatPurchased(created));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/purchased/:id', requirePinIfEnabled, (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM purchased_properties WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'সম্পত্তি পাওয়া যায়নি।' });

    const p = req.body || {};
    if (!p.district?.trim() || !p.area?.trim() || !p.deed_number?.trim()) {
      return res.status(400).json({ error: 'জেলা, এলাকা এবং দলিল নম্বর আবশ্যক।' });
    }
    const prevPhotos = safeJsonParse(existing.photos_json, []);
    const nextPhotos = Array.isArray(p.photos)
      ? p.photos.map(saveBase64Image).filter(Boolean)
      : [];
    for (const oldUrl of prevPhotos) {
      if (!nextPhotos.includes(oldUrl)) removeUploadIfUnused(oldUrl);
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE purchased_properties
      SET title = ?, property_type = ?, district = ?, area = ?, address = ?, house_number = ?, deed_number = ?, khatian_dag = ?, purchase_date = ?, purchase_price = ?, property_size = ?, photos_json = ?, notes = ?, is_demo = 0, updated_at = ?
      WHERE id = ?
    `).run(
      (p.title || `${p.area.trim()} ${p.property_type || 'জমি'}`).trim(),
      p.property_type || 'জমি',
      p.district.trim(),
      p.area.trim(),
      (p.address || '').trim(),
      (p.house_number || '').trim(),
      p.deed_number.trim(),
      (p.khatian_dag || '').trim(),
      (p.purchase_date || '').trim(),
      Number(p.purchase_price) || 0,
      (p.property_size || '').trim(),
      JSON.stringify(nextPhotos),
      (p.notes || '').trim(),
      now,
      id
    );
    const updated = db.prepare('SELECT * FROM purchased_properties WHERE id = ?').get(id);
    res.json(formatPurchased(updated));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/purchased/:id', requirePinIfEnabled, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM purchased_properties WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'সম্পত্তি পাওয়া যায়নি।' });
  db.prepare('DELETE FROM purchased_properties WHERE id = ?').run(id);
  for (const url of safeJsonParse(existing.photos_json, [])) {
    removeUploadIfUnused(url);
  }
  res.json({ ok: true });
});

// Settings, Demo & Backup
app.put('/api/settings', requirePinIfEnabled, (req, res) => {
  const { app_title, app_subtitle, owner_name, owner_phone, pin_code, clear_pin } = req.body || {};
  const payload = {};
  if (app_title !== undefined) payload.app_title = app_title;
  if (app_subtitle !== undefined) payload.app_subtitle = app_subtitle;
  if (owner_name !== undefined) payload.owner_name = owner_name;
  if (owner_phone !== undefined) payload.owner_phone = owner_phone;
  if (clear_pin) {
    payload.pin_code = '';
  } else if (pin_code !== undefined && pin_code !== '') {
    payload.pin_code = String(pin_code).trim();
  }
  const updated = updateSettings(payload);
  res.json({
    ...updated,
    has_pin: Boolean(updated.pin_code),
    pin_code: '',
  });
});

app.post('/api/demo/load', requirePinIfEnabled, (_req, res) => {
  insertDemoData();
  res.json(getBootstrapData());
});

app.post('/api/demo/clear', requirePinIfEnabled, (_req, res) => {
  clearDemoData();
  res.json(getBootstrapData());
});

function embedUploadAsDataUrl(url) {
  if (!url || typeof url !== 'string' || !url.startsWith('/uploads/')) return url || '';
  const fullPath = path.join(UPLOADS_DIR, path.basename(url));
  if (!fs.existsSync(fullPath)) return '';
  const ext = path.extname(fullPath).toLowerCase().replace('.', '');
  const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  const base64 = fs.readFileSync(fullPath).toString('base64');
  return `data:${mime};base64,${base64}`;
}

app.get('/api/backup', requirePinIfEnabled, (_req, res) => {
  const data = getBootstrapData();
  const backup = {
    version: 1,
    exported_at: new Date().toISOString(),
    settings: data.settings,
    buyers: data.buyers.map((b) => ({
      ...b,
      photo_url: embedUploadAsDataUrl(b.photo_url),
    })),
    sellers: data.sellers.map((s) => ({
      ...s,
      seller_photo_url: embedUploadAsDataUrl(s.seller_photo_url),
      property_photos: (s.property_photos || []).map(embedUploadAsDataUrl).filter(Boolean),
    })),
    purchased: data.purchased.map((p) => ({
      ...p,
      photos: (p.photos || []).map(embedUploadAsDataUrl).filter(Boolean),
    })),
  };
  res.setHeader('Content-Disposition', 'attachment; filename="property-notebook-backup.json"');
  res.json(backup);
});

app.post('/api/restore', requirePinIfEnabled, (req, res) => {
  try {
    const payload = req.body || {};
    if (!Array.isArray(payload.buyers) || !Array.isArray(payload.sellers) || !Array.isArray(payload.purchased)) {
      return res.status(400).json({ error: 'ব্যাকআপ ফাইলটি সঠিক ফরম্যাটে নেই।' });
    }
    const now = new Date().toISOString();

    const insertBuyer = db.prepare(`
      INSERT INTO buyers (name, phone, address, property_type, preferred_district, preferred_area, budget, photo_url, notes, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `);
    for (const b of payload.buyers) {
      const photo = b.photo_url ? saveBase64Image(b.photo_url) : '';
      insertBuyer.run(
        b.name || 'নামহীন',
        b.phone || '',
        b.address || '',
        b.property_type || 'জমি',
        b.preferred_district || '',
        b.preferred_area || '',
        Number(b.budget) || 0,
        photo,
        b.notes || '',
        b.created_at || now,
        now
      );
    }

    const insertSeller = db.prepare(`
      INSERT INTO sellers (seller_name, seller_phone, seller_address, seller_photo_url, property_type, property_district, property_area, property_address, property_photos_json, asking_price, property_size, notes, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `);
    for (const s of payload.sellers) {
      const sp = s.seller_photo_url ? saveBase64Image(s.seller_photo_url) : '';
      const pp = Array.isArray(s.property_photos)
        ? s.property_photos.map(saveBase64Image).filter(Boolean)
        : [];
      insertSeller.run(
        s.seller_name || 'নামহীন',
        s.seller_phone || '',
        s.seller_address || '',
        sp,
        s.property_type || 'জমি',
        s.property_district || '',
        s.property_area || '',
        s.property_address || '',
        JSON.stringify(pp),
        Number(s.asking_price) || 0,
        s.property_size || '',
        s.notes || '',
        s.created_at || now,
        now
      );
    }

    const insertPurchased = db.prepare(`
      INSERT INTO purchased_properties (title, property_type, district, area, address, house_number, deed_number, khatian_dag, purchase_date, purchase_price, property_size, photos_json, notes, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `);
    for (const p of payload.purchased) {
      const photos = Array.isArray(p.photos)
        ? p.photos.map(saveBase64Image).filter(Boolean)
        : [];
      insertPurchased.run(
        p.title || '',
        p.property_type || 'জমি',
        p.district || 'ঢাকা',
        p.area || '',
        p.address || '',
        p.house_number || '',
        p.deed_number || 'নাই',
        p.khatian_dag || '',
        p.purchase_date || '',
        Number(p.purchase_price) || 0,
        p.property_size || '',
        JSON.stringify(photos),
        p.notes || '',
        p.created_at || now,
        now
      );
    }

    res.json(getBootstrapData());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Real Estate Notebook server listening on http://localhost:${PORT}`);
});
