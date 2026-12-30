import type { MooraHotelResult } from '@shared/types.ts';

export function estimateDriveMinutes(tollDistanceKm: number): number {
  return Math.max(3, Math.round((tollDistanceKm / 22) * 60));
}

export function formatGateShort(gateName: string): string {
  if (gateName === 'GT Karawang Barat') return 'GT Krw Barat';
  if (gateName === 'GT Karawang Timur') return 'GT Krw Timur';
  return gateName;
}

/**
 * Honest relative fit percentage mapped from the active MOORA optimization score (Yi).
 * Keeps rankings strictly aligned with Yi while giving travelers an intuitive readout.
 */
export function computeMatchPercent(
  item: MooraHotelResult,
  referenceResults: readonly MooraHotelResult[],
): number {
  if (referenceResults.length <= 1) {
    return 95;
  }
  const yis = referenceResults.map((r) => r.yi);
  const minYi = Math.min(...yis);
  const maxYi = Math.max(...yis);
  const span = maxYi - minYi;
  if (span <= 1e-9) {
    return 90;
  }
  const normalized = (item.yi - minYi) / span;
  const clamped = Math.max(0, Math.min(1, normalized));
  return Math.round(62 + clamped * 36);
}

export function buildPlainLanguageReasons(
  item: MooraHotelResult,
  allVisible: readonly MooraHotelResult[],
  maxRateIdr: number | null,
): string[] {
  const reasons: string[] = [];

  if (allVisible.length > 0) {
    const minDist = Math.min(...allVisible.map((r) => r.hotel.tollDistanceKm));
    const minRate = Math.min(...allVisible.map((r) => r.hotel.roomRateIdr));
    const maxRating = Math.max(...allVisible.map((r) => r.hotel.reviewRating));

    if (item.hotel.tollDistanceKm <= minDist + 0.2) {
      reasons.push('Akses tol paling dekat');
    } else if (item.hotel.tollDistanceKm <= 2.5) {
      reasons.push('Dekat pintu tol');
    }

    if (item.hotel.roomRateIdr <= minRate + 10_000) {
      reasons.push('Tarif paling hemat');
    } else if (maxRateIdr !== null && item.hotel.roomRateIdr <= maxRateIdr * 0.8) {
      reasons.push('Jauh di bawah budget');
    }

    if (item.hotel.reviewRating >= maxRating - 0.05 && item.hotel.reviewRating >= 4.5) {
      reasons.push('Rating tamu tertinggi');
    }
  }

  if (item.facilityIndex >= 85) {
    reasons.push(`${item.hotel.facilities.length}/8 fasilitas lengkap`);
  } else if (item.hotel.facilities.includes('kolam_renang')) {
    reasons.push('Ada kolam renang');
  }

  if (item.hotel.facilities.includes('ruang_pertemuan') && reasons.length < 3) {
    reasons.push('Cocok untuk bisnis');
  }

  if (item.hotel.facilities.includes('restoran_sarapan') && reasons.length < 3) {
    reasons.push('Tersedia sarapan');
  }

  return reasons.slice(0, 3);
}
