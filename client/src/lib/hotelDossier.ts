import { formatDecimal4, formatRupiah } from '../../../shared/moora.ts';
import { CONVERSION_RUBRIC, CRITERIA_DEFINITIONS, FACILITY_CATALOG, TOLL_GATES } from '../../../shared/rubric.ts';
import type { CriterionCode, HotelRecord, MooraHotelResult, TollGateName } from '../../../shared/types.ts';

export interface HotelRouteLeg {
  label: string;
  detail: string;
}

export interface HotelRouteProfile {
  gateName: TollGateName;
  gateKmLabel: string;
  gateCoord: [number, number];
  hotelCoord: [number, number];
  waypoints: [number, number][];
  corridorLabel: string;
  estimatedMinutes: number;
  accessReason: string;
  routeSteps: HotelRouteLeg[];
  directionsUrl: string;
  placeUrl: string;
}

export interface HotelCriterionBreakdown {
  code: CriterionCode;
  label: string;
  attrType: 'cost' | 'benefit';
  rawDisplay: string;
  scaleValue: number;
  categoryLabel: string;
  rangeLabel: string;
  normalizedX: number;
  weightedV: number;
}

export interface HotelDossierSummary {
  route: HotelRouteProfile;
  criteriaBreakdown: HotelCriterionBreakdown[];
  strongestBenefit: HotelCriterionBreakdown;
  heaviestCost: HotelCriterionBreakdown;
  facilityStrengthNote: string;
  ratingCategory: string;
}

interface BaselineRouteSeed {
  matchKeyword: string;
  corridorLabel: string;
  intermediateWaypoints: [number, number][];
  routeSteps: [HotelRouteLeg, HotelRouteLeg, HotelRouteLeg];
}

const BASELINE_ROUTE_SEEDS: Readonly<Record<string, BaselineRouteSeed>> = {
  A1: {
    matchKeyword: 'resinda',
    corridorLabel: 'Koridor Interchange dan Arteri Karawang Barat menuju Purwadana',
    intermediateWaypoints: [
      [-6.3375, 107.2815],
      [-6.3255, 107.291],
      [-6.3228, 107.2988],
    ],
    routeSteps: [
      {
        label: 'Keluar GT Karawang Barat (KM 47)',
        detail: 'Masuk lajur utama Jl. Interchange Karawang Barat ke arah timur laut menuju simpang arteri.',
      },
      {
        label: 'Susuri Jl. Arteri Karawang Barat',
        detail: 'Terus melalui koridor komersial Telukjambe Timur hingga pertigaan akses kawasan Resinda.',
      },
      {
        label: 'Belok ke Jl. Resinda Raya No. 1',
        detail: 'Ikuti jalan utama kawasan terpadu Purwadana langsung menuju lobi Resinda Hotel Karawang.',
      },
    ],
  },
  A2: {
    matchKeyword: 'mercure',
    corridorLabel: 'Koridor Interchange Karawang Barat menuju Galuh Mas',
    intermediateWaypoints: [
      [-6.338, 107.282],
      [-6.3315, 107.287],
    ],
    routeSteps: [
      {
        label: 'Keluar GT Karawang Barat (KM 47)',
        detail: 'Ambil jalur Jl. Interchange Karawang Barat mengarah ke kawasan Telukjambe Timur.',
      },
      {
        label: 'Masuk Bundaran Jl. Galuh Mas Raya',
        detail: 'Belok menuju kawasan terpadu Galuh Mas melewati sentra ritel dan perumahan Sukaharja.',
      },
      {
        label: 'Tiba di Mercure Karawang',
        detail: 'Akses gedung hotel berada di sisi bundaran utama Jl. Galuh Mas Raya.',
      },
    ],
  },
  A3: {
    matchKeyword: 'novotel',
    corridorLabel: 'Koridor Langsung Interchange Karawang Barat (KM 47)',
    intermediateWaypoints: [[-6.3435, 107.2752]],
    routeSteps: [
      {
        label: 'Keluar GT Karawang Barat (KM 47)',
        detail: 'Langsung terhubung ke Jl. Interchange Karawang Barat tanpa memutar melalui jalur kota.',
      },
      {
        label: 'Ikuti Jl. Interchange Karawang Barat',
        detail: 'Melaju lurus sekitar 1,4 km di koridor utama gerbang tol menuju Margakaya.',
      },
      {
        label: 'Tiba di Novotel Karawang',
        detail: 'Akses masuk hotel berada langsung di tepi jalur Interchange Telukjambe Barat.',
      },
    ],
  },
  A4: {
    matchKeyword: 'brits',
    corridorLabel: 'Koridor Arteri Karawang Barat menuju Grand Taruma',
    intermediateWaypoints: [
      [-6.334, 107.2835],
      [-6.321, 107.2935],
      [-6.319, 107.3005],
    ],
    routeSteps: [
      {
        label: 'Keluar GT Karawang Barat (KM 47)',
        detail: 'Arahkan kendaraan menyusuri Jl. Interchange Karawang Barat menuju koridor arteri.',
      },
      {
        label: 'Melintas Jl. Arteri Karawang Barat',
        detail: 'Lanjutkan perjalanan melewati simpang Galuh Mas menuju gerbang kawasan Grand Taruma.',
      },
      {
        label: 'Masuk Jl. Tarumanegara Kav. 8',
        detail: 'Masuk kompleks komersial Grand Taruma hingga area parkir utama Brits Hotel Karawang.',
      },
    ],
  },
  A5: {
    matchKeyword: 'swiss',
    corridorLabel: 'Koridor Arteri Barat menuju Pusat Kota Tanjungpura',
    intermediateWaypoints: [
      [-6.332, 107.2845],
      [-6.318, 107.292],
      [-6.3085, 107.301],
    ],
    routeSteps: [
      {
        label: 'Keluar GT Karawang Barat (KM 47)',
        detail: 'Masuk koridor Jl. Interchange dan teruskan ke Jl. Arteri Karawang Barat menuju pusat kota.',
      },
      {
        label: 'Menuju Jalan Protokol Ahmad Yani',
        detail: 'Lewati jembatan dan lanjutkan ke koridor bisnis Jl. Jend. Ahmad Yani, Tanjungpura.',
      },
      {
        label: 'Tiba di Swiss-Belhotel Karawang',
        detail: 'Hotel berada di ruas protokol Jl. Jend. Ahmad Yani No. 29, Karawang Barat.',
      },
    ],
  },
  A6: {
    matchKeyword: 'favehotel',
    corridorLabel: 'Koridor Interchange dan Jl. Arteri Karawang Barat',
    intermediateWaypoints: [
      [-6.336, 107.283],
      [-6.326, 107.292],
    ],
    routeSteps: [
      {
        label: 'Keluar GT Karawang Barat (KM 47)',
        detail: 'Masuk ke Jl. Interchange Karawang Barat menuju jalur arteri utama.',
      },
      {
        label: 'Lanjut ke Jl. Arteri Karawang Barat',
        detail: 'Tempuh ruas arteri dua arah di kawasan Margakaya dengan rute relatif lurus.',
      },
      {
        label: 'Tiba di Favehotel Karawang',
        detail: 'Lokasi tepat di Jl. Arteri Karawang Barat No. 8 dengan akses masuk langsung dari arteri.',
      },
    ],
  },
  A7: {
    matchKeyword: 'akshaya',
    corridorLabel: 'Koridor Telukjambe Timur menuju Karawang Sentra Bizhub',
    intermediateWaypoints: [
      [-6.337, 107.2835],
      [-6.3305, 107.2935],
    ],
    routeSteps: [
      {
        label: 'Keluar GT Karawang Barat (KM 47)',
        detail: 'Ikuti Jl. Interchange Karawang Barat lalu belok menuju poros jalan Telukjambe.',
      },
      {
        label: 'Susuri Jl. Raya Telukjambe',
        detail: 'Lanjutkan perjalanan melewati kawasan komersial menuju klaster perkantoran Telukjambe Timur.',
      },
      {
        label: 'Masuk Karawang Sentra Bizhub',
        detail: 'Belok ke area Bizhub tempat Front One Akshaya Hotel Karawang beroperasi.',
      },
    ],
  },
  A8: {
    matchKeyword: 'delonix',
    corridorLabel: 'Koridor Akses KM 47 menuju KIIC dan Sedana Golf',
    intermediateWaypoints: [[-6.3455, 107.279]],
    routeSteps: [
      {
        label: 'Keluar GT Karawang Barat (KM 47)',
        detail: 'Ambil arah selatan langsung di simpang keluar tol menuju kawasan industri KIIC.',
      },
      {
        label: 'Melintas Gerbang Komplek Sedana Golf',
        detail: 'Masuk jalan lingkungan hijau Komplek Sedana Golf di koridor KM 47 Sukaluyu.',
      },
      {
        label: 'Tiba di Delonix Hotel Karawang',
        detail: 'Ikuti penunjuk arah internal menuju lobi utama di tepi area lapangan golf.',
      },
    ],
  },
  A9: {
    matchKeyword: 'batiqa',
    corridorLabel: 'Koridor GT Karawang Timur (KM 54) menuju Kawasan Industri Suryacipta',
    intermediateWaypoints: [
      [-6.3515, 107.3765],
      [-6.3545, 107.394],
    ],
    routeSteps: [
      {
        label: 'Keluar GT Karawang Timur (KM 54)',
        detail: 'Keluar gerbang tol sisi timur lalu mengarah ke koridor Jl. Raya Klari.',
      },
      {
        label: 'Masuk Gerbang Kawasan Industri Suryacipta',
        detail: 'Belok menuju jalan akses utama kawasan industri di wilayah Kutamekar, Ciampel.',
      },
      {
        label: 'Tiba di Jl. Surya Utama Kav. C-1',
        detail: 'Ikuti jalan boulevard Suryacipta hingga area Batiqa Hotel & Apartments Karawang.',
      },
    ],
  },
  A10: {
    matchKeyword: 'boutique',
    corridorLabel: 'Koridor Arteri Barat menuju Ruko Dharmawangsa Grand Taruma',
    intermediateWaypoints: [
      [-6.334, 107.2835],
      [-6.323, 107.2915],
    ],
    routeSteps: [
      {
        label: 'Keluar GT Karawang Barat (KM 47)',
        detail: 'Masuk Jl. Interchange Karawang Barat menuju jalur arteri arah Telukjambe Timur.',
      },
      {
        label: 'Susuri Jl. Arteri Karawang Barat',
        detail: 'Lanjutkan sekitar 3,3 km hingga persimpangan akses area komersial Grand Taruma.',
      },
      {
        label: 'Masuk Ruko Dharmawangsa Blok A7-8',
        detail: 'Tiba di deretan komersial Grand Taruma tempat Front One Boutique Hotel Karawang berada.',
      },
    ],
  },
};

const TOLL_GATE_MAPS_QUERY: Readonly<Record<TollGateName, string>> = {
  'GT Karawang Barat': 'Gerbang Tol Karawang Barat, Karawang, Jawa Barat',
  'GT Karawang Timur': 'Gerbang Tol Karawang Timur, Karawang, Jawa Barat',
};

export function getGoogleMapsDirectionsUrl(
  hotel: Pick<HotelRecord, 'name' | 'nearestTollGate' | 'latitude' | 'longitude' | 'isBaseline'>,
): string {
  const params = new URLSearchParams({
    api: '1',
    origin: TOLL_GATE_MAPS_QUERY[hotel.nearestTollGate],
    destination: hotel.isBaseline
      ? `${hotel.name}, Karawang, Jawa Barat`
      : `${hotel.latitude},${hotel.longitude}`,
    travelmode: 'driving',
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function getGoogleMapsPlaceUrl(
  hotel: Pick<HotelRecord, 'name' | 'latitude' | 'longitude' | 'isBaseline'>,
): string {
  const params = new URLSearchParams({
    api: '1',
    query: hotel.isBaseline
      ? `${hotel.name}, Karawang, Jawa Barat`
      : `${hotel.latitude},${hotel.longitude}`,
  });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

function buildFallbackWaypoints(
  gateCoord: [number, number],
  hotelCoord: [number, number],
): [number, number][] {
  const [gLat, gLng] = gateCoord;
  const [hLat, hLng] = hotelCoord;
  const dLat = hLat - gLat;
  const dLng = hLng - gLng;
  const wp1: [number, number] = [
    Number((gLat + dLat * 0.42).toFixed(5)),
    Number((gLng + dLng * 0.22).toFixed(5)),
  ];
  const wp2: [number, number] = [
    Number((gLat + dLat * 0.78).toFixed(5)),
    Number((gLng + dLng * 0.68).toFixed(5)),
  ];
  return [gateCoord, wp1, wp2, hotelCoord];
}

function buildRouteProfile(
  hotel: HotelRecord,
  c2Scale: number,
  c2CategoryLabel: string,
): HotelRouteProfile {
  const gate = TOLL_GATES[hotel.nearestTollGate];
  const gateCoord: [number, number] = [gate.latitude, gate.longitude];
  const hotelCoord: [number, number] = [hotel.latitude, hotel.longitude];
  const estimatedMinutes = Math.max(3, Math.round((hotel.tollDistanceKm / 22) * 60));
  const distText = hotel.tollDistanceKm.toFixed(1).replace('.', ',');

  const seed = BASELINE_ROUTE_SEEDS[hotel.code];
  const useSeed = Boolean(seed && hotel.name.toLowerCase().includes(seed.matchKeyword));

  const waypoints: [number, number][] = useSeed && seed
    ? [gateCoord, ...seed.intermediateWaypoints, hotelCoord]
    : buildFallbackWaypoints(gateCoord, hotelCoord);

  const corridorLabel = useSeed && seed
    ? seed.corridorLabel
    : `Koridor ${gate.name} (${gate.kmLabel}) menuju ${hotel.area}`;

  const routeSteps: HotelRouteLeg[] = useSeed && seed
    ? [...seed.routeSteps]
    : [
        {
          label: `Keluar ${gate.name} (${gate.kmLabel})`,
          detail: `Titik awal navigasi dari akses tol terdekat menuju kawasan ${hotel.area}.`,
        },
        {
          label: `Koridor penghubung sekitar ${distText} km`,
          detail: `Mengikuti jalur arteri menuju alamat ${hotel.address}.`,
        },
        {
          label: `Tiba di ${hotel.name}`,
          detail: `Lokasi tujuan tercatat pada koordinat ${hotel.latitude.toFixed(4)}, ${hotel.longitude.toFixed(4)}.`,
        },
      ];

  const accessReason =
    `Berjarak ${distText} km (estimasi ${estimatedMinutes} menit berkendara) dari ${gate.name} (${gate.kmLabel}) melalui ${corridorLabel}. ` +
    `Pada rubrik C2 (Cost), jarak ini masuk kategori ${c2CategoryLabel} (Skala ${c2Scale}/5), sehingga beban biaya jarak dan waktu tempuh ` +
    `${c2Scale <= 2 ? 'sangat efisien dan menjaga nilai Yi tetap kompetitif' : 'diperhitungkan proporsional terhadap atribut manfaat hotel'}.`;

  return {
    gateName: gate.name,
    gateKmLabel: gate.kmLabel,
    gateCoord,
    hotelCoord,
    waypoints,
    corridorLabel,
    estimatedMinutes,
    accessReason,
    routeSteps,
    directionsUrl: getGoogleMapsDirectionsUrl(hotel),
    placeUrl: getGoogleMapsPlaceUrl(hotel),
  };
}

function formatRawCriterionValue(item: MooraHotelResult, code: CriterionCode): string {
  const { hotel, facilityIndex } = item;
  switch (code) {
    case 'C1':
      if (item.roomOption && item.roomOption.profile !== 'couple_2') {
        return `${formatRupiah(hotel.roomRateIdr)} / malam (${item.roomOption.roomTypeName})`;
      }
      return `${formatRupiah(hotel.roomRateIdr)} / malam`;
    case 'C2':
      return `${hotel.tollDistanceKm.toFixed(1).replace('.', ',')} km (${hotel.nearestTollGate})`;
    case 'C3':
      return `${hotel.reviewRating.toFixed(1).replace('.', ',')} / 5,0`;
    case 'C4':
      return `${facilityIndex}/100 (${hotel.facilities.length}/8 item)`;
    case 'C5':
      return `Bintang ${hotel.starClass}`;
  }
}

export function buildHotelDossier(item: MooraHotelResult): HotelDossierSummary {
  const criteriaBreakdown: HotelCriterionBreakdown[] = CRITERIA_DEFINITIONS.map((crit, idx) => {
    const scaleValue = item.matrixX[idx] ?? 1;
    const rubricRow = CONVERSION_RUBRIC.find(
      (row) => row.criterionCode === crit.code && row.scaleValue === scaleValue,
    );
    return {
      code: crit.code,
      label: crit.travelerLabel,
      attrType: crit.attrType,
      rawDisplay: formatRawCriterionValue(item, crit.code),
      scaleValue,
      categoryLabel: rubricRow?.categoryLabel ?? `Skala ${scaleValue}`,
      rangeLabel: rubricRow?.rangeLabel ?? '-',
      normalizedX: item.normalizedX[idx] ?? 0,
      weightedV: item.weightedV[idx] ?? 0,
    };
  });

  const benefitItems = criteriaBreakdown.filter((c) => c.attrType === 'benefit');
  const costItems = criteriaBreakdown.filter((c) => c.attrType === 'cost');

  const strongestBenefit = benefitItems.reduce(
    (best, cur) => (cur.weightedV > best.weightedV ? cur : best),
    benefitItems[0]!,
  );
  const heaviestCost = costItems.reduce(
    (worst, cur) => (cur.weightedV > worst.weightedV ? cur : worst),
    costItems[0]!,
  );

  const c2Row = criteriaBreakdown[1]!;
  const c3Row = criteriaBreakdown[2]!;
  const route = buildRouteProfile(item.hotel, c2Row.scaleValue, c2Row.categoryLabel);

  const facilitySet = new Set(item.hotel.facilities);
  const coreFacilitiesPresent = FACILITY_CATALOG.filter(
    (fac) => fac.points === 15 && facilitySet.has(fac.key),
  ).map((fac) => fac.label);
  const hasPremium = facilitySet.has('fasilitas_premium');

  const facilityStrengthNote =
    `Memiliki ${item.hotel.facilities.length} dari 8 indikator fasilitas (indeks ${item.facilityIndex}/100, Skala C4: ${item.matrixX[3]}/5). ` +
    (coreFacilitiesPresent.length > 0
      ? `Fasilitas utama berbobot +15 poin yang tersedia meliputi ${coreFacilitiesPresent.join(', ')}`
      : 'Belum mencakup fasilitas utama berbobot +15 poin') +
    (hasPremium
      ? ', ditambah fasilitas premium bernilai +10 poin.'
      : `, dengan kontribusi total Benefit (+) sebesar +${formatDecimal4(item.benefitSum)}.`);

  return {
    route,
    criteriaBreakdown,
    strongestBenefit,
    heaviestCost,
    facilityStrengthNote,
    ratingCategory: c3Row.categoryLabel,
  };
}
