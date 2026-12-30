import type {
  ConversionRubricRow,
  CriterionDefinition,
  FacilityCatalogItem,
  FacilityKey,
  HotelRecord,
  TollGateName,
  TravelerPreset,
} from './types.ts';

export const CRITERIA_DEFINITIONS: readonly CriterionDefinition[] = [
  {
    code: 'C1',
    name: 'Tarif Kamar per Malam (Rp)',
    travelerLabel: 'Tarif Kamar',
    attrType: 'cost',
    unit: 'Rupiah',
    paperWeightPct: 25,
  },
  {
    code: 'C2',
    name: 'Jarak ke Gerbang Tol Terdekat (km)',
    travelerLabel: 'Jarak Gerbang Tol',
    attrType: 'cost',
    unit: 'km',
    paperWeightPct: 20,
  },
  {
    code: 'C3',
    name: 'Rating Ulasan Pengunjung (Skala 1,0-5,0)',
    travelerLabel: 'Rating Ulasan',
    attrType: 'benefit',
    unit: 'Skor 1-5',
    paperWeightPct: 15,
  },
  {
    code: 'C4',
    name: 'Kelengkapan Fasilitas Hotel',
    travelerLabel: 'Fasilitas Hotel',
    attrType: 'benefit',
    unit: 'Indeks 0-100',
    paperWeightPct: 25,
  },
  {
    code: 'C5',
    name: 'Kelas Bintang Hotel',
    travelerLabel: 'Kelas Bintang',
    attrType: 'benefit',
    unit: 'Bintang 1-5',
    paperWeightPct: 15,
  },
] as const;

export const FACILITY_CATALOG: readonly FacilityCatalogItem[] = [
  {
    key: 'kolam_renang',
    label: 'Kolam Renang',
    points: 15,
    description: 'Kolam renang luar/dalam ruang untuk tamu',
  },
  {
    key: 'restoran_sarapan',
    label: 'Restoran / Sarapan',
    points: 15,
    description: 'Restoran hotel dan layanan sarapan',
  },
  {
    key: 'gym_spa',
    label: 'Pusat Kebugaran / Spa',
    points: 15,
    description: 'Fasilitas gym, kebugaran, atau spa/sauna',
  },
  {
    key: 'ruang_pertemuan',
    label: 'Ruang Pertemuan / Ballroom',
    points: 15,
    description: 'Meeting room atau aula pertemuan bisnis',
  },
  {
    key: 'wifi_cepat',
    label: 'Wi-Fi Kecepatan Tinggi',
    points: 10,
    description: 'Akses internet Wi-Fi di kamar dan area publik',
  },
  {
    key: 'layanan_antar_jemput',
    label: 'Layanan Antar-Jemput',
    points: 10,
    description: 'Shuttle kawasan industri / bandara / stasiun',
  },
  {
    key: 'parkir',
    label: 'Area Parkir Memadai',
    points: 10,
    description: 'Area parkir tamu yang aman dan terkelola',
  },
  {
    key: 'fasilitas_premium',
    label: 'Fasilitas Premium',
    points: 10,
    description: 'Akses langsung mall / onsen / lapangan golf / kids club',
  },
] as const;

export const FACILITY_POINTS: Readonly<Record<FacilityKey, number>> = {
  kolam_renang: 15,
  restoran_sarapan: 15,
  gym_spa: 15,
  ruang_pertemuan: 15,
  wifi_cepat: 10,
  layanan_antar_jemput: 10,
  parkir: 10,
  fasilitas_premium: 10,
};

export const CONVERSION_RUBRIC: readonly ConversionRubricRow[] = [
  { criterionCode: 'C1', criterionName: 'Tarif Kamar (Cost)', rangeLabel: '< Rp 350.000 / malam', categoryLabel: 'Sangat Terjangkau', indexLabel: '-', scaleValue: 1 },
  { criterionCode: 'C1', criterionName: 'Tarif Kamar (Cost)', rangeLabel: 'Rp 350.000 - Rp 500.000', categoryLabel: 'Terjangkau', indexLabel: '-', scaleValue: 2 },
  { criterionCode: 'C1', criterionName: 'Tarif Kamar (Cost)', rangeLabel: 'Rp 500.001 - Rp 700.000', categoryLabel: 'Sedang', indexLabel: '-', scaleValue: 3 },
  { criterionCode: 'C1', criterionName: 'Tarif Kamar (Cost)', rangeLabel: 'Rp 700.001 - Rp 900.000', categoryLabel: 'Mahal', indexLabel: '-', scaleValue: 4 },
  { criterionCode: 'C1', criterionName: 'Tarif Kamar (Cost)', rangeLabel: '> Rp 900.000 / malam', categoryLabel: 'Sangat Mahal', indexLabel: '-', scaleValue: 5 },

  { criterionCode: 'C2', criterionName: 'Jarak Gerbang Tol (Cost)', rangeLabel: '< 1,5 km', categoryLabel: 'Sangat Dekat', indexLabel: '-', scaleValue: 1 },
  { criterionCode: 'C2', criterionName: 'Jarak Gerbang Tol (Cost)', rangeLabel: '1,5 - 2,49 km ([1,5; 2,5))', categoryLabel: 'Dekat', indexLabel: '-', scaleValue: 2 },
  { criterionCode: 'C2', criterionName: 'Jarak Gerbang Tol (Cost)', rangeLabel: '2,5 - 3,49 km ([2,5; 3,5))', categoryLabel: 'Sedang', indexLabel: '-', scaleValue: 3 },
  { criterionCode: 'C2', criterionName: 'Jarak Gerbang Tol (Cost)', rangeLabel: '3,5 - 5,0 km ([3,5; 5,0])', categoryLabel: 'Jauh', indexLabel: '-', scaleValue: 4 },
  { criterionCode: 'C2', criterionName: 'Jarak Gerbang Tol (Cost)', rangeLabel: '> 5,0 km', categoryLabel: 'Sangat Jauh', indexLabel: '-', scaleValue: 5 },

  { criterionCode: 'C3', criterionName: 'Rating Ulasan (Benefit)', rangeLabel: '< 3,5', categoryLabel: 'Buruk', indexLabel: '-', scaleValue: 1 },
  { criterionCode: 'C3', criterionName: 'Rating Ulasan (Benefit)', rangeLabel: '3,5 - 3,99 ([3,5; 4,0))', categoryLabel: 'Kurang Memuaskan', indexLabel: '-', scaleValue: 2 },
  { criterionCode: 'C3', criterionName: 'Rating Ulasan (Benefit)', rangeLabel: '4,0 - 4,29 ([4,0; 4,3))', categoryLabel: 'Cukup Baik', indexLabel: '-', scaleValue: 3 },
  { criterionCode: 'C3', criterionName: 'Rating Ulasan (Benefit)', rangeLabel: '4,3 - 4,59 ([4,3; 4,6))', categoryLabel: 'Memuaskan', indexLabel: '-', scaleValue: 4 },
  { criterionCode: 'C3', criterionName: 'Rating Ulasan (Benefit)', rangeLabel: '>= 4,6 - 5,0', categoryLabel: 'Sangat Memuaskan', indexLabel: '-', scaleValue: 5 },

  { criterionCode: 'C4', criterionName: 'Kelengkapan Fasilitas (Benefit)', rangeLabel: 'Fasilitas dasar minimal', categoryLabel: 'Sangat Terbatas', indexLabel: '<= 50', scaleValue: 1 },
  { criterionCode: 'C4', criterionName: 'Kelengkapan Fasilitas (Benefit)', rangeLabel: 'Fasilitas dasar parsial', categoryLabel: 'Kurang Lengkap', indexLabel: '51 - 65', scaleValue: 2 },
  { criterionCode: 'C4', criterionName: 'Kelengkapan Fasilitas (Benefit)', rangeLabel: 'Fasilitas standar lengkap', categoryLabel: 'Cukup Lengkap', indexLabel: '66 - 75', scaleValue: 3 },
  { criterionCode: 'C4', criterionName: 'Kelengkapan Fasilitas (Benefit)', rangeLabel: 'Fasilitas lengkap + penunjang', categoryLabel: 'Lengkap', indexLabel: '76 - 85', scaleValue: 4 },
  { criterionCode: 'C4', criterionName: 'Kelengkapan Fasilitas (Benefit)', rangeLabel: 'Fasilitas utama + premium', categoryLabel: 'Sangat Lengkap', indexLabel: '86 - 100', scaleValue: 5 },

  { criterionCode: 'C5', criterionName: 'Kelas Bintang (Benefit)', rangeLabel: 'Bintang 1 / Non-Bintang', categoryLabel: 'Bintang Satu', indexLabel: 'Bintang 1', scaleValue: 1 },
  { criterionCode: 'C5', criterionName: 'Kelas Bintang (Benefit)', rangeLabel: 'Hotel Bintang 2', categoryLabel: 'Bintang Dua', indexLabel: 'Bintang 2', scaleValue: 2 },
  { criterionCode: 'C5', criterionName: 'Kelas Bintang (Benefit)', rangeLabel: 'Hotel Bintang 3', categoryLabel: 'Bintang Tiga', indexLabel: 'Bintang 3', scaleValue: 3 },
  { criterionCode: 'C5', criterionName: 'Kelas Bintang (Benefit)', rangeLabel: 'Hotel Bintang 4', categoryLabel: 'Bintang Empat', indexLabel: 'Bintang 4', scaleValue: 4 },
  { criterionCode: 'C5', criterionName: 'Kelas Bintang (Benefit)', rangeLabel: 'Hotel Bintang 5', categoryLabel: 'Bintang Lima', indexLabel: 'Bintang 5', scaleValue: 5 },
] as const;

export const TRAVELER_PRESETS: readonly TravelerPreset[] = [
  {
    id: 'standar-aktif',
    name: 'Standar Aktif',
    description: 'Menggunakan bobot standar aktif sistem (bawaan: 25/20/15/25/15)',
    weights: [25, 20, 15, 25, 15],
  },
  {
    id: 'hemat-biaya',
    name: 'Hemat Biaya',
    description: 'Memprioritaskan tarif kamar terjangkau dan jarak tol efisien',
    weights: [45, 20, 15, 10, 10],
  },
  {
    id: 'bisnis-akses-tol',
    name: 'Bisnis & Akses Tol',
    description: 'Menekankan kedekatan gerbang tol dan fasilitas rapat/Wi-Fi',
    weights: [15, 35, 15, 25, 10],
  },
  {
    id: 'kenyamanan-fasilitas',
    name: 'Kenyamanan & Fasilitas',
    description: 'Mengutamakan kelengkapan fasilitas, rating ulasan, dan kelas bintang',
    weights: [10, 10, 25, 35, 20],
  },
] as const;

export const KARAWANG_VALIDATION_BOUNDS = {
  minLat: -6.6,
  maxLat: -5.9,
  minLng: 107.0,
  maxLng: 107.75,
} as const;

export const KARAWANG_CORRIDOR_VIEWPORT = {
  minLat: -6.385,
  maxLat: -6.29,
  minLng: 107.255,
  maxLng: 107.35,
} as const;

export const TOLL_GATES: Readonly<Record<TollGateName, { name: TollGateName; kmLabel: string; latitude: number; longitude: number }>> = {
  'GT Karawang Barat': {
    name: 'GT Karawang Barat',
    kmLabel: 'KM 47',
    latitude: -6.3459,
    longitude: 107.2695,
  },
  'GT Karawang Timur': {
    name: 'GT Karawang Timur',
    kmLabel: 'KM 54',
    latitude: -6.3529,
    longitude: 107.3362,
  },
};

export function convertRoomRateToScale(roomRateIdr: number): 1 | 2 | 3 | 4 | 5 {
  if (roomRateIdr < 350_000) return 1;
  if (roomRateIdr <= 500_000) return 2;
  if (roomRateIdr <= 700_000) return 3;
  if (roomRateIdr <= 900_000) return 4;
  return 5;
}

export function convertTollDistanceToScale(distanceKm: number): 1 | 2 | 3 | 4 | 5 {
  if (distanceKm < 1.5) return 1;
  if (distanceKm < 2.5) return 2;
  if (distanceKm < 3.5) return 3;
  if (distanceKm <= 5.0) return 4;
  return 5;
}

export function convertRatingToScale(rating: number): 1 | 2 | 3 | 4 | 5 {
  if (rating < 3.5) return 1;
  if (rating < 4.0) return 2;
  if (rating < 4.3) return 3;
  if (rating < 4.6) return 4;
  return 5;
}

export function calculateFacilityIndex(facilities: readonly FacilityKey[]): number {
  const unique = new Set<FacilityKey>(facilities);
  let total = 0;
  for (const key of unique) {
    total += FACILITY_POINTS[key] ?? 0;
  }
  return total;
}

export function convertFacilityIndexToScale(indexScore: number): 1 | 2 | 3 | 4 | 5 {
  if (indexScore <= 50) return 1;
  if (indexScore <= 65) return 2;
  if (indexScore <= 75) return 3;
  if (indexScore <= 85) return 4;
  return 5;
}

export function convertStarClassToScale(starClass: number): 1 | 2 | 3 | 4 | 5 {
  const rounded = Math.round(starClass);
  if (rounded <= 1) return 1;
  if (rounded >= 5) return 5;
  return rounded as 1 | 2 | 3 | 4 | 5;
}

export function convertHotelToMatrixRow(
  hotel: Pick<HotelRecord, 'roomRateIdr' | 'tollDistanceKm' | 'reviewRating' | 'facilities' | 'starClass'>,
  rateScaleFactor = 1,
): [number, number, number, number, number] {
  const scaledRate = rateScaleFactor > 0 ? hotel.roomRateIdr / rateScaleFactor : hotel.roomRateIdr;
  const c1 = convertRoomRateToScale(scaledRate);
  const c2 = convertTollDistanceToScale(hotel.tollDistanceKm);
  const c3 = convertRatingToScale(hotel.reviewRating);
  const c4 = convertFacilityIndexToScale(calculateFacilityIndex(hotel.facilities));
  const c5 = convertStarClassToScale(hotel.starClass);
  return [c1, c2, c3, c4, c5];
}

export interface CorridorSvgPoint {
  x: number;
  y: number;
  isOutOfCorridor: boolean;
}

export function projectKarawangCoordToSvg(lat: number, lng: number): CorridorSvgPoint {
  const { minLat, maxLat, minLng, maxLng } = KARAWANG_CORRIDOR_VIEWPORT;
  const rawX = 32 + ((lng - minLng) / (maxLng - minLng)) * 736;
  const rawY = 32 + ((maxLat - lat) / (maxLat - minLat)) * 376;
  const isOutOfCorridor = rawX < 32 || rawX > 768 || rawY < 32 || rawY > 408;
  return {
    x: Math.min(768, Math.max(32, rawX)),
    y: Math.min(408, Math.max(32, rawY)),
    isOutOfCorridor,
  };
}
