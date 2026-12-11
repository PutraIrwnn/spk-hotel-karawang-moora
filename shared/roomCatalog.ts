import type { GuestOccupancyProfile, HotelRecord, HotelRoomOption } from './types.ts';

export interface GuestOccupancyOptionMeta {
  id: GuestOccupancyProfile;
  label: string;
  shortLabel: string;
  description: string;
  rateScaleFactor: number;
}

export const GUEST_OCCUPANCY_OPTIONS: readonly GuestOccupancyOptionMeta[] = [
  {
    id: 'couple_2',
    label: 'Sendiri / Berdua (1-2 Dewasa)',
    shortLabel: 'Ber-2 (1 Kamar)',
    description: '1 kamar standar (Superior/Deluxe) sesuai tarif dasar baseline artikel.',
    rateScaleFactor: 1,
  },
  {
    id: 'family_kids',
    label: 'Keluarga Bawa Anak Kecil (2 Dewasa + 1-2 Anak)',
    shortLabel: 'Bawa Anak',
    description: 'Mengutamakan tipe kamar keluarga/suite, extra bed, atau kebijakan ramah anak.',
    rateScaleFactor: 1.5,
  },
  {
    id: 'group_4',
    label: 'Rombongan / Keluarga (Isi 4 Orang)',
    shortLabel: 'Isi 4 Orang',
    description: 'Membandingkan 1 unit Family Suite/Residence/Apartemen vs 2 kamar standar secara adil.',
    rateScaleFactor: 2,
  },
] as const;

export function getOccupancyRateScaleFactor(profile?: GuestOccupancyProfile): number {
  switch (profile) {
    case 'family_kids':
      return 1.5;
    case 'group_4':
      return 2;
    case 'couple_2':
    default:
      return 1;
  }
}

interface BaselineRoomVariantSeed {
  roomTypeName: string;
  unitsRequired: 1 | 2;
  maxCapacityLabel: string;
  rateIdr: number;
  kidFriendly: boolean;
  kidPolicyNote: string;
}

interface BaselineHotelRoomSeed {
  matchKeyword: string;
  baselineRateIdr: number;
  sourceLabel: string;
  variants: Readonly<Record<GuestOccupancyProfile, BaselineRoomVariantSeed>>;
}

const BASELINE_ROOM_CATALOG: Readonly<Record<string, BaselineHotelRoomSeed>> = {
  A1: {
    matchKeyword: 'resinda',
    baselineRateIdr: 980_000,
    sourceLabel: 'resindahotel.com (Padma) & Traveloka',
    variants: {
      couple_2: {
        roomTypeName: 'Deluxe Signature Room',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa',
        rateIdr: 980_000,
        kidFriendly: true,
        kidPolicyNote: 'Tersedia kolam anak, Kids Foam Party, dan akses fasilitas keluarga.',
      },
      family_kids: {
        roomTypeName: 'Paket Ultimate Family Retreat / Grand Deluxe Keluarga',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa + 2 Anak',
        rateIdr: 1_850_000,
        kidFriendly: true,
        kidPolicyNote: 'Paket keluarga mencakup sarapan hingga 4 tamu dan aktivitas anak di properti.',
      },
      group_4: {
        roomTypeName: 'Ambassador Suite (2-Bedroom) / Paket Family',
        unitsRequired: 1,
        maxCapacityLabel: 'Hingga 4 Tamu (1 Unit)',
        rateIdr: 1_850_000,
        kidFriendly: true,
        kidPolicyNote:
          'Tersedia konfigurasi 2 kamar tidur dalam 1 unit suite atau opsi 2x Deluxe Connecting (Rp 1.960.000).',
      },
    },
  },
  A2: {
    matchKeyword: 'mercure',
    baselineRateIdr: 780_000,
    sourceLabel: 'accor.com, Agoda & Traveloka',
    variants: {
      couple_2: {
        roomTypeName: 'Superior Room (King/Twin)',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa',
        rateIdr: 780_000,
        kidFriendly: true,
        kidPolicyNote:
          'Tersedia Children Pool dan Kids Club/Game Area; kebijakan Accor mendukung anak berbagi kasur.',
      },
      family_kids: {
        roomTypeName: 'Business Suite (48 m2, King + Sofa Bed)',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa + 1-2 Anak',
        rateIdr: 1_320_000,
        kidFriendly: true,
        kidPolicyNote:
          'Ruang duduk terpisah dengan sofa bed ditambah akses kolam anak dan Kids Club.',
      },
      group_4: {
        roomTypeName: '2x Superior Connecting Room',
        unitsRequired: 2,
        maxCapacityLabel: '4 Tamu (2 Kamar Terhubung)',
        rateIdr: 1_560_000,
        kidFriendly: true,
        kidPolicyNote:
          'Business Suite optimal hingga 3 dewasa; untuk 4 dewasa disarankan 2 kamar Superior terhubung.',
      },
    },
  },
  A3: {
    matchKeyword: 'novotel',
    baselineRateIdr: 680_000,
    sourceLabel: 'accor.com, Traveloka & Expedia',
    variants: {
      couple_2: {
        roomTypeName: 'Superior Room (Double/Twin)',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa',
        rateIdr: 680_000,
        kidFriendly: true,
        kidPolicyNote:
          'Kebijakan Novotel Family: gratis menginap & sarapan maks. 2 anak (<16 thn) berbagi kamar.',
      },
      family_kids: {
        roomTypeName: 'Superior Room (Kebijakan Novotel Family)',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa + Maks. 2 Anak (<16 thn)',
        rateIdr: 680_000,
        kidFriendly: true,
        kidPolicyNote:
          'Gratis menginap dan sarapan untuk maks. 2 anak di bawah 16 tahun berbagi kamar orang tua + Kids Corner.',
      },
      group_4: {
        roomTypeName: '1-Bedroom Apartment / Suite (+ Sofa Bed)',
        unitsRequired: 1,
        maxCapacityLabel: 'Hingga 4 Tamu (1 Unit)',
        rateIdr: 1_250_000,
        kidFriendly: true,
        kidPolicyNote:
          'Dilengkapi ruang tamu terpisah dan kitchenette; alternatif 2x Superior (Rp 1.360.000).',
      },
    },
  },
  A4: {
    matchKeyword: 'brits',
    baselineRateIdr: 540_000,
    sourceLabel: 'hotel.britskarawang.com & Traveloka',
    variants: {
      couple_2: {
        roomTypeName: 'Superior / Deluxe Room',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa',
        rateIdr: 540_000,
        kidFriendly: true,
        kidPolicyNote:
          'Kebijakan ramah anak (usia 3-12 tahun gratis berbagi kasur sesuai ketentuan hotel) + kolam renang.',
      },
      family_kids: {
        roomTypeName: 'Signature Suite (46-48 m2 + Sarapan)',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa + 1-2 Anak',
        rateIdr: 1_165_000,
        kidFriendly: true,
        kidPolicyNote:
          'Dilengkapi ruang tamu dengan sofa dan bathtub (tarif langsung web resmi mulai Rp 1.015.000 room-only / Rp 1.165.000 dengan sarapan).',
      },
      group_4: {
        roomTypeName: '2x Superior / Deluxe Room',
        unitsRequired: 2,
        maxCapacityLabel: '4 Tamu (2 Kamar)',
        rateIdr: 1_080_000,
        kidFriendly: true,
        kidPolicyNote:
          'Signature Suite berkapasitas optimal 2-3 tamu; untuk 4 orang dewasa lebih nyaman dan hemat memakai 2 kamar standar.',
      },
    },
  },
  A5: {
    matchKeyword: 'swiss-bel',
    baselineRateIdr: 620_000,
    sourceLabel: 'swiss-belhotel.com, Tiket.com & Agoda',
    variants: {
      couple_2: {
        roomTypeName: 'Deluxe Room',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa',
        rateIdr: 620_000,
        kidFriendly: true,
        kidPolicyNote:
          'Tersedia rooftop sky pool dan Children Pool; tambahan sarapan anak (5-10 thn) sekitar Rp 50.000.',
      },
      family_kids: {
        roomTypeName: 'Deluxe Room + Extra Bed (incl. 1 Sarapan)',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa + 1-2 Anak',
        rateIdr: 920_000,
        kidFriendly: true,
        kidPolicyNote:
          'Mengacu tarif resmi Extra Bed Rp 300.000 nett (termasuk 1 sarapan) ditambah akses kolam anak.',
      },
      group_4: {
        roomTypeName: '2x Connecting Deluxe Room',
        unitsRequired: 2,
        maxCapacityLabel: '4 Tamu (2 Kamar Connecting)',
        rateIdr: 1_240_000,
        kidFriendly: true,
        kidPolicyNote:
          'Tersedia kamar connecting untuk rombongan 4 orang tanpa harus terpisah lantai.',
      },
    },
  },
  A6: {
    matchKeyword: 'favehotel',
    baselineRateIdr: 440_000,
    sourceLabel: 'favehotels.com & Traveloka',
    variants: {
      couple_2: {
        roomTypeName: 'Standard Room (18 m2)',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa',
        rateIdr: 440_000,
        kidFriendly: true,
        kidPolicyNote:
          'Kamar standar compact 18 m2 dengan kolam renang; tersedia paket Funtastic Family Stay musiman.',
      },
      family_kids: {
        roomTypeName: 'Junior Suite (36 m2, Ruang Duduk)',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa + 1-2 Anak',
        rateIdr: 780_000,
        kidFriendly: true,
        kidPolicyNote:
          'Luas 2x kamar standar (36 m2) dengan area duduk terpisah dan mini-fridge/bathtub.',
      },
      group_4: {
        roomTypeName: '2x Standard Connecting Room',
        unitsRequired: 2,
        maxCapacityLabel: '4 Tamu (2 Kamar)',
        rateIdr: 880_000,
        kidFriendly: true,
        kidPolicyNote:
          'Kamar standar 18 m2 dibatasi 2 dewasa sehingga rombongan 4 orang memerlukan 2 kamar.',
      },
    },
  },
  A7: {
    matchKeyword: 'akshaya',
    baselineRateIdr: 380_000,
    sourceLabel: 'azanahotel.com, Trip.com & Traveloka',
    variants: {
      couple_2: {
        roomTypeName: 'Superior Room',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa',
        rateIdr: 380_000,
        kidFriendly: true,
        kidPolicyNote: 'Dilengkapi kolam renang luar ruang dan Kids Pool yang ramah untuk keluarga.',
      },
      family_kids: {
        roomTypeName: 'Family Suite (Double + Twin Bed)',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa + 2 Anak',
        rateIdr: 720_000,
        kidFriendly: true,
        kidPolicyNote:
          'Tipe khusus Family Suite dengan kombinasi kasur Double + Twin serta akses Kids Pool.',
      },
      group_4: {
        roomTypeName: 'Family Suite (Double + Twin Bed)',
        unitsRequired: 1,
        maxCapacityLabel: 'Hingga 4 Tamu (1 Unit)',
        rateIdr: 720_000,
        kidFriendly: true,
        kidPolicyNote:
          '1 unit Family Suite menampung hingga 4 orang sekaligus (lebih hemat dibanding 2x Superior Rp 760.000).',
      },
    },
  },
  A8: {
    matchKeyword: 'delonix',
    baselineRateIdr: 860_000,
    sourceLabel: 'delonixhotel.com (AYANA) & Traveloka',
    variants: {
      couple_2: {
        roomTypeName: 'Garden Wing / Studio (56-68 m2)',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa',
        rateIdr: 860_000,
        kidFriendly: true,
        kidPolicyNote:
          'Unit studio sangat lega (56-68 m2) dengan fasilitas rekreasi, kolam renang, dan dapur kecil.',
      },
      family_kids: {
        roomTypeName: 'Two-Bedroom Residence (84-86 m2)',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa + 2 Anak',
        rateIdr: 1_750_000,
        kidFriendly: true,
        kidPolicyNote:
          '2 kamar tidur terpisah, ruang tamu lega, balkon, dapur, dan mesin cuci untuk keluarga.',
      },
      group_4: {
        roomTypeName: 'Two-Bedroom Residence (84-86 m2)',
        unitsRequired: 1,
        maxCapacityLabel: 'Hingga 4 Tamu (2 Kamar Tidur)',
        rateIdr: 1_750_000,
        kidFriendly: true,
        kidPolicyNote:
          'Unit serviced residence 2 kamar tidur penuh dengan ruang keluarga dan dapur pribadi.',
      },
    },
  },
  A9: {
    matchKeyword: 'batiqa',
    baselineRateIdr: 520_000,
    sourceLabel: 'batiqa.com, Traveloka & Tiket.com',
    variants: {
      couple_2: {
        roomTypeName: 'Superior Room',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa',
        rateIdr: 520_000,
        kidFriendly: true,
        kidPolicyNote:
          'Tersedia kolam renang dan opsi upgrade langsung ke unit Apartment Suite 44 m2.',
      },
      family_kids: {
        roomTypeName: 'Apartment Suite (44 m2, Kitchenette)',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa + 1-2 Anak',
        rateIdr: 780_000,
        kidFriendly: true,
        kidPolicyNote:
          'Unit apartemen 44 m2 dengan ruang tamu terpisah, dapur kecil, kulkas, dan bathtub.',
      },
      group_4: {
        roomTypeName: 'Apartment Suite + Extra Bed / 2x Superior',
        unitsRequired: 1,
        maxCapacityLabel: 'Hingga 4 Tamu (1 Unit Apartemen)',
        rateIdr: 1_040_000,
        kidFriendly: true,
        kidPolicyNote:
          'Dapat memakai 1 unit Apartment Suite + Extra Bed atau 2x Superior Room dengan biaya setara Rp 1.040.000.',
      },
    },
  },
  A10: {
    matchKeyword: 'boutique',
    baselineRateIdr: 295_000,
    sourceLabel: 'Traveloka & Agoda',
    variants: {
      couple_2: {
        roomTypeName: 'Deluxe King (Compact Boutique)',
        unitsRequired: 1,
        maxCapacityLabel: '2 Dewasa',
        rateIdr: 295_000,
        kidFriendly: false,
        kidPolicyNote: 'Properti ruko boutique Bintang 2 tanpa kolam renang dan tanpa tipe Family Suite.',
      },
      family_kids: {
        roomTypeName: '2x Deluxe King (Compact)',
        unitsRequired: 2,
        maxCapacityLabel: '2 Dewasa + 1-2 Anak (2 Kamar)',
        rateIdr: 590_000,
        kidFriendly: false,
        kidPolicyNote:
          'Kamar compact tanpa kolam renang/area bermain anak; untuk keluarga kecil disarankan 2 kamar.',
      },
      group_4: {
        roomTypeName: '2x Deluxe King',
        unitsRequired: 2,
        maxCapacityLabel: '4 Tamu (2 Kamar)',
        rateIdr: 590_000,
        kidFriendly: false,
        kidPolicyNote: 'Tidak tersedia unit kapasitas 4 orang dalam 1 pintu; wajib memesan 2 kamar Deluxe.',
      },
    },
  },
};

function roundToNearest5000(amount: number): number {
  return Math.max(50_000, Math.round(amount / 5_000) * 5_000);
}

/**
 * Resolves the concrete room type, required units, child policy note, and
 * effective nightly rate for a hotel under the requested guest occupancy profile.
 */
export function resolveHotelRoomOption(
  hotel: HotelRecord,
  profile: GuestOccupancyProfile = 'couple_2',
): HotelRoomOption {
  const seed = BASELINE_ROOM_CATALOG[hotel.code];
  const matchesBaselineIdentity =
    seed !== undefined &&
    (hotel.isBaseline || hotel.name.toLowerCase().includes(seed.matchKeyword));

  if (matchesBaselineIdentity && seed) {
    const variant = seed.variants[profile];
    let effectiveRateIdr = hotel.roomRateIdr;

    if (profile !== 'couple_2') {
      if (variant.unitsRequired === 2) {
        effectiveRateIdr = hotel.roomRateIdr * 2;
      } else if (hotel.roomRateIdr === seed.baselineRateIdr) {
        effectiveRateIdr = variant.rateIdr;
      } else {
        const ratio = hotel.roomRateIdr / seed.baselineRateIdr;
        effectiveRateIdr = roundToNearest5000(variant.rateIdr * ratio);
      }
    }

    return {
      profile,
      roomTypeName: variant.roomTypeName,
      unitsRequired: variant.unitsRequired,
      maxCapacityLabel: variant.maxCapacityLabel,
      effectiveRateIdr,
      baseStandardRateIdr: hotel.roomRateIdr,
      kidFriendly: variant.kidFriendly,
      kidPolicyNote: variant.kidPolicyNote,
      sourceLabel: seed.sourceLabel,
    };
  }

  // Fallback estimation for custom hotels added from the Admin panel
  const hasPool = hotel.facilities.includes('kolam_renang');
  const hasPremium = hotel.facilities.includes('fasilitas_premium');

  if (profile === 'couple_2') {
    return {
      profile,
      roomTypeName: 'Kamar Standar',
      unitsRequired: 1,
      maxCapacityLabel: '2 Dewasa',
      effectiveRateIdr: hotel.roomRateIdr,
      baseStandardRateIdr: hotel.roomRateIdr,
      kidFriendly: hasPool,
      kidPolicyNote: hasPool
        ? 'Tersedia fasilitas kolam renang untuk keluarga (estimasi katalog Admin).'
        : 'Kamar standar untuk 1-2 tamu dewasa (belum terdata kolam renang anak).',
      sourceLabel: 'Estimasi Katalog Admin',
    };
  }

  if (profile === 'family_kids') {
    const singleUnit = hotel.starClass >= 4;
    return {
      profile,
      roomTypeName: singleUnit
        ? 'Kamar Keluarga / Suite + Extra Bed'
        : 'Kamar Keluarga / 2 Kamar Standar',
      unitsRequired: singleUnit ? 1 : 2,
      maxCapacityLabel: singleUnit
        ? '2 Dewasa + 1-2 Anak'
        : '2 Dewasa + 1-2 Anak (2 Kamar)',
      effectiveRateIdr: singleUnit
        ? roundToNearest5000(hotel.roomRateIdr * 1.45)
        : hotel.roomRateIdr * 2,
      baseStandardRateIdr: hotel.roomRateIdr,
      kidFriendly: hasPool,
      kidPolicyNote: hasPool
        ? 'Estimasi properti dengan akses kolam renang dan penyesuaian tempat tidur anak.'
        : 'Estimasi properti tanpa kolam renang; pertimbangkan kebutuhan keluarga.',
      sourceLabel: 'Estimasi Katalog Admin',
    };
  }

  const groupSingleUnit = hotel.starClass >= 4 && hasPremium;
  return {
    profile,
    roomTypeName: groupSingleUnit ? 'Unit Suite / Family (Estimasi)' : '2x Kamar Standar',
    unitsRequired: groupSingleUnit ? 1 : 2,
    maxCapacityLabel: groupSingleUnit ? 'Hingga 4 Tamu (1 Unit)' : '4 Tamu (2 Kamar)',
    effectiveRateIdr: hotel.roomRateIdr * 2,
    baseStandardRateIdr: hotel.roomRateIdr,
    kidFriendly: hasPool,
    kidPolicyNote: groupSingleUnit
      ? 'Estimasi unit suite/keluarga berkapasitas hingga 4 tamu dalam 1 unit.'
      : 'Estimasi membutuhkan 2 unit kamar standar untuk kapasitas 4 tamu dewasa.',
    sourceLabel: 'Estimasi Katalog Admin',
  };
}

export function resolveAllHotelRoomOptions(
  hotel: HotelRecord,
): Record<GuestOccupancyProfile, HotelRoomOption> {
  return {
    couple_2: resolveHotelRoomOption(hotel, 'couple_2'),
    family_kids: resolveHotelRoomOption(hotel, 'family_kids'),
    group_4: resolveHotelRoomOption(hotel, 'group_4'),
  };
}
