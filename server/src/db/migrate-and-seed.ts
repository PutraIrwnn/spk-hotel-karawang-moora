import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  INITIAL_EVALUATION_PERIODS,
  PAPER_BASELINE_HOTELS,
  PAPER_DEFAULT_WEIGHTS,
} from '../../../shared/baseline.ts';
import type { HotelRecord, RevisionMeta } from '../../../shared/types.ts';
import { cloneRow, runInTransaction } from './connection.ts';
import { computeCatalogChecksum, recordRevision } from './repository.ts';

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

const SCHEMA_V1_DDL = `
CREATE TABLE IF NOT EXISTS hotels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  paper_alias TEXT,
  area TEXT NOT NULL,
  address TEXT NOT NULL,
  room_rate_idr INTEGER NOT NULL CHECK (room_rate_idr > 0),
  toll_distance_km REAL NOT NULL CHECK (toll_distance_km >= 0),
  nearest_toll_gate TEXT NOT NULL CHECK (nearest_toll_gate IN ('GT Karawang Barat', 'GT Karawang Timur')),
  review_rating REAL NOT NULL CHECK (review_rating >= 1.0 AND review_rating <= 5.0),
  star_class INTEGER NOT NULL CHECK (star_class >= 1 AND star_class <= 5),
  latitude REAL NOT NULL CHECK (latitude >= -6.60 AND latitude <= -5.90),
  longitude REAL NOT NULL CHECK (longitude >= 107.00 AND longitude <= 107.75),
  data_observed_at TEXT NOT NULL,
  is_baseline INTEGER NOT NULL DEFAULT 0 CHECK (is_baseline IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS hotel_facilities (
  hotel_id INTEGER NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  facility_key TEXT NOT NULL CHECK (facility_key IN (
    'kolam_renang', 'restoran_sarapan', 'gym_spa', 'ruang_pertemuan',
    'wifi_cepat', 'layanan_antar_jemput', 'parkir', 'fasilitas_premium'
  )),
  PRIMARY KEY (hotel_id, facility_key)
);

CREATE TABLE IF NOT EXISTS criteria_weights (
  code TEXT PRIMARY KEY CHECK (code IN ('C1', 'C2', 'C3', 'C4', 'C5')),
  name TEXT NOT NULL,
  attr_type TEXT NOT NULL CHECK (attr_type IN ('cost', 'benefit')),
  weight_pct INTEGER NOT NULL CHECK (weight_pct >= 0 AND weight_pct <= 100),
  paper_weight_pct INTEGER NOT NULL CHECK (paper_weight_pct >= 0 AND paper_weight_pct <= 100),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS admin_users (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  username TEXT NOT NULL UNIQUE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS workspace_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  checksum TEXT NOT NULL,
  max_hotel_num INTEGER NOT NULL DEFAULT 10,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

const SCHEMA_V2_DDL = `
CREATE TABLE IF NOT EXISTS evaluation_periods (
  period_key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  source_kind TEXT NOT NULL CHECK (source_kind IN ('baseline', 'simulation', 'observed')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS period_hotel_snapshots (
  period_key TEXT NOT NULL REFERENCES evaluation_periods(period_key) ON DELETE CASCADE,
  hotel_code TEXT NOT NULL,
  room_rate_idr INTEGER NOT NULL CHECK (room_rate_idr > 0),
  review_rating REAL NOT NULL CHECK (review_rating >= 1.0 AND review_rating <= 5.0),
  star_class INTEGER NOT NULL CHECK (star_class >= 1 AND star_class <= 5),
  facilities_json TEXT NOT NULL,
  PRIMARY KEY (period_key, hotel_code)
);
`;

function insertInitialPeriods(db: DatabaseSync): void {
  const insertPeriod = db.prepare(`
    INSERT INTO evaluation_periods (period_key, label, source_kind, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertSnapshot = db.prepare(`
    INSERT INTO period_hotel_snapshots (
      period_key, hotel_code, room_rate_idr, review_rating, star_class, facilities_json
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const period of INITIAL_EVALUATION_PERIODS) {
    insertPeriod.run(
      period.periodKey,
      period.label,
      period.sourceKind,
      period.notes,
      period.createdAt,
      period.updatedAt,
    );
    for (const snap of period.snapshots) {
      insertSnapshot.run(
        period.periodKey,
        snap.hotelCode,
        snap.roomRateIdr,
        snap.reviewRating,
        snap.starClass,
        JSON.stringify(snap.facilities),
      );
    }
  }
}

function insertBaselineData(db: DatabaseSync): void {
  const insertWeight = db.prepare(`
    INSERT INTO criteria_weights (code, name, attr_type, weight_pct, paper_weight_pct, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'))
  `);
  for (const w of PAPER_DEFAULT_WEIGHTS) {
    insertWeight.run(w.code, w.name, w.attrType, w.weightPct, w.paperWeightPct);
  }

  const insertHotel = db.prepare(`
    INSERT INTO hotels (
      code, name, paper_alias, area, address,
      room_rate_idr, toll_distance_km, nearest_toll_gate,
      review_rating, star_class, latitude, longitude,
      data_observed_at, is_baseline
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  const insertFacility = db.prepare(`
    INSERT INTO hotel_facilities (hotel_id, facility_key) VALUES (?, ?)
  `);

  for (const hotel of PAPER_BASELINE_HOTELS) {
    const info = insertHotel.run(
      hotel.code,
      hotel.name,
      hotel.paperAlias,
      hotel.area,
      hotel.address,
      hotel.roomRateIdr,
      hotel.tollDistanceKm,
      hotel.nearestTollGate,
      hotel.reviewRating,
      hotel.starClass,
      hotel.latitude,
      hotel.longitude,
      hotel.dataObservedAt,
    );
    const hotelId = Number(info.lastInsertRowid);
    for (const fac of hotel.facilities) {
      insertFacility.run(hotelId, fac);
    }
  }
}

export function migrateAndSeed(
  db: DatabaseSync,
  adminCreds: { adminUsername: string; adminPassword: string },
): void {
  const versionRow = cloneRow<{ user_version: number }>(db.prepare('PRAGMA user_version;').get());
  if (versionRow.user_version < 1) {
    runInTransaction(db, () => {
      db.exec(SCHEMA_V1_DDL);
      db.exec('PRAGMA user_version = 1;');
    });
  }

  const postV1Row = cloneRow<{ user_version: number }>(db.prepare('PRAGMA user_version;').get());
  if (postV1Row.user_version < 2) {
    runInTransaction(db, () => {
      db.exec(SCHEMA_V2_DDL);
      db.exec('PRAGMA user_version = 2;');
    });
  }

  runInTransaction(db, () => {
    const adminCount = cloneRow<{ cnt: number }>(
      db.prepare('SELECT COUNT(*) AS cnt FROM admin_users').get(),
    ).cnt;
    if (adminCount === 0) {
      const { salt, hash } = hashPassword(adminCreds.adminPassword);
      db.prepare(`
        INSERT INTO admin_users (id, username, password_salt, password_hash)
        VALUES (1, ?, ?, ?)
      `).run(adminCreds.adminUsername, salt, hash);
    }

    const hotelCount = cloneRow<{ cnt: number }>(
      db.prepare('SELECT COUNT(*) AS cnt FROM hotels').get(),
    ).cnt;
    const weightCount = cloneRow<{ cnt: number }>(
      db.prepare('SELECT COUNT(*) AS cnt FROM criteria_weights').get(),
    ).cnt;

    if (hotelCount === 0 && weightCount === 0) {
      insertBaselineData(db);
      const revCount = cloneRow<{ cnt: number }>(
        db.prepare('SELECT COUNT(*) AS cnt FROM workspace_revisions').get(),
      ).cnt;
      if (revCount === 0) {
        recordRevision(db, 'seed_init', 'Inisialisasi dataset baseline artikel A1-A10 (25/20/15/25/15)', 10);
      }
    }

    const periodCount = cloneRow<{ cnt: number }>(
      db.prepare('SELECT COUNT(*) AS cnt FROM evaluation_periods').get(),
    ).cnt;
    if (periodCount === 0) {
      insertInitialPeriods(db);
    }
  });
}

export function resetCatalogToBaseline(db: DatabaseSync): RevisionMeta {
  return runInTransaction(db, () => {
    db.exec(`
      DELETE FROM hotel_facilities;
      DELETE FROM hotels;
      DELETE FROM criteria_weights;
      DELETE FROM period_hotel_snapshots;
      DELETE FROM evaluation_periods;
    `);
    insertBaselineData(db);
    insertInitialPeriods(db);
    return recordRevision(
      db,
      'reset_baseline',
      'Reset katalog hotel (A1-A10), periode bulanan, dan bobot kriteria ke baseline artikel (25/20/15/25/15)',
      10,
    );
  });
}

export function computeExpectedBaselineChecksum(): string {
  return computeCatalogChecksum(PAPER_BASELINE_HOTELS as readonly HotelRecord[], PAPER_DEFAULT_WEIGHTS);
}
