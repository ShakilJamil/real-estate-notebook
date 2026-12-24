import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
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

// 2. Test Multi-User Isolation, Fresh Start (No Demo Data), Photo Upload & Backup/Restore
console.log('--- Running Live Multi-User Server API Tests ---');
const TEST_PORT = 3988;
const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ren-test-'));

const serverProc = spawn(process.execPath, ['--no-warnings', 'server/index.js'], {
  cwd: rootDir,
  env: { ...process.env, PORT: String(TEST_PORT), DATA_DIR: tempDataDir },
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

  // Unauthenticated access must return 401
  const unauthRes = await fetch(`${baseUrl}/api/bootstrap`);
  assert.equal(unauthRes.status, 401);

  // Register User A
  const regARes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      display_name: 'রহিম প্রপার্টিজ',
      identifier: '01711111111',
      password: 'passA',
    }),
  });
  assert.equal(regARes.status, 201);
  const regA = await regARes.json();
  assert.ok(regA.token);
  // New user gets 1 starter demo item in each section
  assert.equal(regA.buyers.length, 1);
  assert.equal(regA.sellers.length, 1);
  assert.equal(regA.purchased.length, 1);
  assert.equal(regA.buyers[0].is_demo, 1);

  const authHeadersA = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${regA.token}`,
  };

  // User A clears starter demo data
  const clearARes = await fetch(`${baseUrl}/api/demo/clear`, {
    method: 'POST',
    headers: authHeadersA,
  });
  assert.equal(clearARes.status, 200);
  const clearedA = await clearARes.json();
  assert.equal(clearedA.buyers.length, 0);
  assert.equal(clearedA.sellers.length, 0);
  assert.equal(clearedA.purchased.length, 0);

  // Register User B
  const regBRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      display_name: 'করিম এস্টেট',
      identifier: '01822222222',
      password: 'passB',
    }),
  });
  assert.equal(regBRes.status, 201);
  const regB = await regBRes.json();
  const authHeadersB = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${regB.token}`,
  };

  // User A customizes site branding
  const setResA = await fetch(`${baseUrl}/api/settings`, {
    method: 'PUT',
    headers: authHeadersA,
    body: JSON.stringify({
      app_title: 'রহিম ল্যান্ড বুক',
      owner_name: 'মোঃ রহিম',
    }),
  });
  assert.equal(setResA.status, 200);

  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  // User A adds Buyer, Seller, Purchased Property
  const createBuyerRes = await fetch(`${baseUrl}/api/buyers`, {
    method: 'POST',
    headers: authHeadersA,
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

  const createSellerRes = await fetch(`${baseUrl}/api/sellers`, {
    method: 'POST',
    headers: authHeadersA,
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
  assert.equal(searchAndRank([createdSeller], 'মিরপুর', getSellerWeightedFields).length, 1);

  const createPurchasedRes = await fetch(`${baseUrl}/api/purchased`, {
    method: 'POST',
    headers: authHeadersA,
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

  // User B must STILL see only their own 1 starter demo record per section and User B's own site title (NOT User A's)
  const bootBRes = await fetch(`${baseUrl}/api/bootstrap`, { headers: authHeadersB });
  const bootB = await bootBRes.json();
  assert.equal(bootB.buyers.length, 1);
  assert.equal(bootB.sellers.length, 1);
  assert.equal(bootB.purchased.length, 1);
  assert.equal(bootB.buyers[0].is_demo, 1);
  assert.equal(bootB.settings.app_title, 'ভূমি ও প্রপার্টি নোটবুক');

  // User B cannot delete User A's buyer
  const forbiddenDel = await fetch(`${baseUrl}/api/buyers/${createdBuyer.id}`, {
    method: 'DELETE',
    headers: authHeadersB,
  });
  assert.equal(forbiddenDel.status, 404);

  // User A downloads backup
  const backupRes = await fetch(`${baseUrl}/api/backup`, { headers: authHeadersA });
  assert.equal(backupRes.status, 200);
  const backupJson = await backupRes.json();
  assert.equal(backupJson.buyers.length, 1);
  assert.equal(backupJson.sellers.length, 1);
  assert.equal(backupJson.purchased.length, 1);
  assert.equal(backupJson.settings.app_title, 'রহিম ল্যান্ড বুক');
  assert.ok(backupJson.buyers[0].photo_url.startsWith('data:image/'));

  // User A clears records via replaceExisting with empty backup, then restores old backup
  await fetch(`${baseUrl}/api/restore`, {
    method: 'POST',
    headers: authHeadersA,
    body: JSON.stringify({ buyers: [], sellers: [], purchased: [], replaceExisting: true }),
  });

  const restoreRes = await fetch(`${baseUrl}/api/restore`, {
    method: 'POST',
    headers: authHeadersA,
    body: JSON.stringify(backupJson),
  });
  assert.equal(restoreRes.status, 200);
  const restored = await restoreRes.json();
  assert.equal(restored.buyers.length, 1);
  assert.equal(restored.sellers.length, 1);
  assert.equal(restored.purchased.length, 1);
  assert.equal(restored.settings.app_title, 'রহিম ল্যান্ড বুক');

  // Restoring same backup a second time should deduplicate (still 1 each)
  const restoreAgainRes = await fetch(`${baseUrl}/api/restore`, {
    method: 'POST',
    headers: authHeadersA,
    body: JSON.stringify(backupJson),
  });
  const restoredAgain = await restoreAgainRes.json();
  assert.equal(restoredAgain.buyers.length, 1);
  assert.equal(restoredAgain.sellers.length, 1);
  assert.equal(restoredAgain.purchased.length, 1);

  console.log('All Live Multi-User Server API Tests Passed!');
} finally {
  serverProc.kill();
  await new Promise((resolve) => {
    serverProc.once('exit', resolve);
    setTimeout(resolve, 1500);
  });
  fs.rmSync(tempDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
