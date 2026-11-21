import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  AttributeType,
  CriterionCode,
  CriterionWeight,
  FacilityKey,
  HotelInput,
  HotelRecord,
  RevisionMeta,
  TollGateName,
} from '../../../shared/types.ts';
import { cloneRow, cloneRows, runInTransaction } from './connection.ts';

export class ConflictError extends Error {
  readonly code: string;
  constructor(message: string, code = 'MIN_HOTELS_CONFLICT') {
    super(message);
    this.name = 'ConflictError';
    this.code = code;
  }
}

export interface DbHealthStatus {
  quickCheckOk: boolean;
  userVersion: number;
  journalMode: string;
  foreignKeys: boolean;
  hotelCount: number;
  distClientReady: boolean;
}

interface RawHotelRow extends Record<string, unknown> {
  id: number;
  code: string;
  name: string;
  paper_alias: string | null;
  area: string;
  address: string;
  room_rate_idr: number;
  toll_distance_km: number;
  nearest_toll_gate: TollGateName;
  review_rating: number;
  star_class: number;
  latitude: number;
  longitude: number;
  data_observed_at: string;
  is_baseline: number;
  created_at: string;
  updated_at: string;
}

interface RawWeightRow extends Record<string, unknown> {
  code: CriterionCode;
  name: string;
  attr_type: AttributeType;
  weight_pct: number;
  paper_weight_pct: number;
  updated_at: string;
}

interface RawRevisionRow extends Record<string, unknown> {
  id: number;
  action: string;
  summary: string;
  checksum: string;
  max_hotel_num: number;
  created_at: string;
}

function mapHotelRow(row: RawHotelRow, facilities: FacilityKey[]): HotelRecord {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    paperAlias: row.paper_alias,
    area: row.area,
    address: row.address,
    roomRateIdr: row.room_rate_idr,
    tollDistanceKm: row.toll_distance_km,
    nearestTollGate: row.nearest_toll_gate,
    reviewRating: row.review_rating,
    starClass: row.star_class,
    latitude: row.latitude,
    longitude: row.longitude,
    facilities: [...facilities].sort(),
    dataObservedAt: row.data_observed_at,
    isBaseline: row.is_baseline === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function extractCodeNumber(code: string): number {
  const m = /^A(\d+)$/i.exec(code.trim());
  return m ? Number(m[1]) : 0;
}

export function computeCatalogChecksum(
  hotels: readonly HotelRecord[],
  weights: readonly CriterionWeight[],
): string {
  const canonical = {
    hotels: [...hotels]
      .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }))
      .map((h) => ({
        code: h.code,
        name: h.name,
        paperAlias: h.paperAlias,
        area: h.area,
        address: h.address,
        roomRateIdr: h.roomRateIdr,
        tollDistanceKm: h.tollDistanceKm,
        nearestTollGate: h.nearestTollGate,
        reviewRating: h.reviewRating,
        starClass: h.starClass,
        latitude: h.latitude,
        longitude: h.longitude,
        facilities: [...h.facilities].sort(),
        dataObservedAt: h.dataObservedAt,
        isBaseline: h.isBaseline,
      })),
    weights: [...weights]
      .sort((a, b) => a.code.localeCompare(b.code))
      .map((w) => ({
        code: w.code,
        attrType: w.attrType,
        weightPct: w.weightPct,
        paperWeightPct: w.paperWeightPct,
      })),
  };

  return crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex').slice(0, 12);
}

export function getAllHotelsWithFacilities(db: DatabaseSync): HotelRecord[] {
  const hotelRows = cloneRows<RawHotelRow>(
    db.prepare('SELECT * FROM hotels ORDER BY id ASC').all(),
  );
  const facRows = cloneRows<{ hotel_id: number; facility_key: FacilityKey }>(
    db.prepare('SELECT hotel_id, facility_key FROM hotel_facilities ORDER BY facility_key ASC').all(),
  );

  const facMap = new Map<number, FacilityKey[]>();
  for (const f of facRows) {
    const arr = facMap.get(f.hotel_id);
    if (arr) {
      arr.push(f.facility_key);
    } else {
      facMap.set(f.hotel_id, [f.facility_key]);
    }
  }

  return hotelRows
    .map((r) => mapHotelRow(r, facMap.get(r.id) ?? []))
    .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));
}

export function getHotelById(db: DatabaseSync, id: number): HotelRecord | null {
  const row = db.prepare('SELECT * FROM hotels WHERE id = ?').get(id);
  if (!row) return null;
  const hotelRow = cloneRow<RawHotelRow>(row);
  const facRows = cloneRows<{ facility_key: FacilityKey }>(
    db.prepare('SELECT facility_key FROM hotel_facilities WHERE hotel_id = ? ORDER BY facility_key ASC').all(id),
  );
  return mapHotelRow(
    hotelRow,
    facRows.map((f) => f.facility_key),
  );
}

export function getCriteriaWeights(db: DatabaseSync): CriterionWeight[] {
  const rows = cloneRows<RawWeightRow>(
    db.prepare('SELECT * FROM criteria_weights ORDER BY code ASC').all(),
  );
  return rows.map((r) => ({
    code: r.code,
    name: r.name,
    attrType: r.attr_type,
    weightPct: r.weight_pct,
    paperWeightPct: r.paper_weight_pct,
    updatedAt: r.updated_at,
  }));
}

function getCurrentMaxHotelNum(db: DatabaseSync): number {
  const hotels = cloneRows<{ code: string }>(db.prepare('SELECT code FROM hotels').all());
  const maxInHotels = hotels.reduce((max, h) => Math.max(max, extractCodeNumber(h.code)), 0);
  const revRow = db.prepare('SELECT max_hotel_num FROM workspace_revisions ORDER BY id DESC LIMIT 1').get();
  const latestRevMax = revRow ? cloneRow<{ max_hotel_num: number }>(revRow).max_hotel_num : 0;
  return Math.max(10, maxInHotels, latestRevMax);
}

export function recordRevision(
  db: DatabaseSync,
  action: string,
  summary: string,
  maxHotelNum: number,
): RevisionMeta {
  const hotels = getAllHotelsWithFacilities(db);
  const weights = getCriteriaWeights(db);
  const checksum = computeCatalogChecksum(hotels, weights);

  const info = db
    .prepare(
      `INSERT INTO workspace_revisions (action, summary, checksum, max_hotel_num)
       VALUES (?, ?, ?, ?)`,
    )
    .run(action, summary, checksum, maxHotelNum);

  db.exec(`
    DELETE FROM workspace_revisions
    WHERE id NOT IN (SELECT id FROM workspace_revisions ORDER BY id DESC LIMIT 100);
  `);

  const inserted = cloneRow<RawRevisionRow>(
    db.prepare('SELECT * FROM workspace_revisions WHERE id = ?').get(Number(info.lastInsertRowid)),
  );
  return {
    revId: inserted.id,
    action: inserted.action,
    summary: inserted.summary,
    checksum: inserted.checksum,
    maxHotelNum: inserted.max_hotel_num,
    createdAt: inserted.created_at,
  };
}

export function getLatestRevisions(db: DatabaseSync, limit = 15): RevisionMeta[] {
  const rows = cloneRows<RawRevisionRow>(
    db.prepare('SELECT * FROM workspace_revisions ORDER BY id DESC LIMIT ?').all(limit),
  );
  return rows.map((r) => ({
    revId: r.id,
    action: r.action,
    summary: r.summary,
    checksum: r.checksum,
    maxHotelNum: r.max_hotel_num,
    createdAt: r.created_at,
  }));
}

export function createHotel(db: DatabaseSync, input: HotelInput): HotelRecord {
  return runInTransaction(db, () => {
    const nextNum = getCurrentMaxHotelNum(db) + 1;
    const code = `A${nextNum}`;
    const observedAt = input.dataObservedAt ?? '2026-11';

    const info = db
      .prepare(
        `INSERT INTO hotels (
          code, name, paper_alias, area, address,
          room_rate_idr, toll_distance_km, nearest_toll_gate,
          review_rating, star_class, latitude, longitude,
          data_observed_at, is_baseline
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      )
      .run(
        code,
        input.name,
        input.paperAlias ?? null,
        input.area,
        input.address,
        input.roomRateIdr,
        input.tollDistanceKm,
        input.nearestTollGate,
        input.reviewRating,
        input.starClass,
        input.latitude,
        input.longitude,
        observedAt,
      );

    const newId = Number(info.lastInsertRowid);
    const insertFacility = db.prepare(
      'INSERT INTO hotel_facilities (hotel_id, facility_key) VALUES (?, ?)',
    );
    for (const fac of new Set(input.facilities)) {
      insertFacility.run(newId, fac);
    }

    recordRevision(db, 'hotel_create', `Menambah hotel ${code} (${input.name})`, nextNum);
    return getHotelById(db, newId)!;
  });
}

export function updateHotel(db: DatabaseSync, id: number, input: HotelInput): HotelRecord | null {
  return runInTransaction(db, () => {
    const existing = getHotelById(db, id);
    if (!existing) return null;

    const observedAt = input.dataObservedAt ?? existing.dataObservedAt;
    db.prepare(
      `UPDATE hotels SET
        name = ?,
        paper_alias = ?,
        area = ?,
        address = ?,
        room_rate_idr = ?,
        toll_distance_km = ?,
        nearest_toll_gate = ?,
        review_rating = ?,
        star_class = ?,
        latitude = ?,
        longitude = ?,
        data_observed_at = ?,
        updated_at = datetime('now')
      WHERE id = ?`,
    ).run(
      input.name,
      input.paperAlias ?? null,
      input.area,
      input.address,
      input.roomRateIdr,
      input.tollDistanceKm,
      input.nearestTollGate,
      input.reviewRating,
      input.starClass,
      input.latitude,
      input.longitude,
      observedAt,
      id,
    );

    db.prepare('DELETE FROM hotel_facilities WHERE hotel_id = ?').run(id);
    const insertFacility = db.prepare(
      'INSERT INTO hotel_facilities (hotel_id, facility_key) VALUES (?, ?)',
    );
    for (const fac of new Set(input.facilities)) {
      insertFacility.run(id, fac);
    }

    const maxHotelNum = getCurrentMaxHotelNum(db);
    recordRevision(db, 'hotel_update', `Memperbarui hotel ${existing.code} (${input.name})`, maxHotelNum);
    return getHotelById(db, id);
  });
}

export function deleteHotel(db: DatabaseSync, id: number): boolean {
  return runInTransaction(db, () => {
    const existing = getHotelById(db, id);
    if (!existing) return false;

    const activeCount = cloneRow<{ cnt: number }>(
      db.prepare('SELECT COUNT(*) AS cnt FROM hotels').get(),
    ).cnt;
    if (activeCount <= 2) {
      throw new ConflictError(
        'Penghapusan ditolak: katalog aktif saat ini menyisakan <= 2 hotel (minimal 2 hotel diperlukan untuk normalisasi vektor MOORA).',
      );
    }

    const maxHotelNum = getCurrentMaxHotelNum(db);
    db.prepare('DELETE FROM hotels WHERE id = ?').run(id);
    recordRevision(db, 'hotel_delete', `Menghapus hotel ${existing.code} (${existing.name})`, maxHotelNum);
    return true;
  });
}

export function updateCriteriaWeightsBatch(
  db: DatabaseSync,
  weights: Record<CriterionCode, number>,
): CriterionWeight[] {
  const sum = weights.C1 + weights.C2 + weights.C3 + weights.C4 + weights.C5;
  if (sum !== 100) {
    throw new Error(`Total bobot harus tepat 100% (diterima ${sum}%).`);
  }

  return runInTransaction(db, () => {
    const stmt = db.prepare(
      `UPDATE criteria_weights SET weight_pct = ?, updated_at = datetime('now') WHERE code = ?`,
    );
    const codes: CriterionCode[] = ['C1', 'C2', 'C3', 'C4', 'C5'];
    for (const code of codes) {
      stmt.run(weights[code], code);
    }

    const maxHotelNum = getCurrentMaxHotelNum(db);
    recordRevision(
      db,
      'weights_update',
      `Mengubah bobot kriteria aktif menjadi ${codes.map((c) => `${weights[c]}%`).join('/')}`,
      maxHotelNum,
    );
    return getCriteriaWeights(db);
  });
}

export function getDbHealth(db: DatabaseSync, distClientReady: boolean): DbHealthStatus {
  const qc = cloneRow<{ quick_check: string }>(db.prepare('PRAGMA quick_check;').get());
  const uv = cloneRow<{ user_version: number }>(db.prepare('PRAGMA user_version;').get());
  const jm = cloneRow<{ journal_mode: string }>(db.prepare('PRAGMA journal_mode;').get());
  const fk = cloneRow<{ foreign_keys: number }>(db.prepare('PRAGMA foreign_keys;').get());
  const hc = cloneRow<{ cnt: number }>(db.prepare('SELECT COUNT(*) AS cnt FROM hotels').get());

  return {
    quickCheckOk: qc.quick_check === 'ok',
    userVersion: uv.user_version,
    journalMode: jm.journal_mode,
    foreignKeys: fk.foreign_keys === 1,
    hotelCount: hc.cnt,
    distClientReady,
  };
}
