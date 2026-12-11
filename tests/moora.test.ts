import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertRoomRateToScale,
  convertTollDistanceToScale,
  convertRatingToScale,
  calculateFacilityIndex,
  convertFacilityIndexToScale,
  convertStarClassToScale,
  convertHotelToMatrixRow,
} from '../shared/rubric.ts';
import { INITIAL_EVALUATION_PERIODS, PAPER_BASELINE_HOTELS, PAPER_DEFAULT_WEIGHTS } from '../shared/baseline.ts';

test('Table 3 conversion closes all boundary gaps deterministically', () => {
  assert.deepEqual(
    [349999, 350000, 500000, 500001, 700000, 700001, 900000, 900001].map(convertRoomRateToScale),
    [1, 2, 2, 3, 3, 4, 4, 5],
  );
  assert.deepEqual(
    [1.49, 1.5, 2.45, 2.5, 3.49, 3.5, 5.0, 5.01].map(convertTollDistanceToScale),
    [1, 2, 2, 3, 3, 4, 4, 5],
  );
  assert.deepEqual(
    [3.49, 3.5, 3.95, 4.0, 4.25, 4.3, 4.55, 4.6].map(convertRatingToScale),
    [1, 2, 2, 3, 3, 4, 4, 5],
  );
  assert.deepEqual(
    [0, 50, 51, 65, 66, 75, 76, 85, 86, 100].map(convertFacilityIndexToScale),
    [1, 1, 2, 2, 3, 3, 4, 4, 5, 5],
  );
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(convertStarClassToScale), [1, 1, 2, 3, 4, 5, 5]);
});

test('Baseline A1..A10 dataset yields exact paper C4 indices and Matrix X rows', () => {
  assert.equal(PAPER_BASELINE_HOTELS.length, 10);
  assert.equal(
    PAPER_DEFAULT_WEIGHTS.reduce((sum, w) => sum + w.weightPct, 0),
    100,
  );
  const byCode = new Map(PAPER_BASELINE_HOTELS.map((h) => [h.code, h]));
  assert.equal(calculateFacilityIndex(byCode.get('A1')!.facilities), 100);
  assert.equal(calculateFacilityIndex(byCode.get('A2')!.facilities), 90);
  assert.equal(calculateFacilityIndex(byCode.get('A3')!.facilities), 90);
  assert.equal(calculateFacilityIndex(byCode.get('A4')!.facilities), 80);
  assert.equal(calculateFacilityIndex(byCode.get('A5')!.facilities), 80);
  assert.equal(calculateFacilityIndex(byCode.get('A6')!.facilities), 80);
  assert.equal(calculateFacilityIndex(byCode.get('A7')!.facilities), 65);
  assert.equal(calculateFacilityIndex(byCode.get('A8')!.facilities), 100);
  assert.equal(calculateFacilityIndex(byCode.get('A9')!.facilities), 80);
  assert.equal(calculateFacilityIndex(byCode.get('A10')!.facilities), 35);

  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A3')!), [3, 1, 5, 5, 4]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A6')!), [2, 2, 4, 4, 3]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A8')!), [4, 2, 4, 5, 4]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A4')!), [3, 4, 4, 4, 4]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A2')!), [4, 4, 4, 5, 4]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A5')!), [3, 5, 5, 4, 4]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A9')!), [3, 4, 4, 4, 3]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A10')!), [1, 3, 4, 1, 2]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A1')!), [5, 4, 5, 5, 4]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A7')!), [2, 5, 3, 2, 3]);
});

import {
  normalizePrioritySliders,
  computeMoora,
  computeMonthlyTrends,
  evaluateTravelerRecommendations,
  formatDecimal4,
  formatRupiah,
  resolveHotelsForPeriod,
} from '../shared/moora.ts';
import { resolveAllHotelRoomOptions, resolveHotelRoomOption } from '../shared/roomCatalog.ts';
import type { HotelRecord } from '../shared/types.ts';

test('Golden MOORA computation on baseline A1..A10 matches verified values', () => {
  const audit = computeMoora(PAPER_BASELINE_HOTELS, PAPER_DEFAULT_WEIGHTS);
  assert.deepEqual(
    audit.divisors.map((d) => Number(d.toFixed(6))),
    [10.099505, 11.489125, 13.416408, 13.0, 11.269428],
  );
  assert.equal(audit.results.length, 10);
  assert.equal(audit.hasTies, false);
  assert.deepEqual(
    audit.results.map((r) => [r.rank, r.hotel.code, Number(r.yi.toFixed(4))]),
    [
      [1, 'A3', 0.1136],
      [2, 'A6', 0.0773],
      [3, 'A8', 0.0603],
      [4, 'A4', 0.031],
      [5, 'A2', 0.0255],
      [6, 'A5', 0.0248],
      [7, 'A9', 0.0177],
      [8, 'A10', 0.0136],
      [9, 'A1', 0.0119],
      [10, 'A7', -0.0246],
    ],
  );
  assert.equal(formatDecimal4(-0.0246), '-0,0246');
  assert.equal(formatRupiah(680000), 'Rp 680.000');
});

test('normalizePrioritySliders guards all-zero and applies largest-remainder integer quantization', () => {
  const zero = normalizePrioritySliders([0, 0, 0, 0, 0]);
  assert.equal(zero.isAllZero, true);
  assert.deepEqual(zero.integerPcts, [25, 20, 15, 25, 15]);
  assert.deepEqual(zero.effectiveWeights, [0.25, 0.2, 0.15, 0.25, 0.15]);

  const uneven = normalizePrioritySliders([10, 10, 10, 0, 0]);
  assert.equal(uneven.isAllZero, false);
  assert.equal(
    uneven.integerPcts.reduce((a, b) => a + b, 0),
    100,
  );
  assert.deepEqual(uneven.integerPcts, [34, 33, 33, 0, 0]);
  assert.deepEqual(uneven.effectiveWeights, [0.34, 0.33, 0.33, 0, 0]);
});

test('computeMoora aggregates by attrType regardless of criteria array order and handles m=0 & ties', () => {
  const empty = computeMoora([], PAPER_DEFAULT_WEIGHTS);
  assert.equal(empty.results.length, 0);
  assert.deepEqual(empty.divisors, [0, 0, 0, 0, 0]);

  const shuffled = [
    PAPER_DEFAULT_WEIGHTS[2]!,
    PAPER_DEFAULT_WEIGHTS[0]!,
    PAPER_DEFAULT_WEIGHTS[4]!,
    PAPER_DEFAULT_WEIGHTS[1]!,
    PAPER_DEFAULT_WEIGHTS[3]!,
  ];
  const standard = computeMoora(PAPER_BASELINE_HOTELS, PAPER_DEFAULT_WEIGHTS);
  const reordered = computeMoora(PAPER_BASELINE_HOTELS, shuffled);
  assert.deepEqual(
    reordered.results.map((r) => [r.hotel.code, Number(r.yi.toFixed(9))]),
    standard.results.map((r) => [r.hotel.code, Number(r.yi.toFixed(9))]),
  );

  // Tie-breaking: identical Matrix X rows -> same Yi -> reviewRating DESC -> roomRateIdr ASC -> code ASC
  const baseHotel = PAPER_BASELINE_HOTELS[3]!; // A4: [3,4,4,4,4], rate 540k, rating 4.5
  const tiedA: HotelRecord = { ...baseHotel, id: 101, code: 'T1', roomRateIdr: 550_000, reviewRating: 4.5 };
  const tiedB: HotelRecord = { ...baseHotel, id: 102, code: 'T2', roomRateIdr: 520_000, reviewRating: 4.5 };
  const tiedC: HotelRecord = { ...baseHotel, id: 103, code: 'T3', roomRateIdr: 650_000, reviewRating: 4.59 };
  const tiedRes = computeMoora([tiedA, tiedB, tiedC], PAPER_DEFAULT_WEIGHTS);
  assert.equal(tiedRes.hasTies, true);
  assert.deepEqual(
    tiedRes.results.map((r) => [r.rank, r.hotel.code, r.isTie]),
    [
      [1, 'T3', true],
      [2, 'T2', true],
      [3, 'T1', true],
    ],
  );
});

test('evaluateTravelerRecommendations supports global_mask, fallback when m<2, and rank reversal detection', () => {
  const defaultFilters = {
    maxRateIdr: null,
    requiredFacilities: [] as HotelRecord['facilities'],
    tollGate: 'ALL' as const,
    minStars: 1,
  };

  // Fallback on m' = 1 under subset_renormalize
  const singleMatch = evaluateTravelerRecommendations(
    PAPER_BASELINE_HOTELS,
    [25, 20, 15, 25, 15],
    PAPER_DEFAULT_WEIGHTS,
    { ...defaultFilters, tollGate: 'GT Karawang Timur' },
    'subset_renormalize',
  );
  assert.equal(singleMatch.filteredCount, 1);
  assert.equal(singleMatch.modeUsed, 'global_mask');
  assert.ok(singleMatch.fallbackReason !== null);
  assert.equal(singleMatch.visibleResults[0]!.hotel.code, 'A9');
  assert.equal(Number(singleMatch.visibleResults[0]!.yi.toFixed(4)), 0.0177);

  // Rank reversal detection on m' >= 2 when divisor shifts
  const base = PAPER_BASELINE_HOTELS[0]!;
  const h1: HotelRecord = {
    ...base,
    id: 201,
    code: 'R1',
    roomRateIdr: 300_000, // C1=1
    tollDistanceKm: 1.0, // C2=1
    reviewRating: 4.7, // C3=5
    facilities: ['wifi_cepat'], // C4=1
    starClass: 1, // C5=1
  };
  const h2: HotelRecord = {
    ...base,
    id: 202,
    code: 'R2',
    roomRateIdr: 300_000, // C1=1
    tollDistanceKm: 1.0, // C2=1
    reviewRating: 3.0, // C3=1
    facilities: ['kolam_renang', 'restoran_sarapan', 'gym_spa', 'ruang_pertemuan', 'wifi_cepat', 'layanan_antar_jemput', 'parkir', 'fasilitas_premium'], // C4=5
    starClass: 1, // C5=1
  };
  const outlier: HotelRecord = {
    ...base,
    id: 203,
    code: 'R3',
    roomRateIdr: 1_200_000, // C1=5 (filtered out by maxRateIdr)
    tollDistanceKm: 1.0, // C2=1
    reviewRating: 4.8, // C3=5 -> inflates D_3 in global set!
    facilities: ['wifi_cepat'], // C4=1
    starClass: 1, // C5=1
  };
  const weights = [10, 10, 35, 35, 10] as const;
  const revEval = evaluateTravelerRecommendations(
    [h1, h2, outlier],
    weights,
    PAPER_DEFAULT_WEIGHTS,
    { ...defaultFilters, maxRateIdr: 500_000 },
    'subset_renormalize',
  );
  assert.equal(revEval.modeUsed, 'subset_renormalize');
  assert.equal(revEval.rankReversalDetected, true);
  assert.equal(revEval.rankReversals.length, 1);
  assert.equal(revEval.rankReversals[0]!.higherInSubset, 'R1');
  assert.equal(revEval.rankReversals[0]!.lowerInSubset, 'R2');
});

import { projectKarawangCoordToSvg } from '../shared/rubric.ts';
import { buildHotelDossier, getGoogleMapsDirectionsUrl } from '../client/src/lib/hotelDossier.ts';

test('projectKarawangCoordToSvg places main corridor hotels inside bounds and clamps out-of-corridor coordinates', () => {
  const a3 = PAPER_BASELINE_HOTELS.find((h) => h.code === 'A3')!;
  const inside = projectKarawangCoordToSvg(a3.latitude, a3.longitude);
  assert.equal(inside.isOutOfCorridor, false);
  assert.ok(inside.x >= 32 && inside.x <= 768);
  assert.ok(inside.y >= 32 && inside.y <= 408);

  const cikampek = projectKarawangCoordToSvg(-6.42, 107.48);
  assert.equal(cikampek.isOutOfCorridor, true);
  assert.ok(cikampek.x >= 32 && cikampek.x <= 768);
  assert.ok(cikampek.y >= 32 && cikampek.y <= 408);
  assert.equal(cikampek.x, 768);
  assert.equal(cikampek.y, 408);
});

test('buildHotelDossier produces factual breakdown, route waypoints, and directions URL for baseline and custom hotels', () => {
  const audit = computeMoora(PAPER_BASELINE_HOTELS, PAPER_DEFAULT_WEIGHTS);
  assert.equal(audit.results.length, 10);

  for (const res of audit.results) {
    const dossier = buildHotelDossier(res);
    assert.equal(dossier.criteriaBreakdown.length, 5);
    assert.ok(dossier.route.waypoints.length >= 3);
    assert.equal(dossier.route.routeSteps.length, 3);
    assert.ok(dossier.route.estimatedMinutes >= 3);
    const dirUrl = new URL(dossier.route.directionsUrl);
    assert.equal(dirUrl.searchParams.get('api'), '1');
    assert.ok((dirUrl.searchParams.get('origin') ?? '').startsWith('Gerbang Tol Karawang '));
    assert.equal(
      dirUrl.searchParams.get('destination'),
      `${res.hotel.name}, Karawang, Jawa Barat`,
    );
    assert.equal(dirUrl.searchParams.get('travelmode'), 'driving');
    assert.ok(!dossier.route.accessReason.includes('\u2014'));
    assert.ok(!dossier.facilityStrengthNote.includes('\u2014'));
    for (const step of dossier.route.routeSteps) {
      assert.ok(!step.label.includes('\u2014'));
      assert.ok(!step.detail.includes('\u2014'));
    }
  }

  const baseHotel = PAPER_BASELINE_HOTELS[0]!;
  const customHotel: HotelRecord = {
    ...baseHotel,
    id: 99,
    code: 'A11',
    name: 'Hotel Uji Coba Karawang Timur',
    area: 'Klari',
    address: 'Jl. Raya Klari Km 6, Karawang',
    tollDistanceKm: 2.8,
    nearestTollGate: 'GT Karawang Timur',
    latitude: -6.345,
    longitude: 107.382,
    isBaseline: false,
  };
  const customAudit = computeMoora([baseHotel, customHotel], PAPER_DEFAULT_WEIGHTS);
  const customRes = customAudit.results.find((r) => r.hotel.code === 'A11')!;
  const customDossier = buildHotelDossier(customRes);
  assert.equal(customDossier.route.waypoints.length, 4);
  assert.equal(customDossier.route.routeSteps.length, 3);
  assert.equal(getGoogleMapsDirectionsUrl(customHotel), customDossier.route.directionsUrl);
  const customUrl = new URL(customDossier.route.directionsUrl);
  assert.equal(
    customUrl.searchParams.get('origin'),
    'Gerbang Tol Karawang Timur, Karawang, Jawa Barat',
  );
  assert.equal(customUrl.searchParams.get('destination'), '-6.345,107.382');
});

test('computeMonthlyTrends and resolveHotelsForPeriod produce fluctuating Rank #1 winners across 2026-11, 2026-12, and 2027-01', () => {
  assert.equal(INITIAL_EVALUATION_PERIODS.length, 3);
  const decResolved = resolveHotelsForPeriod(PAPER_BASELINE_HOTELS, INITIAL_EVALUATION_PERIODS[1]);
  assert.equal(decResolved[0]!.dataObservedAt, '2026-12');

  const { periodSummaries, hotelTrends } = computeMonthlyTrends(
    PAPER_BASELINE_HOTELS,
    INITIAL_EVALUATION_PERIODS,
    PAPER_DEFAULT_WEIGHTS,
  );
  assert.equal(periodSummaries.length, 3);
  assert.equal(hotelTrends.length, 10);
  assert.deepEqual(
    periodSummaries.map((p) => [p.periodKey, p.topHotelCode]),
    [
      ['2026-11', 'A3'],
      ['2026-12', 'A6'],
      ['2027-01', 'A8'],
    ],
  );
});

test('Guest occupancy room catalog returns verified rates, proportional period scaling, custom fallback, and zero em-dashes', () => {
  const byCode = new Map(PAPER_BASELINE_HOTELS.map((h) => [h.code, h]));

  const a3Family = resolveHotelRoomOption(byCode.get('A3')!, 'family_kids');
  assert.equal(a3Family.effectiveRateIdr, 680_000);
  assert.equal(a3Family.unitsRequired, 1);
  assert.equal(a3Family.kidFriendly, true);

  const a7Group = resolveHotelRoomOption(byCode.get('A7')!, 'group_4');
  assert.equal(a7Group.effectiveRateIdr, 720_000);
  assert.equal(a7Group.unitsRequired, 1);

  const a8Group = resolveHotelRoomOption(byCode.get('A8')!, 'group_4');
  assert.equal(a8Group.effectiveRateIdr, 1_750_000);
  assert.equal(a8Group.unitsRequired, 1);

  const a10Group = resolveHotelRoomOption(byCode.get('A10')!, 'group_4');
  assert.equal(a10Group.effectiveRateIdr, 590_000);
  assert.equal(a10Group.unitsRequired, 2);
  assert.equal(a10Group.kidFriendly, false);

  for (const hotel of PAPER_BASELINE_HOTELS) {
    const allOpts = resolveAllHotelRoomOptions(hotel);
    for (const opt of Object.values(allOpts)) {
      assert.ok(!opt.roomTypeName.includes('\u2014'));
      assert.ok(!opt.maxCapacityLabel.includes('\u2014'));
      assert.ok(!opt.kidPolicyNote.includes('\u2014'));
      assert.ok(!opt.sourceLabel.includes('\u2014'));
    }
  }

  // Monthly period scaling for 2026-12 (A3 rate rises to 920_000 in simulation)
  const decHotels = resolveHotelsForPeriod(PAPER_BASELINE_HOTELS, INITIAL_EVALUATION_PERIODS[1]);
  const a3Dec = decHotels.find((h) => h.code === 'A3')!;
  const a3DecGroup = resolveHotelRoomOption(a3Dec, 'group_4');
  assert.equal(a3DecGroup.baseStandardRateIdr, 920_000);
  assert.ok(a3DecGroup.effectiveRateIdr > 1_250_000);

  // Custom Admin hotel fallback (A11)
  const customHotel: HotelRecord = {
    ...byCode.get('A1')!,
    id: 99,
    code: 'A11',
    name: 'Hotel Kustom Baru Karawang',
    roomRateIdr: 500_000,
    starClass: 4,
    facilities: ['kolam_renang', 'wifi_cepat', 'parkir', 'fasilitas_premium'],
    isBaseline: false,
  };
  const customGroup = resolveHotelRoomOption(customHotel, 'group_4');
  assert.equal(customGroup.unitsRequired, 1);
  assert.equal(customGroup.effectiveRateIdr, 1_000_000);
  assert.equal(customGroup.kidFriendly, true);
});

test('evaluateTravelerRecommendations preserves baseline on couple_2 and dynamically evaluates family_kids & group_4', () => {
  const coupleEval = evaluateTravelerRecommendations(
    PAPER_BASELINE_HOTELS,
    [25, 20, 15, 25, 15],
    PAPER_DEFAULT_WEIGHTS,
    {
      maxRateIdr: null,
      requiredFacilities: [],
      tollGate: 'ALL',
      minStars: 0,
      guestProfile: 'couple_2',
      requireSingleUnit: false,
      kidFriendlyOnly: false,
    },
    'global_mask',
  );
  assert.equal(coupleEval.visibleResults[0]!.hotel.code, 'A3');
  assert.equal(Number(coupleEval.visibleResults[0]!.yi.toFixed(4)), 0.1136);
  assert.equal(Number(coupleEval.visibleResults[1]!.yi.toFixed(4)), 0.0773);
  assert.equal(Number(coupleEval.visibleResults[2]!.yi.toFixed(4)), 0.0603);

  // group_4 with requireSingleUnit: true -> exactly 5 single-unit hotels (A1, A3, A7, A8, A9)
  const singleUnitGroupEval = evaluateTravelerRecommendations(
    PAPER_BASELINE_HOTELS,
    [25, 20, 15, 25, 15],
    PAPER_DEFAULT_WEIGHTS,
    {
      maxRateIdr: null,
      requiredFacilities: [],
      tollGate: 'ALL',
      minStars: 0,
      guestProfile: 'group_4',
      requireSingleUnit: true,
      kidFriendlyOnly: false,
    },
    'global_mask',
  );
  const groupCodes = singleUnitGroupEval.visibleResults.map((r) => r.hotel.code).sort();
  assert.deepEqual(groupCodes, ['A1', 'A3', 'A7', 'A8', 'A9']);

  // family_kids with kidFriendlyOnly: true excludes A10 and scales C1 by 1.5x
  const familyEval = evaluateTravelerRecommendations(
    PAPER_BASELINE_HOTELS,
    [25, 20, 15, 25, 15],
    PAPER_DEFAULT_WEIGHTS,
    {
      maxRateIdr: null,
      requiredFacilities: [],
      tollGate: 'ALL',
      minStars: 0,
      guestProfile: 'family_kids',
      requireSingleUnit: false,
      kidFriendlyOnly: true,
    },
    'global_mask',
  );
  assert.equal(familyEval.filteredCount, 9);
  assert.equal(
    familyEval.visibleResults.some((r) => r.hotel.code === 'A10'),
    false,
  );
  const a3Family = familyEval.visibleResults.find((r) => r.hotel.code === 'A3')!;
  const a1Family = familyEval.visibleResults.find((r) => r.hotel.code === 'A1')!;
  // 680_000 / 1.5 = 453_333 -> C1 scale 2; 1_850_000 / 1.5 = 1_233_333 -> C1 scale 5
  assert.equal(a3Family.matrixX[0], 2);
  assert.equal(a1Family.matrixX[0], 5);
  assert.equal(a3Family.hotel.roomRateIdr, 680_000);
});
