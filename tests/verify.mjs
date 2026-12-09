import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  searchAndRank,
  getBuyerWeightedFields,
  getSellerWeightedFields,
  getPurchasedWeightedFields,
} from '../src/utils/search.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

// 1. Test Search Engine (Single letter, Bangla/English digits, phonetic aliases, deed numbers)
console.log('--- Running Search Engine Tests ---');
const sampleBuyers = [
  { id: 1, name: 'মোহাম্মদ রফিকুল ইসলাম', phone: '01711-223344', preferred_district: 'ঢাকা', preferred_area: 'উত্তরা', property_type: 'ফ্ল্যাট', budget: 8500000, address: '', notes: '' },
  { id: 2, name: 'সালমা আক্তার', phone: '01819-556677', preferred_district: 'গাজীপুর', preferred_area: 'পূবাইল', property_type: 'জমি', budget: 4500000, address: '', notes: '' },
];

const singleLetterRes = searchAndRank(sampleBuyers, 'র', getBuyerWeightedFields);
assert.equal(singleLetterRes.length, 2);
assert.equal(singleLetterRes[0].item.id, 1);
assert.equal(searchAndRank(sampleBuyers, '০১৭১১', getBuyerWeightedFields)[0].item.id, 1);
assert.equal(searchAndRank(sampleBuyers, 'dhaka', getBuyerWeightedFields)[0].item.id, 1);
assert.equal(searchAndRank(sampleBuyers, 'pubail', getBuyerWeightedFields)[0].item.id, 2);

const samplePurchased = [
  { id: 1, title: 'মিরপুর ফ্ল্যাট', property_type: 'ফ্ল্যাট', district: 'ঢাকা', area: 'মিরপুর-১২', house_number: 'বাড়ি-১৮/এ', deed_number: 'দলিল নং-৪৮২৯/২০২৩', address: '', khatian_dag: '', notes: '' },
  { id: 2, title: 'পূবাইল জমি', property_type: 'জমি', district: 'গাজীপুর', area: 'পূবাইল', house_number: 'প্লট-১০৫', deed_number: 'দলিল নং-২৩১০/২০২৫', address: '', khatian_dag: '', notes: '' },
];

assert.equal(searchAndRank(samplePurchased, '৪৮২৯', getPurchasedWeightedFields)[0].item.id, 1);
assert.equal(searchAndRank(samplePurchased, '2310', getPurchasedWeightedFields)[0].item.id, 2);
assert.equal(searchAndRank(samplePurchased, '১৮', getPurchasedWeightedFields)[0].item.id, 1);
console.log('Search Engine Tests Passed!');

// 2. Test Live Server + SQLite API + Photo Upload + Cleanup
console.log('--- Running Live Server API Tests ---');
const TEST_PORT = 3987;
const serverProc = spawn(process.execPath, ['--no-warnings', 'server/index.js'], {
  cwd: rootDir,
  env: { ...process.env, PORT: String(TEST_PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLogs = '';
serverProc.stdout.on('data', (d) => { serverLogs += d.toString(); });
serverProc.stderr.on('data', (d) => { serverLogs += d.toString(); });

async function waitForServer() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${TEST_PORT}/api/health`);
      if (res.ok) return;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new Error(`Server did not start in time. Logs:\n${serverLogs}`);
}

try {
  await waitForServer();
  const baseUrl = `http://127.0.0.1:${TEST_PORT}`;

  // Bootstrap
  const bootRes = await fetch(`${baseUrl}/api/bootstrap`);
  assert.equal(bootRes.status, 200);
  const boot = await bootRes.json();
  assert.ok(Array.isArray(boot.buyers));
  assert.ok(Array.isArray(boot.sellers));
  assert.ok(Array.isArray(boot.purchased));

  // Tiny 1x1 PNG base64
  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  // Create Buyer with photo
  const createBuyerRes = await fetch(`${baseUrl}/api/buyers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'টেস্ট ক্রেতা',
      phone: '01700000001',
      address: 'ঢাকা',
      property_type: 'জমি',
      preferred_district: 'ঢাকা',
      preferred_area: 'উত্তরা',
      budget: 5000000,
      photo_url: tinyPng,
    }),
  });
  assert.equal(createBuyerRes.status, 201);
  const createdBuyer = await createBuyerRes.json();
  assert.ok(createdBuyer.photo_url.startsWith('/uploads/'));

  // Verify uploaded photo is served
  const photoRes = await fetch(`${baseUrl}${createdBuyer.photo_url}`);
  assert.equal(photoRes.status, 200);

  // Create Seller with property photo
  const createSellerRes = await fetch(`${baseUrl}/api/sellers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      seller_name: 'টেস্ট বিক্রেতা',
      seller_phone: '01800000002',
      property_type: 'ফ্ল্যাট',
      property_district: 'ঢাকা',
      property_area: 'মিরপুর',
      property_photos: [tinyPng],
      asking_price: 7500000,
    }),
  });
  assert.equal(createSellerRes.status, 201);
  const createdSeller = await createSellerRes.json();
  assert.equal(createdSeller.property_photos.length, 1);

  // Create Purchased Property with deed number
  const createPurchasedRes = await fetch(`${baseUrl}/api/purchased`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'টেস্ট জমি',
      property_type: 'জমি',
      district: 'কুমিল্লা',
      area: 'কান্দিরপাড়',
      house_number: 'প্লট-৯৯',
      deed_number: 'দলিল-৯৯৮৮/২০২৬',
      photos: [tinyPng],
    }),
  });
  assert.equal(createPurchasedRes.status, 201);
  const createdPurchased = await createPurchasedRes.json();
  assert.equal(createdPurchased.deed_number, 'দলিল-৯৯৮৮/২০২৬');

  // Cleanup test records
  assert.equal((await fetch(`${baseUrl}/api/buyers/${createdBuyer.id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await fetch(`${baseUrl}/api/sellers/${createdSeller.id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await fetch(`${baseUrl}/api/purchased/${createdPurchased.id}`, { method: 'DELETE' })).status, 200);

  // Also test seller search fields helper
  assert.equal(searchAndRank([createdSeller], 'মিরপুর', getSellerWeightedFields).length, 1);

  console.log('All Live Server API Tests Passed!');
} finally {
  serverProc.kill();
}
