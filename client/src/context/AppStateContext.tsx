import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { evaluateTravelerRecommendations, resolveHotelsForPeriod } from '@shared/moora.ts';
import { TRAVELER_PRESETS } from '@shared/rubric.ts';
import type {
  AdminSessionState,
  BootstrapPayload,
  CriterionWeight,
  EvaluationPeriod,
  FacilityKey,
  GuestOccupancyProfile,
  HotelRecord,
  MooraMode,
  TollGateName,
  TravelerEvaluationResult,
  TravelerFilters,
} from '@shared/types.ts';
import { FACILITY_CATALOG } from '@shared/rubric.ts';
import { parseCustomWeightsParam } from '@shared/validation.ts';
import { fetchAdminMe, fetchBootstrap } from '../lib/api.ts';

export type AppRoute = '/' | '/moora' | '/audit' | '/admin';

export interface TravelerSessionState {
  rawPriorities: [number, number, number, number, number];
  activePresetId: string;
  filters: TravelerFilters;
  requestedMode: MooraMode;
  selectedHotelCode: string | null;
}

export const DEFAULT_TRAVELER_FILTERS: TravelerFilters = {
  maxRateIdr: null,
  requiredFacilities: [],
  tollGate: 'ALL',
  minStars: 0,
  guestProfile: 'couple_2',
  requireSingleUnit: false,
  kidFriendlyOnly: false,
};

function parseRoute(pathname: string): AppRoute {
  if (pathname === '/moora' || pathname.startsWith('/moora/')) {
    return '/moora';
  }
  if (pathname === '/audit' || pathname.startsWith('/audit/')) {
    return '/audit';
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return '/admin';
  }
  return '/';
}

function weightsToTuple(weights: readonly CriterionWeight[]): [number, number, number, number, number] {
  const map = new Map(weights.map((w) => [w.code, w.weightPct]));
  return [
    map.get('C1') ?? 25,
    map.get('C2') ?? 20,
    map.get('C3') ?? 15,
    map.get('C4') ?? 25,
    map.get('C5') ?? 15,
  ];
}

function readInitialQueryState(): {
  weights: [number, number, number, number, number] | null;
  presetId: string | null;
  filters: TravelerFilters;
  periodKey: string | null;
  hotelCode: string | null;
} {
  if (typeof window === 'undefined') {
    return {
      weights: null,
      presetId: null,
      filters: DEFAULT_TRAVELER_FILTERS,
      periodKey: null,
      hotelCode: null,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const weights = parseCustomWeightsParam(params.get('weights') ?? undefined);
  const periodRaw = params.get('period')?.trim() ?? '';
  const periodKey = /^\d{4}-(0[1-9]|1[0-2])$/.test(periodRaw) ? periodRaw : null;
  const hotelRaw = params.get('hotel')?.trim() ?? '';
  const hotelCode = /^A\d+$/i.test(hotelRaw) ? hotelRaw.toUpperCase() : null;

  const presetRaw = params.get('preset')?.trim() ?? '';
  const presetId = TRAVELER_PRESETS.some((p) => p.id === presetRaw) ? presetRaw : null;

  const rateRaw = Number(params.get('rate'));
  const maxRateIdr = Number.isFinite(rateRaw) && rateRaw > 0 ? rateRaw : null;

  const gateRaw = params.get('gate')?.trim() ?? '';
  const tollGate: TollGateName | 'ALL' =
    gateRaw === 'GT Karawang Barat' || gateRaw === 'GT Karawang Timur' ? gateRaw : 'ALL';

  const starsRaw = Number(params.get('stars'));
  const minStars = starsRaw === 3 || starsRaw === 4 ? starsRaw : 0;

  const guestRaw = params.get('guest')?.trim() ?? '';
  const guestProfile: GuestOccupancyProfile =
    guestRaw === 'family_kids' || guestRaw === 'group_4' ? guestRaw : 'couple_2';

  const validFacilityKeys = new Set<string>(FACILITY_CATALOG.map((f) => f.key));
  const facParam = params.get('fac')?.trim() ?? '';
  const requiredFacilities = facParam
    ? (facParam
        .split(',')
        .map((k) => k.trim())
        .filter((k) => validFacilityKeys.has(k)) as FacilityKey[])
    : [];

  return {
    weights,
    presetId,
    filters: {
      maxRateIdr,
      requiredFacilities,
      tollGate,
      minStars,
      guestProfile,
      requireSingleUnit: params.get('single') === '1',
      kidFriendlyOnly: params.get('kids') === '1',
    },
    periodKey,
    hotelCode,
  };
}

interface AppStateContextValue {
  route: AppRoute;
  navigate: (nextRoute: AppRoute, search?: string) => void;
  openTechnicalAudit: (hotelCode?: string) => void;
  bootstrap: BootstrapPayload | null;
  loading: boolean;
  error: string | null;
  adminSession: AdminSessionState;
  setAdminSession: (session: AdminSessionState) => void;
  refreshBootstrap: () => Promise<void>;
  refreshAdminSession: () => Promise<void>;
  selectedPeriodKey: string;
  setSelectedPeriodKey: (periodKey: string) => void;
  selectedPeriod: EvaluationPeriod | null;
  activePeriodHotels: HotelRecord[];
  traveler: TravelerSessionState;
  travelerEvaluation: TravelerEvaluationResult | null;
  setPriorityAt: (index: 0 | 1 | 2 | 3 | 4, value: number) => void;
  applyPreset: (presetId: string) => void;
  applyOnboardingPreferences: (payload: {
    presetId: string;
    filters: TravelerFilters;
  }) => void;
  setFilters: (updater: TravelerFilters | ((prev: TravelerFilters) => TravelerFilters)) => void;
  setRequestedMode: (mode: MooraMode) => void;
  setSelectedHotelCode: (code: string | null) => void;
  resetTravelerSession: () => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const initialQuery = useMemo(() => readInitialQueryState(), []);

  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseRoute(window.location.pathname) : '/',
  );
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSessionState>({
    authenticated: false,
    showDemoHint: false,
  });

  const [selectedPeriodKey, setSelectedPeriodKey] = useState<string>(
    initialQuery.periodKey ?? '2026-11',
  );

  const [traveler, setTraveler] = useState<TravelerSessionState>(() => {
    const presetMeta = initialQuery.presetId
      ? TRAVELER_PRESETS.find((p) => p.id === initialQuery.presetId)
      : undefined;
    return {
      rawPriorities:
        initialQuery.weights ??
        (presetMeta ? [...presetMeta.weights] : [25, 20, 15, 25, 15]),
      activePresetId: initialQuery.weights
        ? 'kustom'
        : (presetMeta?.id ?? 'standar-aktif'),
      filters: initialQuery.filters,
      requestedMode: 'global_mask',
      selectedHotelCode: initialQuery.hotelCode,
    };
  });

  const initializedWeightsRef = useRef(
    Boolean(initialQuery.weights || initialQuery.presetId),
  );

  const navigate = useCallback((nextRoute: AppRoute, search = '') => {
    if (typeof window !== 'undefined') {
      const normalizedSearch =
        search && !search.startsWith('?') ? `?${search}` : search;
      const targetUrl = `${nextRoute}${normalizedSearch}`;
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (currentUrl !== targetUrl) {
        window.history.pushState({}, '', targetUrl);
      }
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    setError(null);
    try {
      const data = await fetchBootstrap();
      setBootstrap(data);
      const activeTuple = weightsToTuple(data.activeWeights);
      setTraveler((prev) => {
        if (!initializedWeightsRef.current || prev.activePresetId === 'standar-aktif') {
          initializedWeightsRef.current = true;
          return {
            ...prev,
            rawPriorities: activeTuple,
          };
        }
        return prev;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data sistem SPK.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshAdminSession = useCallback(async () => {
    try {
      const session = await fetchAdminMe();
      setAdminSession(session);
    } catch {
      setAdminSession({ authenticated: false, showDemoHint: false });
    }
  }, []);

  useEffect(() => {
    void refreshBootstrap();
    void refreshAdminSession();
  }, [refreshBootstrap, refreshAdminSession]);

  const setPriorityAt = useCallback((index: 0 | 1 | 2 | 3 | 4, value: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(value)));
    setTraveler((prev) => {
      const next: [number, number, number, number, number] = [...prev.rawPriorities];
      next[index] = clamped;
      return {
        ...prev,
        rawPriorities: next,
        activePresetId: 'kustom',
      };
    });
  }, []);

  const applyPreset = useCallback(
    (presetId: string) => {
      if (presetId === 'standar-aktif' && bootstrap) {
        setTraveler((prev) => ({
          ...prev,
          rawPriorities: weightsToTuple(bootstrap.activeWeights),
          activePresetId: 'standar-aktif',
        }));
        return;
      }
      const preset = TRAVELER_PRESETS.find((p) => p.id === presetId);
      if (!preset) {
        return;
      }
      setTraveler((prev) => ({
        ...prev,
        rawPriorities: [...preset.weights],
        activePresetId: preset.id,
      }));
    },
    [bootstrap],
  );

  const applyOnboardingPreferences = useCallback(
    ({ presetId, filters }: { presetId: string; filters: TravelerFilters }) => {
      const preset = TRAVELER_PRESETS.find((p) => p.id === presetId);
      const nextWeights: [number, number, number, number, number] =
        presetId === 'standar-aktif' && bootstrap
          ? weightsToTuple(bootstrap.activeWeights)
          : preset
            ? ([...preset.weights] as [number, number, number, number, number])
            : bootstrap
              ? weightsToTuple(bootstrap.activeWeights)
              : ([25, 20, 15, 25, 15] as [number, number, number, number, number]);

      setTraveler((prev) => ({
        ...prev,
        rawPriorities: nextWeights,
        activePresetId: preset ? preset.id : 'standar-aktif',
        filters: {
          maxRateIdr: filters.maxRateIdr,
          requiredFacilities: [...filters.requiredFacilities],
          tollGate: filters.tollGate,
          minStars: filters.minStars,
          guestProfile: filters.guestProfile ?? 'couple_2',
          requireSingleUnit: Boolean(filters.requireSingleUnit),
          kidFriendlyOnly: Boolean(filters.kidFriendlyOnly),
        },
        selectedHotelCode: null,
      }));
    },
    [bootstrap],
  );

  const setFilters = useCallback(
    (updater: TravelerFilters | ((prev: TravelerFilters) => TravelerFilters)) => {
      setTraveler((prev) => ({
        ...prev,
        filters: typeof updater === 'function' ? updater(prev.filters) : updater,
      }));
    },
    [],
  );

  const setRequestedMode = useCallback((requestedMode: MooraMode) => {
    setTraveler((prev) => ({ ...prev, requestedMode }));
  }, []);

  const setSelectedHotelCode = useCallback((selectedHotelCode: string | null) => {
    setTraveler((prev) => ({ ...prev, selectedHotelCode }));
  }, []);

  const resetTravelerSession = useCallback(() => {
    const activeTuple = bootstrap
      ? weightsToTuple(bootstrap.activeWeights)
      : ([25, 20, 15, 25, 15] as [number, number, number, number, number]);
    setTraveler({
      rawPriorities: activeTuple,
      activePresetId: 'standar-aktif',
      filters: DEFAULT_TRAVELER_FILTERS,
      requestedMode: 'global_mask',
      selectedHotelCode: null,
    });
  }, [bootstrap]);

  const selectedPeriod = useMemo<EvaluationPeriod | null>(() => {
    if (!bootstrap || bootstrap.periods.length === 0) return null;
    return (
      bootstrap.periods.find((p) => p.periodKey === selectedPeriodKey) ??
      bootstrap.periods.find((p) => p.periodKey === bootstrap.defaultPeriodKey) ??
      bootstrap.periods[0] ??
      null
    );
  }, [bootstrap, selectedPeriodKey]);

  useEffect(() => {
    if (selectedPeriod && selectedPeriod.periodKey !== selectedPeriodKey) {
      setSelectedPeriodKey(selectedPeriod.periodKey);
    }
  }, [selectedPeriod, selectedPeriodKey]);

  const activePeriodHotels = useMemo<HotelRecord[]>(() => {
    if (!bootstrap) return [];
    return resolveHotelsForPeriod(bootstrap.hotels, selectedPeriod);
  }, [bootstrap, selectedPeriod]);

  const travelerEvaluation = useMemo<TravelerEvaluationResult | null>(() => {
    if (!bootstrap || activePeriodHotels.length === 0) {
      return null;
    }
    return evaluateTravelerRecommendations(
      activePeriodHotels,
      traveler.rawPriorities,
      bootstrap.activeWeights,
      traveler.filters,
      traveler.requestedMode,
    );
  }, [bootstrap, activePeriodHotels, traveler.rawPriorities, traveler.filters, traveler.requestedMode]);

  useEffect(() => {
    if (!travelerEvaluation) {
      return;
    }
    const visibleCodes = new Set(travelerEvaluation.visibleResults.map((r) => r.hotel.code));
    if (traveler.selectedHotelCode && !visibleCodes.has(traveler.selectedHotelCode)) {
      const top = travelerEvaluation.visibleResults[0]?.hotel.code ?? null;
      setTraveler((prev) => ({ ...prev, selectedHotelCode: top }));
    } else if (!traveler.selectedHotelCode && travelerEvaluation.visibleResults.length > 0) {
      const top = travelerEvaluation.visibleResults[0]!.hotel.code;
      setTraveler((prev) => ({ ...prev, selectedHotelCode: top }));
    }
  }, [travelerEvaluation, traveler.selectedHotelCode]);

  const openTechnicalAudit = useCallback(
    (hotelCode?: string) => {
      const qs = new URLSearchParams();
      if (traveler.activePresetId !== 'standar-aktif' && travelerEvaluation) {
        qs.set('source', 'custom');
        qs.set('weights', travelerEvaluation.integerPcts.join(','));
      } else {
        qs.set('source', 'active');
      }
      if (selectedPeriod?.periodKey) {
        qs.set('period', selectedPeriod.periodKey);
      }
      if (hotelCode) {
        qs.set('hotel', hotelCode);
      }
      navigate('/moora', qs.toString());
    },
    [navigate, selectedPeriod?.periodKey, traveler.activePresetId, travelerEvaluation],
  );

  const value = useMemo<AppStateContextValue>(
    () => ({
      route,
      navigate,
      openTechnicalAudit,
      bootstrap,
      loading,
      error,
      adminSession,
      setAdminSession,
      refreshBootstrap,
      refreshAdminSession,
      selectedPeriodKey: selectedPeriod?.periodKey ?? selectedPeriodKey,
      setSelectedPeriodKey,
      selectedPeriod,
      activePeriodHotels,
      traveler,
      travelerEvaluation,
      setPriorityAt,
      applyPreset,
      applyOnboardingPreferences,
      setFilters,
      setRequestedMode,
      setSelectedHotelCode,
      resetTravelerSession,
    }),
    [
      route,
      navigate,
      openTechnicalAudit,
      bootstrap,
      loading,
      error,
      adminSession,
      refreshBootstrap,
      refreshAdminSession,
      selectedPeriodKey,
      selectedPeriod,
      activePeriodHotels,
      traveler,
      travelerEvaluation,
      setPriorityAt,
      applyPreset,
      applyOnboardingPreferences,
      setFilters,
      setRequestedMode,
      setSelectedHotelCode,
      resetTravelerSession,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState harus dipakai di dalam AppStateProvider.');
  }
  return ctx;
}
