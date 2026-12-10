import { z } from 'zod';
import { KARAWANG_VALIDATION_BOUNDS } from './rubric.ts';
import type { FacilityKey } from './types.ts';

const facilityEnum = z.enum([
  'kolam_renang',
  'restoran_sarapan',
  'gym_spa',
  'ruang_pertemuan',
  'wifi_cepat',
  'layanan_antar_jemput',
  'parkir',
  'fasilitas_premium',
]);

export const hotelInputSchema = z.object({
  name: z.string().trim().min(2, 'Nama hotel minimal 2 karakter').max(120, 'Nama hotel maksimal 120 karakter'),
  paperAlias: z
    .string()
    .trim()
    .max(120)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  area: z.string().trim().min(2, 'Area wajib diisi').max(80),
  address: z.string().trim().min(5, 'Alamat lengkap minimal 5 karakter').max(240),
  roomRateIdr: z.number().int('Tarif kamar harus bilangan bulat Rupiah').positive('Tarif kamar harus > 0'),
  tollDistanceKm: z.number().min(0, 'Jarak tol tidak boleh negatif').max(100, 'Jarak tol tidak realistis'),
  nearestTollGate: z.enum(['GT Karawang Barat', 'GT Karawang Timur']),
  reviewRating: z.number().min(1.0, 'Rating minimal 1,0').max(5.0, 'Rating maksimal 5,0'),
  starClass: z.number().int('Kelas bintang harus bilangan bulat').min(1, 'Minimal bintang 1').max(5, 'Maksimal bintang 5'),
  latitude: z
    .number()
    .min(KARAWANG_VALIDATION_BOUNDS.minLat, `Latitude harus >= ${KARAWANG_VALIDATION_BOUNDS.minLat}`)
    .max(KARAWANG_VALIDATION_BOUNDS.maxLat, `Latitude harus <= ${KARAWANG_VALIDATION_BOUNDS.maxLat}`),
  longitude: z
    .number()
    .min(KARAWANG_VALIDATION_BOUNDS.minLng, `Longitude harus >= ${KARAWANG_VALIDATION_BOUNDS.minLng}`)
    .max(KARAWANG_VALIDATION_BOUNDS.maxLng, `Longitude harus <= ${KARAWANG_VALIDATION_BOUNDS.maxLng}`),
  facilities: z
    .array(facilityEnum)
    .transform((arr): FacilityKey[] => Array.from(new Set(arr))),
  dataObservedAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, 'Format observasi harus YYYY-MM')
    .optional(),
});

export const weightsUpdateSchema = z
  .object({
    C1: z.number().int().min(0).max(100),
    C2: z.number().int().min(0).max(100),
    C3: z.number().int().min(0).max(100),
    C4: z.number().int().min(0).max(100),
    C5: z.number().int().min(0).max(100),
  })
  .refine((w) => w.C1 + w.C2 + w.C3 + w.C4 + w.C5 === 100, {
    message: 'Total seluruh bobot kriteria harus tepat 100%',
  });

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi'),
  password: z.string().min(1, 'Password wajib diisi'),
});

export function parseCustomWeightsParam(raw: string | undefined): [number, number, number, number, number] | null {
  if (!raw) return null;
  const parts = raw.split(',').map((s) => Number(s.trim()));
  if (parts.length !== 5) return null;
  if (parts.some((n) => !Number.isInteger(n) || n < 0 || n > 100)) return null;
  const sum = parts.reduce((acc, n) => acc + n, 0);
  if (sum !== 100) return null;
  return [parts[0]!, parts[1]!, parts[2]!, parts[3]!, parts[4]!];
}

export const periodCreateSchema = z.object({
  periodKey: z
    .string()
    .trim()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Format periode harus YYYY-MM (contoh: 2027-02)'),
  label: z
    .string()
    .trim()
    .min(3, 'Label periode minimal 3 karakter')
    .max(90, 'Label periode maksimal 90 karakter'),
  sourceKind: z.enum(['simulation', 'observed']),
  notes: z.string().trim().max(280, 'Catatan maksimal 280 karakter').optional().default(''),
  copyFromPeriodKey: z
    .string()
    .trim()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
});

export const periodSnapshotInputSchema = z.object({
  hotelCode: z.string().trim().min(2).max(16),
  roomRateIdr: z.number().int('Tarif kamar harus bilangan bulat Rupiah').positive('Tarif kamar harus > 0'),
  reviewRating: z.number().min(1.0, 'Rating minimal 1,0').max(5.0, 'Rating maksimal 5,0'),
  starClass: z.number().int('Kelas bintang harus bilangan bulat').min(1).max(5),
  facilities: z
    .array(facilityEnum)
    .transform((arr): FacilityKey[] => Array.from(new Set(arr))),
});

export const periodSnapshotsUpdateSchema = z.object({
  label: z
    .string()
    .trim()
    .min(3, 'Label periode minimal 3 karakter')
    .max(90, 'Label periode maksimal 90 karakter')
    .optional(),
  sourceKind: z.enum(['baseline', 'simulation', 'observed']).optional(),
  notes: z.string().trim().max(280, 'Catatan maksimal 280 karakter').optional(),
  snapshots: z.array(periodSnapshotInputSchema).min(2, 'Minimal 2 snapshot hotel diperlukan'),
});
