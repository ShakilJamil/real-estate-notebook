import { DatabaseSync } from 'node:sqlite';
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

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS buyers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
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

const defaultSettings = {
  app_title: 'ভূমি ও প্রপার্টি নোটবুক',
  app_subtitle: 'ক্রেতা, বিক্রেতা ও ক্রয়কৃত সম্পত্তির স্মার্ট হিসাব',
  owner_name: 'প্রপার্টি কনসালটেন্ট',
  owner_phone: '',
  pin_code: '',
};

const insertSettingStmt = db.prepare(
  'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
);
for (const [k, v] of Object.entries(defaultSettings)) {
  insertSettingStmt.run(k, v);
}

export function getAllSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const result = { ...defaultSettings };
  for (const row of rows) {
    result[row.key] = row.value;
  }
  return result;
}

export function updateSettings(updates) {
  const stmt = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  for (const [key, value] of Object.entries(updates)) {
    if (key in defaultSettings) {
      stmt.run(key, String(value ?? ''));
    }
  }
  return getAllSettings();
}

export function seedDemoDataIfEmpty() {
  const buyerCount = db.prepare('SELECT COUNT(*) as cnt FROM buyers').get().cnt;
  const sellerCount = db.prepare('SELECT COUNT(*) as cnt FROM sellers').get().cnt;
  const purchasedCount = db.prepare('SELECT COUNT(*) as cnt FROM purchased_properties').get().cnt;

  if (buyerCount > 0 || sellerCount > 0 || purchasedCount > 0) {
    return { seeded: false };
  }

  return insertDemoData();
}

export function insertDemoData() {
  const now = new Date().toISOString();

  const insertBuyer = db.prepare(`
    INSERT INTO buyers (name, phone, address, property_type, preferred_district, preferred_area, budget, photo_url, notes, is_demo, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, '', ?, 1, ?, ?)
  `);

  insertBuyer.run(
    'মোহাম্মদ রফিকুল ইসলাম',
    '01711-223344',
    'বাড়ি-১২, রোড-৪, মিরপুর-১০, ঢাকা',
    'ফ্ল্যাট',
    'ঢাকা',
    'উত্তরা সেক্টর-১০',
    8500000,
    'দক্ষিণমুখী ৩ বেডরুমের ফ্ল্যাট খুঁজছেন, রেডি ফ্ল্যাট অগ্রাধিকার।',
    now,
    now
  );
  insertBuyer.run(
    'সালমা আক্তার',
    '01819-556677',
    'কলেজ রোড, চাষাঢ়া, নারায়ণগঞ্জ',
    'জমি',
    'গাজীপুর',
    'পূবাইল',
    4500000,
    '৫ কাঠা আবাসিক জমি প্রয়োজন, কাগজপত্র একদম ক্লিয়ার হতে হবে।',
    now,
    now
  );
  insertBuyer.run(
    'তানভীর আহমেদ চৌধুরী',
    '01912-889900',
    'নাসিরাবাদ হাউজিং সোসাইটি, চট্টগ্রাম',
    'জমি ও ফ্ল্যাট',
    'ঢাকা',
    'বসুন্ধরা আবাসিক এলাকা',
    16000000,
    'বিনিয়োগের জন্য বড় ফ্ল্যাট অথবা ৩ কাঠা প্লট নিতে আগ্রহী।',
    now,
    now
  );

  const insertSeller = db.prepare(`
    INSERT INTO sellers (seller_name, seller_phone, seller_address, seller_photo_url, property_type, property_district, property_area, property_address, property_photos_json, asking_price, property_size, notes, is_demo, created_at, updated_at)
    VALUES (?, ?, ?, '', ?, ?, ?, ?, '[]', ?, ?, ?, 1, ?, ?)
  `);

  insertSeller.run(
    'হাজী আব্দুল করিম',
    '01715-445566',
    'সেক্টর-১১, উত্তরা, ঢাকা',
    'ফ্ল্যাট',
    'ঢাকা',
    'উত্তরা সেক্টর-১০',
    'রোড-৭, প্লট-২৪, সেক্টর-১০, উত্তরা',
    8200000,
    '১৫০০ বর্গফুট (৩ বেড + গ্যারেজ)',
    'তৃতীয় তলা, লিফট ও জেনারেটর সুবিধা আছে। দাম কিছুটা আলোচনা সাপেক্ষ।',
    now,
    now
  );
  insertSeller.run(
    'মোস্তাফিজুর রহমান',
    '01670-112299',
    'টঙ্গী স্টেশন রোড, গাজীপুর',
    'জমি',
    'গাজীপুর',
    'পূবাইল',
    'মিরের বাজার সংলগ্ন, পূবাইল, গাজীপুর',
    4200000,
    '৫ কাঠা (উঁচু ভিটা জমি)',
    'রাস্তার সাথে ২০ ফিট ফ্রন্টেজ, সিএস ও আরএস পর্চা ঠিক আছে।',
    now,
    now
  );
  insertSeller.run(
    'নাজমুল হুদা',
    '01552-778899',
    'পাঁচলাইশ, চট্টগ্রাম',
    'জমি',
    'চট্টগ্রাম',
    'হালিশহর',
    'ব্লক-বি, রোড-৩, হালিশহর আবাসিক এলাকা',
    12500000,
    '৪ কাঠা কর্নার প্লট',
    'বাউন্ডারি ওয়াল করা, বিদ্যুৎ ও পানির লাইন সংযুক্ত।',
    now,
    now
  );

  const insertPurchased = db.prepare(`
    INSERT INTO purchased_properties (title, property_type, district, area, address, house_number, deed_number, khatian_dag, purchase_date, purchase_price, property_size, photos_json, notes, is_demo, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, 1, ?, ?)
  `);

  insertPurchased.run(
    'মিরপুর-১২ আবাসিক ফ্ল্যাট',
    'ফ্ল্যাট',
    'ঢাকা',
    'মিরপুর-১২',
    'ব্লক-ডি, রোড-৬, পল্লবী, মিরপুর-১২',
    'বাড়ি-১৮/এ (ফ্ল্যাট ৪বি)',
    'দলিল নং-৪৮২৯/২০২৩',
    'আরএস খতিয়ান-৪১২, দাগ-৯০৮',
    '2023-11-15',
    6800000,
    '১২৮০ বর্গফুট',
    'সাব-রেজিস্ট্রি অফিস মিরপুর। মূল দলিল ও নামজারি কপি আলমারির ২য় তাকে।',
    now,
    now
  );
  insertPurchased.run(
    'উত্তরা দক্ষিণখান জমি',
    'জমি',
    'ঢাকা',
    'দক্ষিণখান',
    'আশকোনা মেডিকেল রোড, দক্ষিণখান',
    'প্লট-৭৪',
    'দলিল নং-৭১৯২/২০২৪',
    'বিএস খতিয়ান-৮০৫, দাগ-১২৪৪',
    '2024-06-20',
    5400000,
    '৩.৫ কাঠা',
    'বাউন্ডারি করা আছে। খাজনা ২০২৫ পর্যন্ত পরিশোধিত।',
    now,
    now
  );
  insertPurchased.run(
    'পূবাইল বাগানবাড়ি প্লট',
    'জমি',
    'গাজীপুর',
    'পূবাইল',
    'হারবাইদ, পূবাইল, গাজীপুর সদর',
    'হোল্ডিং-১০৫',
    'দলিল নং-২৩১০/২০২৫',
    'আরএস খতিয়ান-২১৭, দাগ-৫৫১',
    '2025-02-10',
    3600000,
    '৬ কাঠা',
    'পূবাইল সাব-রেজিস্ট্রি অফিস থেকে দলিল সংগ্রহ করতে হবে।',
    now,
    now
  );

  return { seeded: true };
}

export function clearDemoData() {
  db.prepare('DELETE FROM buyers WHERE is_demo = 1').run();
  db.prepare('DELETE FROM sellers WHERE is_demo = 1').run();
  db.prepare('DELETE FROM purchased_properties WHERE is_demo = 1').run();
}
