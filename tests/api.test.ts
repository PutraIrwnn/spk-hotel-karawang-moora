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
    assert.equal(health.userVersion, 1);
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
