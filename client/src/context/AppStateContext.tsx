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
  HotelRecord,
  MooraMode,
  TravelerEvaluationResult,
  TravelerFilters,
} from '@shared/types.ts';
import { fetchAdminMe, fetchBootstrap } from '../lib/api.ts';

export type AppRoute = '/' | '/audit' | '/admin';

export interface TravelerSessionState {
  rawPriorities: [number, number, number, number, number];
  activePresetId: string;
  filters: TravelerFilters;
  requestedMode: MooraMode;
  selectedHotelCode: string | null;
}

const DEFAULT_FILTERS: TravelerFilters = {
  maxRateIdr: null,
  requiredFacilities: [],
  tollGate: 'ALL',
  minStars: 0,
  guestProfile: 'couple_2',
  requireSingleUnit: false,
  kidFriendlyOnly: false,
};

function parseRoute(pathname: string): AppRoute {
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

interface AppStateContextValue {
  route: AppRoute;
  navigate: (nextRoute: AppRoute) => void;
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

  const [selectedPeriodKey, setSelectedPeriodKey] = useState<string>('2026-11');

  const [traveler, setTraveler] = useState<TravelerSessionState>({
    rawPriorities: [25, 20, 15, 25, 15],
    activePresetId: 'standar-aktif',
    filters: DEFAULT_FILTERS,
    requestedMode: 'global_mask',
    selectedHotelCode: null,
  });

  const initializedWeightsRef = useRef(false);

  const navigate = useCallback((nextRoute: AppRoute) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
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
    const activeTuple = bootstrap ? weightsToTuple(bootstrap.activeWeights) : ([25, 20, 15, 25, 15] as [number, number, number, number, number]);
    setTraveler({
      rawPriorities: activeTuple,
      activePresetId: 'standar-aktif',
      filters: DEFAULT_FILTERS,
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

  const value = useMemo<AppStateContextValue>(
    () => ({
      route,
      navigate,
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
