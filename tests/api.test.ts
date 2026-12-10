import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { openDatabase, closeDatabaseGracefully } from '../server/src/db/connection.ts';
import { migrateAndSeed, resetCatalogToBaseline } from '../server/src/db/migrate-and-seed.ts';
import {
  ConflictError,
  createHotel,
  deleteHotel,
  getAllHotelsWithFacilities,
  getCriteriaWeights,
  getDbHealth,
  getLatestRevisions,
} from '../server/src/db/repository.ts';

function makeTempDbPath(label: string): { dir: string; dbPath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `spk-${label}-`));
  return { dir, dbPath: path.join(dir, 'spk_hotel.db') };
}

test('SQLite migration seeds 10 hotels, preserves monotonic codes across delete, enforces <=2 guard, and resets checksum identically', () => {
  const { dir, dbPath } = makeTempDbPath('repo');
  const db = openDatabase(dbPath);
  try {
    migrateAndSeed(db, { adminUsername: 'admin', adminPassword: 'test-password' });
    const health = getDbHealth(db, false);
    assert.equal(health.quickCheckOk, true);
    assert.equal(health.foreignKeys, true);
    assert.equal(health.journalMode.toLowerCase(), 'wal');
    assert.equal(health.userVersion, 2);
    assert.equal(health.hotelCount, 10);

    const initialRevs = getLatestRevisions(db, 5);
    assert.equal(initialRevs.length, 1);
    const seedChecksum = initialRevs[0]!.checksum;
    assert.equal(seedChecksum.length, 12);
    assert.equal(initialRevs[0]!.maxHotelNum, 10);

    // Create A11
    const a11 = createHotel(db, {
      name: 'Hotel Uji Karawang',
      paperAlias: null,
      area: 'Karawang Barat',
      address: 'Jl. Uji No. 11, Karawang Barat',
      roomRateIdr: 500_000,
      tollDistanceKm: 2.0,
      nearestTollGate: 'GT Karawang Barat',
      reviewRating: 4.3,
      starClass: 3,
      latitude: -6.33,
      longitude: 107.29,
      facilities: ['wifi_cepat', 'parkir', 'restoran_sarapan'],
    });
    assert.equal(a11.code, 'A11');

    // Delete A11 -> next created must be A12 (never recycle A11)
    deleteHotel(db, a11.id);
    const a12 = createHotel(db, {
      name: 'Hotel Uji Dua Belas',
      paperAlias: null,
      area: 'Cikampek',
      address: 'Jl. Ahmad Yani Cikampek No. 12',
      roomRateIdr: 450_000,
      tollDistanceKm: 4.2,
      nearestTollGate: 'GT Karawang Timur',
      reviewRating: 4.1,
      starClass: 3,
      latitude: -6.42,
      longitude: 107.48,
      facilities: ['wifi_cepat', 'parkir'],
    });
    assert.equal(a12.code, 'A12');

    // Reset baseline restores 10 hotels and identical canonical checksum & maxHotelNum=10
    const resetRev = resetCatalogToBaseline(db);
    assert.equal(resetRev.checksum, seedChecksum);
    assert.equal(resetRev.maxHotelNum, 10);
    assert.equal(getAllHotelsWithFacilities(db).length, 10);
    assert.equal(
      getCriteriaWeights(db).reduce((sum, w) => sum + w.weightPct, 0),
      100,
    );

    const a11AfterReset = createHotel(db, {
      name: 'Hotel Pasca Reset',
      paperAlias: null,
      area: 'Telukjambe',
      address: 'Jl. Pasca Reset No. 1',
      roomRateIdr: 400_000,
      tollDistanceKm: 3.0,
      nearestTollGate: 'GT Karawang Barat',
      reviewRating: 4.0,
      starClass: 3,
      latitude: -6.32,
      longitude: 107.3,
      facilities: ['wifi_cepat', 'parkir'],
    });
    assert.equal(a11AfterReset.code, 'A11');

    // Delete down to 2 hotels, then next delete must throw ConflictError
    resetCatalogToBaseline(db);
    const hotels = getAllHotelsWithFacilities(db);
    for (let i = 0; i < 8; i++) {
      deleteHotel(db, hotels[i]!.id);
    }
    const remaining = getAllHotelsWithFacilities(db);
    assert.equal(remaining.length, 2);
    assert.throws(() => deleteHotel(db, remaining[0]!.id), ConflictError);
    assert.equal(getAllHotelsWithFacilities(db).length, 2);
  } finally {
    closeDatabaseGracefully(db);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

import { createApp } from '../server/src/app.ts';
import { loadConfig } from '../server/src/config.ts';

test('Hono REST API enforces auth, handles MOORA audit/CSV formula safety, CRUD/weights/reset, and JSON 404s', async () => {
  const { dir, dbPath } = makeTempDbPath('http');
  const db = openDatabase(dbPath);
  const config = loadConfig({
    dbPath,
    adminUsername: 'admin',
    adminPassword: 'karawang-test-password',
    nodeEnv: 'development',
    showDemoHint: true,
    cookieSecure: false,
  });

  try {
    migrateAndSeed(db, { adminUsername: config.adminUsername, adminPassword: config.adminPassword });
    const app = createApp(db, config);

    // Health check
    const healthRes = await app.request('/api/health');
    assert.equal(healthRes.status, 200);
    const healthBody = (await healthRes.json()) as {
      status: string;
      hotelCount: number;
      foreignKeys: boolean;
      journalMode: string;
    };
    assert.equal(healthBody.status, 'ok');
    assert.equal(healthBody.hotelCount, 10);
    assert.equal(healthBody.foreignKeys, true);
    assert.equal(healthBody.journalMode.toLowerCase(), 'wal');

    // Unmatched /api/* returns JSON 404 (never HTML)
    const missingApiRes = await app.request('/api/nonexistent');
    assert.equal(missingApiRes.status, 404);
    assert.ok(missingApiRes.headers.get('content-type')?.includes('application/json'));

    // Bootstrap
    const bootRes = await app.request('/api/bootstrap');
    assert.equal(bootRes.status, 200);
    const bootBody = (await bootRes.json()) as {
      hotels: unknown[];
      activeWeights: unknown[];
      periods: Array<{ periodKey: string; sourceKind: string }>;
      defaultPeriodKey: string;
    };
    assert.equal(bootBody.hotels.length, 10);
    assert.equal(bootBody.activeWeights.length, 5);
    assert.equal(bootBody.defaultPeriodKey, '2026-11');
    assert.deepEqual(
      bootBody.periods.map((p) => p.periodKey),
      ['2026-11', '2026-12', '2027-01'],
    );

    // Period-aware audit shows fluctuating Rank #1 across months
    const decAuditRes = await app.request('/api/moora/audit?source=active&period=2026-12');
    assert.equal(decAuditRes.status, 200);
    const decAuditBody = (await decAuditRes.json()) as {
      periodKey: string;
      results: Array<{ rank: number; hotel: { code: string } }>;
    };
    assert.equal(decAuditBody.periodKey, '2026-12');
    assert.equal(decAuditBody.results[0]!.hotel.code, 'A6');

    const janAuditRes = await app.request('/api/moora/audit?source=active&period=2027-01');
    assert.equal(janAuditRes.status, 200);
    const janAuditBody = (await janAuditRes.json()) as {
      results: Array<{ rank: number; hotel: { code: string } }>;
    };
    assert.equal(janAuditBody.results[0]!.hotel.code, 'A8');

    const badPeriodRes = await app.request('/api/moora/audit?source=active&period=2099-12');
    assert.equal(badPeriodRes.status, 400);

    // Audit source=custom & validation
    const badAuditRes = await app.request('/api/moora/audit?source=custom&weights=50,50,10,0,0');
    assert.equal(badAuditRes.status, 400);
    const customAuditRes = await app.request('/api/moora/audit?source=custom&weights=45,20,15,10,10');
    assert.equal(customAuditRes.status, 200);

    // Admin me unauthenticated with showDemoHint=true
    const meAnon = await app.request('/api/admin/me');
    assert.equal(meAnon.status, 200);
    assert.deepEqual(await meAnon.json(), { authenticated: false, showDemoHint: true });

    // Admin routes reject unauthenticated access
    const unauthPost = await app.request('/api/admin/hotels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(unauthPost.status, 401);

    // Wrong password rejected
    const badLogin = await app.request('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'wrong' }),
    });
    assert.equal(badLogin.status, 401);

    // Valid login sets HttpOnly cookie
    const goodLogin = await app.request('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'karawang-test-password' }),
    });
    assert.equal(goodLogin.status, 200);
    const setCookie = goodLogin.headers.get('set-cookie') ?? '';
    assert.ok(setCookie.includes('spk_session='));
    assert.ok(setCookie.toLowerCase().includes('httponly'));
    const cookieHeader = setCookie.split(';')[0]!;

    // Authenticated POST hotel with CSV formula payload
    const createRes = await app.request('/api/admin/hotels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({
        name: '=CMD|calc',
        paperAlias: '+SUM(1,2)',
        area: 'Cikampek',
        address: 'Jl. Cikampek Raya No. 99',
        roomRateIdr: 490_000,
        tollDistanceKm: 3.1,
        nearestTollGate: 'GT Karawang Timur',
        reviewRating: 4.1,
        starClass: 3,
        latitude: -6.42,
        longitude: 107.48,
        facilities: ['wifi_cepat', 'parkir', 'restoran_sarapan'],
      }),
    });
    assert.equal(createRes.status, 201);
    const createdHotel = (await createRes.json()) as { id: number; code: string };
    assert.equal(createdHotel.code, 'A11');

    // CSV export with BOM, semicolon delimiter, custom weights, and formula neutralization
    const csvRes = await app.request(
      '/api/moora/export.csv?delimiter=semicolon&source=custom&weights=45,20,15,10,10',
    );
    assert.equal(csvRes.status, 200);
    const csvBytes = new Uint8Array(await csvRes.arrayBuffer());
    assert.deepEqual(Array.from(csvBytes.slice(0, 3)), [0xef, 0xbb, 0xbf]);
    const csvText = new TextDecoder('utf-8', { ignoreBOM: true }).decode(csvBytes);
    assert.ok(csvText.startsWith('\uFEFF'));
    assert.ok(csvText.includes(';'));
    assert.ok(csvText.includes("'=CMD|calc"));
    assert.ok(csvText.includes("'+SUM(1,2)"));

    // Weights batch update validation (400 if sum != 100, 200 if === 100)
    const badWeightsRes = await app.request('/api/admin/criteria/weights', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ C1: 30, C2: 20, C3: 15, C4: 25, C5: 20 }),
    });
    assert.equal(badWeightsRes.status, 400);

    const goodWeightsRes = await app.request('/api/admin/criteria/weights', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ C1: 30, C2: 20, C3: 15, C4: 20, C5: 15 }),
    });
    assert.equal(goodWeightsRes.status, 200);

    // Reset baseline restores 10 hotels and 25/20/15/25/15 weights
    const resetRes = await app.request('/api/admin/reset-baseline', {
      method: 'POST',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(resetRes.status, 200);
    const bootAfterReset = (await (await app.request('/api/bootstrap')).json()) as {
      hotels: unknown[];
      activeWeights: Array<{ weightPct: number }>;
    };
    assert.equal(bootAfterReset.hotels.length, 10);
    assert.deepEqual(
      bootAfterReset.activeWeights.map((w) => w.weightPct),
      [25, 20, 15, 25, 15],
    );

    // Delete guard <= 2 via HTTP (409)
    const currentHotels = bootAfterReset.hotels as Array<{ id: number }>;
    for (let i = 0; i < 8; i++) {
      const delOk = await app.request(`/api/admin/hotels/${currentHotels[i]!.id}`, {
        method: 'DELETE',
        headers: { Cookie: cookieHeader },
      });
      assert.equal(delOk.status, 200);
    }
    const delGuard = await app.request(`/api/admin/hotels/${currentHotels[8]!.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(delGuard.status, 409);

    // Reset back to 10 hotels before testing Period CRUD
    await app.request('/api/admin/reset-baseline', { method: 'POST', headers: { Cookie: cookieHeader } });

    // Period CRUD & baseline lock guard via HTTP
    const createPeriodRes = await app.request('/api/admin/periods', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({
        periodKey: '2027-02',
        label: 'Februari 2027 (Uji Coba)',
        sourceKind: 'observed',
        notes: 'Uji coba periode baru',
        copyFromPeriodKey: '2026-11',
      }),
    });
    assert.equal(createPeriodRes.status, 201);
    const createdPeriod = (await createPeriodRes.json()) as {
      periodKey: string;
      snapshots: Array<{
        hotelCode: string;
        roomRateIdr: number;
        reviewRating: number;
        starClass: number;
        facilities: string[];
      }>;
    };
    assert.equal(createdPeriod.periodKey, '2027-02');
    assert.equal(createdPeriod.snapshots.length, 10);

    // Locked baseline 2026-11 cannot be edited or deleted (409)
    const editLockedRes = await app.request('/api/admin/periods/2026-11', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ snapshots: createdPeriod.snapshots }),
    });
    assert.equal(editLockedRes.status, 409);

    const deleteLockedRes = await app.request('/api/admin/periods/2026-11', {
      method: 'DELETE',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(deleteLockedRes.status, 409);

    // Update & delete custom period 2027-02
    const updatedSnaps = createdPeriod.snapshots.map((s) =>
      s.hotelCode === 'A9' ? { ...s, roomRateIdr: 310_000, reviewRating: 4.9 } : s,
    );
    const updatePeriodRes = await app.request('/api/admin/periods/2027-02', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ label: 'Februari 2027 Revisi', snapshots: updatedSnaps }),
    });
    assert.equal(updatePeriodRes.status, 200);

    const deletePeriodRes = await app.request('/api/admin/periods/2027-02', {
      method: 'DELETE',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(deletePeriodRes.status, 200);

    // Logout
    const logoutRes = await app.request('/api/admin/logout', {
      method: 'POST',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(logoutRes.status, 200);
    const meAfterLogout = await (await app.request('/api/admin/me', { headers: { Cookie: cookieHeader } })).json();
    assert.deepEqual(meAfterLogout, { authenticated: false, showDemoHint: true });
  } finally {
    closeDatabaseGracefully(db);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
