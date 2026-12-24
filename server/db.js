import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'notebook.sqlite');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    phone TEXT DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_settings (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    PRIMARY KEY (user_id, key)
  );

  CREATE TABLE IF NOT EXISTS buyers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT DEFAULT '',
    property_type TEXT NOT NULL DEFAULT 'জমি',
    preferred_district TEXT DEFAULT '',
    preferred_area TEXT DEFAULT '',
    budget REAL DEFAULT 0,
    photo_url TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    is_demo INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sellers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    seller_name TEXT NOT NULL,
    seller_phone TEXT NOT NULL,
    seller_address TEXT DEFAULT '',
    seller_photo_url TEXT DEFAULT '',
    property_type TEXT NOT NULL DEFAULT 'জমি',
    property_district TEXT DEFAULT '',
    property_area TEXT DEFAULT '',
    property_address TEXT DEFAULT '',
    property_photos_json TEXT DEFAULT '[]',
    asking_price REAL DEFAULT 0,
    property_size TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    is_demo INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS purchased_properties (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    title TEXT DEFAULT '',
    property_type TEXT NOT NULL DEFAULT 'জমি',
    district TEXT NOT NULL,
    area TEXT NOT NULL,
    address TEXT DEFAULT '',
    house_number TEXT DEFAULT '',
    deed_number TEXT NOT NULL,
    khatian_dag TEXT DEFAULT '',
    purchase_date TEXT DEFAULT '',
    purchase_price REAL DEFAULT 0,
    property_size TEXT DEFAULT '',
    photos_json TEXT DEFAULT '[]',
    notes TEXT DEFAULT '',
    is_demo INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

// Migrate existing databases cleanly and remove all demo data so every user starts fresh
ensureColumn('buyers', 'user_id', 'INTEGER REFERENCES users(id) ON DELETE CASCADE');
ensureColumn('sellers', 'user_id', 'INTEGER REFERENCES users(id) ON DELETE CASCADE');
ensureColumn('purchased_properties', 'user_id', 'INTEGER REFERENCES users(id) ON DELETE CASCADE');

db.exec(`
  DELETE FROM buyers WHERE is_demo = 1;
  DELETE FROM sellers WHERE is_demo = 1;
  DELETE FROM purchased_properties WHERE is_demo = 1;
`);

export const DEFAULT_USER_SETTINGS = {
  app_title: 'ভূমি ও প্রপার্টি নোটবুক',
  app_subtitle: 'ক্রেতা, বিক্রেতা ও ক্রয়কৃত সম্পত্তির স্মার্ট হিসাব',
  owner_name: 'প্রপার্টি কনসালটেন্ট',
  owner_phone: '',
  pin_code: '',
};

const BN_TO_EN = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizeIdentifier(input) {
  return String(input ?? '')
    .replace(/[০-৯]/g, (d) => BN_TO_EN[d] || d)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function createUser({ identifier, display_name, phone = '', password }) {
  const username = normalizeIdentifier(identifier);
  if (!username || username.length < 3) {
    throw new Error('মোবাইল নম্বর বা ইউজারনেম কমপক্ষে ৩ অক্ষরের হতে হবে।');
  }
  if (!display_name || !display_name.trim()) {
    throw new Error('আপনার নাম বা প্রতিষ্ঠানের নাম লিখুন।');
  }
  if (!password || String(password).length < 4) {
    throw new Error('পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।');
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    throw new Error('এই মোবাইল নম্বর বা ইউজারনেম দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। অনুগ্রহ করে লগইন করুন।');
  }

  const now = new Date().toISOString();
  const passwordHash = hashPassword(password);
  const cleanPhone = (phone || '').trim() || (/^[0-9+\-]+$/.test(username) ? username : '');

  const info = db
    .prepare(
      'INSERT INTO users (username, display_name, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .run(username, display_name.trim(), cleanPhone, passwordHash, now);

  const userId = Number(info.lastInsertRowid);
  updateUserSettings(userId, {
    app_title: DEFAULT_USER_SETTINGS.app_title,
    app_subtitle: DEFAULT_USER_SETTINGS.app_subtitle,
    owner_name: display_name.trim(),
    owner_phone: cleanPhone,
    pin_code: '',
  });

  return getUserById(userId);
}

export function getUserById(id) {
  return db
    .prepare('SELECT id, username, display_name, phone, created_at FROM users WHERE id = ?')
    .get(id);
}

export function authenticateUser(identifier, password) {
  const username = normalizeIdentifier(identifier);
  if (!username || !password) return null;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user) return null;
  if (!verifyPassword(password, user.password_hash)) return null;
  return {
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    phone: user.phone,
    created_at: user.created_at,
  };
}

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date().toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    now
  );
  return token;
}

export function getUserBySession(token) {
  if (!token) return null;
  const row = db
    .prepare(`
      SELECT u.id, u.username, u.display_name, u.phone, u.created_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ?
    `)
    .get(token);
  return row || null;
}

export function deleteSession(token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function getUserSettings(userId) {
  const rows = db
    .prepare('SELECT key, value FROM user_settings WHERE user_id = ?')
    .all(userId);
  const result = { ...DEFAULT_USER_SETTINGS };
  for (const row of rows) {
    result[row.key] = row.value;
  }
  return result;
}

export function updateUserSettings(userId, updates) {
  const stmt = db.prepare(`
    INSERT INTO user_settings (user_id, key, value)
    VALUES (?, ?, ?)
    ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value
  `);
  for (const [key, value] of Object.entries(updates)) {
    if (key in DEFAULT_USER_SETTINGS) {
      stmt.run(userId, key, String(value ?? ''));
    }
  }
  return getUserSettings(userId);
}
