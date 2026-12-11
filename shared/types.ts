export type CriterionCode = 'C1' | 'C2' | 'C3' | 'C4' | 'C5';

export type AttributeType = 'cost' | 'benefit';

export type FacilityKey =
  | 'kolam_renang'
  | 'restoran_sarapan'
  | 'gym_spa'
  | 'ruang_pertemuan'
  | 'wifi_cepat'
  | 'layanan_antar_jemput'
  | 'parkir'
  | 'fasilitas_premium';

export type TollGateName = 'GT Karawang Barat' | 'GT Karawang Timur';

export interface HotelRecord {
  id: number;
  code: string;
  name: string;
  paperAlias: string | null;
  area: string;
  address: string;
  roomRateIdr: number;
  tollDistanceKm: number;
  nearestTollGate: TollGateName;
  reviewRating: number;
  starClass: number;
  latitude: number;
  longitude: number;
  facilities: FacilityKey[];
  dataObservedAt: string;
  isBaseline: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HotelInput {
  name: string;
  paperAlias?: string | null;
  area: string;
  address: string;
  roomRateIdr: number;
  tollDistanceKm: number;
  nearestTollGate: TollGateName;
  reviewRating: number;
  starClass: number;
  latitude: number;
  longitude: number;
  facilities: FacilityKey[];
  dataObservedAt?: string;
}

export interface CriterionDefinition {
  code: CriterionCode;
  name: string;
  travelerLabel: string;
  attrType: AttributeType;
  unit: string;
  paperWeightPct: number;
}

export interface CriterionWeight {
  code: CriterionCode;
  name: string;
  attrType: AttributeType;
  weightPct: number;
  paperWeightPct: number;
  updatedAt?: string;
}

export interface FacilityCatalogItem {
  key: FacilityKey;
  label: string;
  points: number;
  description: string;
}

export interface ConversionRubricRow {
  criterionCode: CriterionCode;
  criterionName: string;
  rangeLabel: string;
  categoryLabel: string;
  indexLabel: string;
  scaleValue: 1 | 2 | 3 | 4 | 5;
}

export type GuestOccupancyProfile = 'couple_2' | 'family_kids' | 'group_4';

export interface HotelRoomOption {
  profile: GuestOccupancyProfile;
  roomTypeName: string;
  unitsRequired: 1 | 2;
  maxCapacityLabel: string;
  effectiveRateIdr: number;
  baseStandardRateIdr: number;
  kidFriendly: boolean;
  kidPolicyNote: string;
  sourceLabel: string;
}

export interface TravelerFilters {
  maxRateIdr: number | null;
  requiredFacilities: FacilityKey[];
  tollGate: TollGateName | 'ALL';
  minStars: number;
  guestProfile?: GuestOccupancyProfile;
  requireSingleUnit?: boolean;
  kidFriendlyOnly?: boolean;
}

export interface TravelerPreset {
  id: string;
  name: string;
  description: string;
  weights: [number, number, number, number, number];
}

export type MooraMode = 'global_mask' | 'subset_renormalize';

export interface MooraOptions {
  mode?: MooraMode;
  rateScaleFactor?: number;
}

export interface MooraHotelResult {
  hotel: HotelRecord;
  facilityIndex: number;
  matrixX: [number, number, number, number, number];
  normalizedX: [number, number, number, number, number];
  weightedV: [number, number, number, number, number];
  benefitSum: number;
  costSum: number;
  yi: number;
  rank: number;
  isTie: boolean;
  deltaVsDefault: number | null;
  roomOption?: HotelRoomOption;
}

export interface RankReversalPair {
  higherInSubset: string;
  lowerInSubset: string;
  subsetRanks: [number, number];
  globalRanks: [number, number];
}

export interface MooraAuditOutput {
  criteria: CriterionWeight[];
  divisors: [number, number, number, number, number];
  results: MooraHotelResult[];
  hasTies: boolean;
  precisionNote: string;
  computedAt: string;
}

export interface TravelerEvaluationResult {
  modeUsed: MooraMode;
  requestedMode: MooraMode;
  fallbackReason: string | null;
  integerPcts: [number, number, number, number, number];
  effectiveWeights: [number, number, number, number, number];
  isAllZero: boolean;
  totalActiveHotels: number;
  filteredCount: number;
  visibleResults: MooraHotelResult[];
  allGlobalResults: MooraHotelResult[];
  rankReversalDetected: boolean;
  rankReversals: RankReversalPair[];
}

export interface RevisionMeta {
  revId: number;
  action: string;
  summary: string;
  checksum: string;
  maxHotelNum: number;
  createdAt: string;
}

export type AuditSource = 'active' | 'baseline' | 'custom';

export type PeriodSourceKind = 'baseline' | 'simulation' | 'observed';

export interface PeriodHotelSnapshot {
  periodKey: string;
  hotelCode: string;
  roomRateIdr: number;
  reviewRating: number;
  starClass: number;
  facilities: FacilityKey[];
}

export interface EvaluationPeriod {
  periodKey: string;
  label: string;
  sourceKind: PeriodSourceKind;
  notes: string;
  snapshots: PeriodHotelSnapshot[];
  createdAt: string;
  updatedAt: string;
}

export interface MonthlyTrendPoint {
  periodKey: string;
  label: string;
  sourceKind: PeriodSourceKind;
  rank: number;
  yi: number;
  roomRateIdr: number;
  reviewRating: number;
  facilityIndex: number;
}

export interface HotelMonthlyTrend {
  hotelCode: string;
  hotelName: string;
  points: MonthlyTrendPoint[];
}

export interface PeriodRankSummary {
  periodKey: string;
  label: string;
  sourceKind: PeriodSourceKind;
  notes: string;
  topHotelCode: string;
  topHotelName: string;
  topYi: number;
  results: MooraHotelResult[];
}

export interface AdminSessionState {
  authenticated: boolean;
  username?: string;
  showDemoHint: boolean;
}

export interface BootstrapPayload {
  hotels: HotelRecord[];
  activeWeights: CriterionWeight[];
  periods: EvaluationPeriod[];
  defaultPeriodKey: string;
  paperBaselineHotels: HotelRecord[];
  paperDefaultWeights: CriterionWeight[];
  facilityCatalog: FacilityCatalogItem[];
  rubricRows: ConversionRubricRow[];
  criteriaDefinitions: CriterionDefinition[];
  presets: TravelerPreset[];
  paperErrataNotes: string[];
  latestRevision: RevisionMeta | null;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}
