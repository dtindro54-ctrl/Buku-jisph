/**
 * Kontrak Pengujian Firestore Security Rules ("Dirty Dozen")
 * Sesuai spesifikasi di /security_spec.md.
 *
 * Dapat dijalankan bersamaan dengan `npm run test:security` dan
 * diverifikasi lint menggunakan `npx eslint firestore.rules`.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const rulesSource = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');

test('Dirty Dozen #1-3: Order create/update menolak self-approve dan manipulasi nominal', () => {
  assert.match(rulesSource, /incoming\(\)\.status == 'pending_payment'/);
  assert.match(rulesSource, /incoming\(\)\.totalAmount == existing\(\)\.totalAmount/);
  assert.match(rulesSource, /incoming\(\)\.items == existing\(\)\.items/);
});

test('Dirty Dozen #4-5: Order menolak spoofing userId dan IDOR lintas pembeli', () => {
  assert.match(rulesSource, /incoming\(\)\.userId == request\.auth\.uid/);
  assert.match(rulesSource, /existing\(\)\.userId == request\.auth\.uid \|\| isAdmin\(\)/);
});

test('Dirty Dozen #6-7: Users memblokir field role/isAdmin dan mengisolasi PII', () => {
  assert.match(
    rulesSource,
    /data\.keys\(\)\.hasOnly\(\['uid', 'displayName', 'email', 'createdAt'\]\)/
  );
  assert.match(rulesSource, /allow get: if isValidId\(userId\) && isSignedIn\(\) && \(request\.auth\.uid == userId \|\| isAdmin\(\)\);/);
});

test('Dirty Dozen #8-9: Validasi ketat hasOnly dan email_verified == true untuk admin', () => {
  assert.match(rulesSource, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesSource, /data\.keys\(\)\.hasOnly\(/);
});

test('Dirty Dozen #10-12: DownloadLog terikat order approved, ID divalidasi, audit log immutable', () => {
  assert.match(rulesSource, /isValidId\(/);
  assert.match(
    rulesSource,
    /get\(\/databases\/\$\(database\)\/documents\/orders\/\$\(incoming\(\)\.orderId\)\)\.data\.status == 'approved'/
  );
  assert.match(rulesSource, /match \/adminLogs\/\{logId\}[\s\S]*allow update, delete: if false;/);
});

test('Dirty Dozen #13: Wishlists membatasi akses pemilik, ID deterministik, timestamp server, dan menolak update', () => {
  assert.match(
    rulesSource,
    /data\.keys\(\)\.hasOnly\(\['id', 'userId', 'productId', 'createdAt'\]\)/
  );
  assert.match(rulesSource, /data\.createdAt is timestamp &&\s*data\.createdAt == request\.time/);
  assert.match(
    rulesSource,
    /match \/wishlists\/\{wishlistId\}[\s\S]*allow list: if isSignedIn\(\) && resource\.data\.userId == request\.auth\.uid;/
  );
  assert.match(
    rulesSource,
    /wishlistId == \(request\.auth\.uid \+ '_' \+ incoming\(\)\.productId\)/
  );
  assert.match(rulesSource, /match \/wishlists\/\{wishlistId\}[\s\S]*allow update: if false;/);
});

test('Dirty Dozen #14: Reviews memvalidasi rating 1-5, ID deterministik, timestamp server, dan proteksi kepemilikan', () => {
  assert.match(
    rulesSource,
    /data\.keys\(\)\.hasOnly\(\['id', 'productId', 'userId', 'authorName', 'authorRole', 'rating', 'title', 'comment', 'createdAt', 'updatedAt'\]\)/
  );
  assert.match(rulesSource, /data\.rating is int && data\.rating >= 1 && data\.rating <= 5/);
  assert.match(
    rulesSource,
    /reviewId == \(request\.auth\.uid \+ '_' \+ incoming\(\)\.productId\)/
  );
  assert.match(rulesSource, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(
    rulesSource,
    /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['authorName', 'authorRole', 'rating', 'title', 'comment', 'updatedAt'\]\)/
  );
});

test('Dirty Dozen #15: Newsletter mengisolasi PII hanya untuk admin dan memvalidasi format email pelanggan', () => {
  assert.match(
    rulesSource,
    /data\.keys\(\)\.hasOnly\(\['id', 'email', 'name', 'status', 'source', 'createdAt'\]\)/
  );
  assert.match(
    rulesSource,
    /match \/newsletterSubscribers\/\{subscriberId\}[\s\S]*allow get: if isValidId\(subscriberId\) && isAdmin\(\);/
  );
  assert.match(
    rulesSource,
    /match \/newsletterSubscribers\/\{subscriberId\}[\s\S]*allow list: if isBootstrapAdmin\(\);/
  );
  assert.match(
    rulesSource,
    /match \/newsletterCampaigns\/\{campaignId\}[\s\S]*allow create: if isValidId\(campaignId\) && isAdmin\(\)/
  );
});
