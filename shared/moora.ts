import { getOccupancyRateScaleFactor, resolveHotelRoomOption } from './roomCatalog.ts';
import { calculateFacilityIndex, convertHotelToMatrixRow } from './rubric.ts';
import type {
  CriterionCode,
  CriterionWeight,
  EvaluationPeriod,
  GuestOccupancyProfile,
  HotelMonthlyTrend,
  HotelRecord,
  HotelRoomOption,
  MonthlyTrendPoint,
  MooraAuditOutput,
  MooraHotelResult,
  MooraMode,
  MooraOptions,
  PeriodRankSummary,
  RankReversalPair,
  TravelerEvaluationResult,
  TravelerFilters,
} from './types.ts';

const CRITERIA_ORDER: readonly CriterionCode[] = ['C1', 'C2', 'C3', 'C4', 'C5'];
const TIE_EPSILON = 1e-9;
const WEIGHT_SUM_EPSILON = 1e-6;

export function normalizePrioritySliders(
  rawPriorities: readonly [number, number, number, number, number],
  fallbackPcts: readonly [number, number, number, number, number] = [25, 20, 15, 25, 15],
): {
  isAllZero: boolean;
  integerPcts: [number, number, number, number, number];
  effectiveWeights: [number, number, number, number, number];
} {
  const sanitized = rawPriorities.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const total = sanitized.reduce((sum, v) => sum + v, 0);

  if (total <= 0) {
    const pcts: [number, number, number, number, number] = [
      fallbackPcts[0],
      fallbackPcts[1],
      fallbackPcts[2],
      fallbackPcts[3],
      fallbackPcts[4],
    ];
    return {
      isAllZero: true,
      integerPcts: pcts,
      effectiveWeights: [pcts[0] / 100, pcts[1] / 100, pcts[2] / 100, pcts[3] / 100, pcts[4] / 100],
    };
  }

  const exacts = sanitized.map((v) => (v / total) * 100);
  const floors = exacts.map((x) => Math.floor(x));
  const remainders = exacts.map((x, idx) => ({ idx, rem: x - floors[idx]! }));
  let remaining = 100 - floors.reduce((sum, f) => sum + f, 0);

  remainders.sort((a, b) => (b.rem !== a.rem ? b.rem - a.rem : a.idx - b.idx));
  for (let i = 0; i < remaining; i++) {
    const target = remainders[i % remainders.length]!;
    floors[target.idx] = floors[target.idx]! + 1;
  }

  const integerPcts: [number, number, number, number, number] = [
    floors[0]!,
    floors[1]!,
    floors[2]!,
    floors[3]!,
    floors[4]!,
  ];

  return {
    isAllZero: false,
    integerPcts,
    effectiveWeights: [
      integerPcts[0] / 100,
      integerPcts[1] / 100,
      integerPcts[2] / 100,
      integerPcts[3] / 100,
      integerPcts[4] / 100,
    ],
  };
}

function normalizeCriteriaOrder(weights: readonly CriterionWeight[]): CriterionWeight[] {
  const byCode = new Map<CriterionCode, CriterionWeight>(weights.map((w) => [w.code, w]));
  return CRITERIA_ORDER.map((code) => {
    const found = byCode.get(code);
    if (!found) {
      throw new Error(`Kriteria wajib ${code} tidak ditemukan.`);
    }
    return found;
  });
}

export function computeMoora(
  hotels: readonly HotelRecord[],
  weights: readonly CriterionWeight[],
  options?: MooraOptions,
): MooraAuditOutput {
  const orderedCriteria = normalizeCriteriaOrder(weights);
  const rateScaleFactor = options?.rateScaleFactor ?? 1;
  const weightSumPct = orderedCriteria.reduce((sum, c) => sum + c.weightPct, 0);
  if (Math.abs(weightSumPct / 100 - 1) > WEIGHT_SUM_EPSILON) {
    throw new Error(`Total bobot kriteria harus 100% (diterima ${weightSumPct}%).`);
  }

  const computedAt = new Date().toISOString();
  const precisionNote = 'Perhitungan presisi penuh IEEE-754 (float64); tampilan dibulatkan 4 desimal.';

  if (hotels.length === 0) {
    return {
      criteria: orderedCriteria,
      divisors: [0, 0, 0, 0, 0],
      results: [],
      hasTies: false,
      precisionNote,
      computedAt,
    };
  }

  const rows = hotels.map((hotel) => ({
    hotel,
    facilityIndex: calculateFacilityIndex(hotel.facilities),
    matrixX: convertHotelToMatrixRow(hotel, rateScaleFactor),
  }));

  const sqSums = [0, 0, 0, 0, 0];
  for (const row of rows) {
    for (let j = 0; j < 5; j++) {
      const val = row.matrixX[j]!;
      sqSums[j] = sqSums[j]! + val * val;
    }
  }

  const divisors: [number, number, number, number, number] = [
    Math.sqrt(sqSums[0]!),
    Math.sqrt(sqSums[1]!),
    Math.sqrt(sqSums[2]!),
    Math.sqrt(sqSums[3]!),
    Math.sqrt(sqSums[4]!),
  ];

  for (let j = 0; j < 5; j++) {
    if (divisors[j]! <= 0) {
      throw new Error(`Pembagi vektor kriteria ${orderedCriteria[j]!.code} bernilai nol.`);
    }
  }

  const effectiveWeights = orderedCriteria.map((c) => c.weightPct / 100);

  const computed: MooraHotelResult[] = rows.map((row) => {
    const normalizedX: [number, number, number, number, number] = [
      row.matrixX[0] / divisors[0],
      row.matrixX[1] / divisors[1],
      row.matrixX[2] / divisors[2],
      row.matrixX[3] / divisors[3],
      row.matrixX[4] / divisors[4],
    ];

    const weightedV: [number, number, number, number, number] = [
      normalizedX[0] * effectiveWeights[0]!,
      normalizedX[1] * effectiveWeights[1]!,
      normalizedX[2] * effectiveWeights[2]!,
      normalizedX[3] * effectiveWeights[3]!,
      normalizedX[4] * effectiveWeights[4]!,
    ];

    let benefitSum = 0;
    let costSum = 0;
    for (let j = 0; j < 5; j++) {
      if (orderedCriteria[j]!.attrType === 'benefit') {
        benefitSum += weightedV[j]!;
      } else {
        costSum += weightedV[j]!;
      }
    }

    const yi = benefitSum - costSum;
    return {
      hotel: row.hotel,
      facilityIndex: row.facilityIndex,
      matrixX: row.matrixX,
      normalizedX,
      weightedV,
      benefitSum,
      costSum,
      yi,
      rank: 0,
      isTie: false,
      deltaVsDefault: null,
    };
  });

  computed.sort((a, b) => {
    if (Math.abs(a.yi - b.yi) > TIE_EPSILON) {
      return b.yi - a.yi;
    }
    if (a.hotel.reviewRating !== b.hotel.reviewRating) {
      return b.hotel.reviewRating - a.hotel.reviewRating;
    }
    if (a.hotel.roomRateIdr !== b.hotel.roomRateIdr) {
      return a.hotel.roomRateIdr - b.hotel.roomRateIdr;
    }
    return a.hotel.code.localeCompare(b.hotel.code, 'en', { numeric: true });
  });

  let hasTies = false;
  for (let i = 0; i < computed.length; i++) {
    computed[i]!.rank = i + 1;
    const prevTied = i > 0 && Math.abs(computed[i]!.yi - computed[i - 1]!.yi) <= TIE_EPSILON;
    const nextTied = i < computed.length - 1 && Math.abs(computed[i]!.yi - computed[i + 1]!.yi) <= TIE_EPSILON;
    if (prevTied || nextTied) {
      computed[i]!.isTie = true;
      hasTies = true;
    }
  }

  return {
    criteria: orderedCriteria,
    divisors,
    results: computed,
    hasTies,
    precisionNote,
    computedAt,
  };
}

export function applyWeightPctsToCriteria(
  baseCriteria: readonly CriterionWeight[],
  integerPcts: readonly [number, number, number, number, number],
): CriterionWeight[] {
  const ordered = normalizeCriteriaOrder(baseCriteria);
  return ordered.map((c, idx) => ({
    ...c,
    weightPct: integerPcts[idx]!,
  }));
}

function matchesTravelerFilters(
  hotel: HotelRecord,
  filters: TravelerFilters,
  roomOption?: HotelRoomOption,
): boolean {
  if (filters.maxRateIdr !== null && hotel.roomRateIdr > filters.maxRateIdr) {
    return false;
  }
  if (filters.tollGate !== 'ALL' && hotel.nearestTollGate !== filters.tollGate) {
    return false;
  }
  if (hotel.starClass < filters.minStars) {
    return false;
  }
  if (filters.requireSingleUnit && roomOption && roomOption.unitsRequired !== 1) {
    return false;
  }
  if (filters.kidFriendlyOnly && roomOption && !roomOption.kidFriendly) {
    return false;
  }
  for (const req of filters.requiredFacilities) {
    if (!hotel.facilities.includes(req)) {
      return false;
    }
  }
  return true;
}

export function evaluateTravelerRecommendations(
  allHotels: readonly HotelRecord[],
  activeRawPriorities: readonly [number, number, number, number, number],
  defaultWeights: readonly CriterionWeight[],
  filters: TravelerFilters,
  requestedMode: MooraMode = 'global_mask',
): TravelerEvaluationResult {
  const orderedDefault = normalizeCriteriaOrder(defaultWeights);
  const fallbackPcts: [number, number, number, number, number] = [
    orderedDefault[0]!.weightPct,
    orderedDefault[1]!.weightPct,
    orderedDefault[2]!.weightPct,
    orderedDefault[3]!.weightPct,
    orderedDefault[4]!.weightPct,
  ];
  const { isAllZero, integerPcts, effectiveWeights } = normalizePrioritySliders(activeRawPriorities, fallbackPcts);
  const activeCriteria = applyWeightPctsToCriteria(orderedDefault, integerPcts);

  const guestProfile: GuestOccupancyProfile = filters.guestProfile ?? 'couple_2';
  const rateScaleFactor = getOccupancyRateScaleFactor(guestProfile);
  const roomOptionByCode = new Map<string, HotelRoomOption>();
  const adjustedHotels: HotelRecord[] = allHotels.map((hotel) => {
    const roomOption = resolveHotelRoomOption(hotel, guestProfile);
    roomOptionByCode.set(hotel.code, roomOption);
    if (guestProfile === 'couple_2' || roomOption.effectiveRateIdr === hotel.roomRateIdr) {
      return hotel;
    }
    return {
      ...hotel,
      roomRateIdr: roomOption.effectiveRateIdr,
    };
  });

  const defaultRankMap = new Map<string, number>();
  const defaultAudit = computeMoora(adjustedHotels, orderedDefault, { rateScaleFactor });
  for (const r of defaultAudit.results) {
    defaultRankMap.set(r.hotel.code, r.rank);
  }

  const globalAudit = computeMoora(adjustedHotels, activeCriteria, { rateScaleFactor });
  const allGlobalResults: MooraHotelResult[] = globalAudit.results.map((r) => {
    const defaultRank = defaultRankMap.get(r.hotel.code) ?? null;
    return {
      ...r,
      deltaVsDefault: defaultRank === null ? null : defaultRank - r.rank,
      roomOption: roomOptionByCode.get(r.hotel.code),
    };
  });

  const filteredGlobal = allGlobalResults.filter((r) =>
    matchesTravelerFilters(r.hotel, filters, r.roomOption),
  );
  const filteredHotels = filteredGlobal.map((r) => r.hotel);

  let modeUsed: MooraMode = requestedMode;
  let fallbackReason: string | null = null;
  let visibleResults = filteredGlobal;
  const rankReversals: RankReversalPair[] = [];

  if (requestedMode === 'subset_renormalize') {
    if (filteredHotels.length < 2) {
      modeUsed = 'global_mask';
      fallbackReason =
        filteredHotels.length === 0
          ? 'Tidak ada hotel yang memenuhi filter; hitung ulang subset tidak dapat dijalankan.'
          : 'Hanya 1 hotel tersisa setelah filter; normalisasi ulang pada 1 hotel tidak bermakna sehingga sistem otomatis memakai normalisasi global.';
    } else {
      const subsetAudit = computeMoora(filteredHotels, activeCriteria, { rateScaleFactor });
      const globalRankByCode = new Map(allGlobalResults.map((r) => [r.hotel.code, r.rank]));

      visibleResults = subsetAudit.results.map((r) => {
        const defaultRank = defaultRankMap.get(r.hotel.code) ?? null;
        return {
          ...r,
          deltaVsDefault: defaultRank === null ? null : defaultRank - r.rank,
          roomOption: roomOptionByCode.get(r.hotel.code),
        };
      });

      for (let i = 0; i < visibleResults.length; i++) {
        for (let j = i + 1; j < visibleResults.length; j++) {
          const higher = visibleResults[i]!;
          const lower = visibleResults[j]!;
          const gHigher = globalRankByCode.get(higher.hotel.code)!;
          const gLower = globalRankByCode.get(lower.hotel.code)!;
          if (gHigher > gLower) {
            rankReversals.push({
              higherInSubset: higher.hotel.code,
              lowerInSubset: lower.hotel.code,
              subsetRanks: [higher.rank, lower.rank],
              globalRanks: [gHigher, gLower],
            });
          }
        }
      }
    }
  }

  return {
    modeUsed,
    requestedMode,
    fallbackReason,
    integerPcts,
    effectiveWeights,
    isAllZero,
    totalActiveHotels: allHotels.length,
    filteredCount: filteredHotels.length,
    visibleResults,
    allGlobalResults,
    rankReversalDetected: rankReversals.length > 0,
    rankReversals,
  };
}

export function resolveHotelsForPeriod(
  baseHotels: readonly HotelRecord[],
  period: EvaluationPeriod | null | undefined,
): HotelRecord[] {
  if (!period) {
    return [...baseHotels];
  }
  const snapshotMap = new Map(period.snapshots.map((s) => [s.hotelCode, s]));
  return baseHotels.map((hotel) => {
    const snap = snapshotMap.get(hotel.code);
    if (!snap) {
      return {
        ...hotel,
        dataObservedAt: period.periodKey,
      };
    }
    return {
      ...hotel,
      roomRateIdr: snap.roomRateIdr,
      reviewRating: snap.reviewRating,
      starClass: snap.starClass,
      facilities: [...snap.facilities].sort(),
      dataObservedAt: period.periodKey,
    };
  });
}

export function computeMonthlyTrends(
  baseHotels: readonly HotelRecord[],
  periods: readonly EvaluationPeriod[],
  weights: readonly CriterionWeight[],
): {
  periodSummaries: PeriodRankSummary[];
  hotelTrends: HotelMonthlyTrend[];
} {
  const sortedPeriods = [...periods].sort((a, b) => a.periodKey.localeCompare(b.periodKey));
  const periodSummaries: PeriodRankSummary[] = [];
  const pointsByCode = new Map<string, MonthlyTrendPoint[]>();

  for (const hotel of baseHotels) {
    pointsByCode.set(hotel.code, []);
  }

  for (const period of sortedPeriods) {
    const resolvedHotels = resolveHotelsForPeriod(baseHotels, period);
    const audit = computeMoora(resolvedHotels, weights);
    const top = audit.results[0];

    periodSummaries.push({
      periodKey: period.periodKey,
      label: period.label,
      sourceKind: period.sourceKind,
      notes: period.notes,
      topHotelCode: top?.hotel.code ?? '-',
      topHotelName: top?.hotel.name ?? '-',
      topYi: top?.yi ?? 0,
      results: audit.results,
    });

    for (const res of audit.results) {
      const list = pointsByCode.get(res.hotel.code) ?? [];
      list.push({
        periodKey: period.periodKey,
        label: period.label,
        sourceKind: period.sourceKind,
        rank: res.rank,
        yi: res.yi,
        roomRateIdr: res.hotel.roomRateIdr,
        reviewRating: res.hotel.reviewRating,
        facilityIndex: res.facilityIndex,
      });
      pointsByCode.set(res.hotel.code, list);
    }
  }

  const latestSummary = periodSummaries[periodSummaries.length - 1];
  const orderCodes = latestSummary
    ? latestSummary.results.map((r) => r.hotel.code)
    : baseHotels.map((h) => h.code);
  const nameByCode = new Map(baseHotels.map((h) => [h.code, h.name]));

  const hotelTrends: HotelMonthlyTrend[] = orderCodes.map((code) => ({
    hotelCode: code,
    hotelName: nameByCode.get(code) ?? code,
    points: pointsByCode.get(code) ?? [],
  }));

  return { periodSummaries, hotelTrends };
}

export function formatDecimal4(value: number): string {
  const fixed = value.toFixed(4);
  const normalized = fixed === '-0.0000' ? '0.0000' : fixed;
  return normalized.replace('.', ',');
}

export function formatRupiah(value: number): string {
  return `Rp ${Math.round(value).toLocaleString('id-ID')}`;
}
