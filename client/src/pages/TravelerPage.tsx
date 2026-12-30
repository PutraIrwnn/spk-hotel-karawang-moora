import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  GitCompareArrows,
  Scale,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { formatRupiah } from '@shared/moora.ts';
import { GUEST_OCCUPANCY_OPTIONS } from '@shared/roomCatalog.ts';
import { FACILITY_CATALOG, TRAVELER_PRESETS } from '@shared/rubric.ts';
import type { GuestOccupancyProfile, TollGateName } from '@shared/types.ts';
import { CompareHotelsDrawer } from '../components/CompareHotelsDrawer.tsx';
import { HotelDetailModal } from '../components/HotelDetailModal.tsx';
import { HotelRankList } from '../components/HotelRankList.tsx';
import { KarawangCorridorMap } from '../components/KarawangCorridorMap.tsx';
import { ToastNotice } from '../components/ToastNotice.tsx';
import { TravelerFilterDrawer } from '../components/TravelerFilterDrawer.tsx';
import {
  TravelerOnboardingModal,
  type OnboardingModalMode,
} from '../components/TravelerOnboardingModal.tsx';
import { WebsiteGuideTour } from '../components/WebsiteGuideTour.tsx';
import { useAppState } from '../context/AppStateContext.tsx';

const RATE_OPTIONS: readonly { label: string; value: number | null }[] = [
  { label: 'Semua tarif', value: null },
  { label: 'Maks. Rp 350.000', value: 350_000 },
  { label: 'Maks. Rp 500.000', value: 500_000 },
  { label: 'Maks. Rp 700.000', value: 700_000 },
  { label: 'Maks. Rp 900.000', value: 900_000 },
  { label: 'Maks. Rp 1.250.000', value: 1_250_000 },
  { label: 'Maks. Rp 1.800.000', value: 1_800_000 },
];

const PRESET_UI: Record<string, { shortLabel: string; icon: typeof Scale }> = {
  'standar-aktif': { shortLabel: 'Seimbang', icon: Scale },
  'hemat-biaya': { shortLabel: 'Hemat Biaya', icon: Wallet },
  'bisnis-akses-tol': { shortLabel: 'Bisnis & Tol', icon: Briefcase },
  'kenyamanan-fasilitas': { shortLabel: 'Keluarga & Nyaman', icon: Users },
};

const MAX_COMPARE = 3;
const SAVED_STORAGE_KEY = 'ruteinap_saved_hotels';

export function TravelerPage() {
  const {
    bootstrap,
    selectedPeriodKey,
    traveler,
    travelerEvaluation,
    applyPreset,
    setFilters,
    setSelectedHotelCode,
    resetTravelerSession,
    openTechnicalAudit,
  } = useAppState();

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('q') ?? '';
  });
  const [hoveredHotelCode, setHoveredHotelCode] = useState<string | null>(null);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [detailHotelCode, setDetailHotelCode] = useState<string | null>(null);
  const openedFromQueryRef = useRef(false);
  const [onboardingMode, setOnboardingMode] = useState<OnboardingModalMode>('closed');
  const [tourOpen, setTourOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [savedCodes, setSavedCodes] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((v): v is string => typeof v === 'string').slice(0, MAX_COMPARE)
        : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedCodes));
    } catch {
      // Ignore storage errors in private browsing
    }
  }, [savedCodes]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Ctrl+K / Cmd+K quick search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (traveler.filters.minStars > 0) count++;
    count += traveler.filters.requiredFacilities.length;
    if (traveler.filters.requireSingleUnit) count++;
    if (traveler.filters.kidFriendlyOnly) count++;
    return count;
  }, [traveler.filters]);

  const hasAnyModification = useMemo(() => {
    return (
      searchQuery.trim().length > 0 ||
      activeFilterCount > 0 ||
      traveler.filters.maxRateIdr !== null ||
      traveler.filters.tollGate !== 'ALL' ||
      (traveler.filters.guestProfile ?? 'couple_2') !== 'couple_2' ||
      traveler.activePresetId !== 'standar-aktif'
    );
  }, [activeFilterCount, searchQuery, traveler.activePresetId, traveler.filters]);

  const displayedResults = useMemo(() => {
    if (!travelerEvaluation) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return travelerEvaluation.visibleResults;
    return travelerEvaluation.visibleResults.filter(
      (r) =>
        r.hotel.name.toLowerCase().includes(q) ||
        r.hotel.area.toLowerCase().includes(q) ||
        r.hotel.nearestTollGate.toLowerCase().includes(q),
    );
  }, [searchQuery, travelerEvaluation]);

  const savedItems = useMemo(() => {
    if (!travelerEvaluation) return [];
    const byCode = new Map(
      travelerEvaluation.allGlobalResults.map((r) => [r.hotel.code, r]),
    );
    return savedCodes
      .map((code) => byCode.get(code))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [savedCodes, travelerEvaluation]);

  if (!travelerEvaluation || !bootstrap) {
    return null;
  }

  const activeGuestProfile: GuestOccupancyProfile = traveler.filters.guestProfile ?? 'couple_2';
  const activePresetMeta = TRAVELER_PRESETS.find((p) => p.id === traveler.activePresetId);
  const detailHotelItem = detailHotelCode
    ? (travelerEvaluation.allGlobalResults.find((r) => r.hotel.code === detailHotelCode) ?? null)
    : null;

  const handleOpenDetail = (code: string) => {
    setSelectedHotelCode(code);
    setDetailHotelCode(code);
  };

  const handleToggleSave = (code: string) => {
    const hotelName =
      travelerEvaluation.allGlobalResults.find((r) => r.hotel.code === code)?.hotel.name ?? 'Hotel';
    setSavedCodes((prev) => {
      if (prev.includes(code)) {
        showToast(`${hotelName} dihapus dari perbandingan`);
        return prev.filter((c) => c !== code);
      }
      if (prev.length >= MAX_COMPARE) {
        showToast(`Maksimal ${MAX_COMPARE} hotel untuk dibandingkan`);
        return prev;
      }
      showToast(`${hotelName} disimpan (${prev.length + 1}/${MAX_COMPARE})`);
      return [...prev, code];
    });
  };

  // Open detail modal automatically if shared link includes ?hotel=...&open=1
  useEffect(() => {
    if (openedFromQueryRef.current || !travelerEvaluation || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const hotelParam = params.get('hotel')?.trim().toUpperCase();
    const shouldOpen = params.get('open') === '1';
    if (hotelParam && shouldOpen) {
      const exists = travelerEvaluation.allGlobalResults.some((r) => r.hotel.code === hotelParam);
      if (exists) {
        openedFromQueryRef.current = true;
        setSelectedHotelCode(hotelParam);
        setDetailHotelCode(hotelParam);
      }
    }
  }, [travelerEvaluation, setSelectedHotelCode]);

  const handleShareLink = async (hotelCode?: string) => {
    const qs = new URLSearchParams();
    if (traveler.activePresetId === 'kustom') {
      qs.set('weights', travelerEvaluation.integerPcts.join(','));
    } else if (traveler.activePresetId !== 'standar-aktif') {
      qs.set('preset', traveler.activePresetId);
    }
    if (traveler.filters.guestProfile && traveler.filters.guestProfile !== 'couple_2') {
      qs.set('guest', traveler.filters.guestProfile);
    }
    if (traveler.filters.maxRateIdr !== null) {
      qs.set('rate', String(traveler.filters.maxRateIdr));
    }
    if (traveler.filters.tollGate !== 'ALL') {
      qs.set('gate', traveler.filters.tollGate);
    }
    if (traveler.filters.minStars > 0) {
      qs.set('stars', String(traveler.filters.minStars));
    }
    if (traveler.filters.requiredFacilities.length > 0) {
      qs.set('fac', traveler.filters.requiredFacilities.join(','));
    }
    if (traveler.filters.requireSingleUnit) {
      qs.set('single', '1');
    }
    if (traveler.filters.kidFriendlyOnly) {
      qs.set('kids', '1');
    }
    if (searchQuery.trim()) {
      qs.set('q', searchQuery.trim());
    }
    if (selectedPeriodKey) {
      qs.set('period', selectedPeriodKey);
    }
    const targetHotel = hotelCode ?? traveler.selectedHotelCode;
    if (targetHotel) {
      qs.set('hotel', targetHotel);
    }
    if (hotelCode) {
      qs.set('open', '1');
    }

    const url = `${window.location.origin}/?${qs.toString()}`;
    const targetItem = targetHotel
      ? travelerEvaluation.allGlobalResults.find((r) => r.hotel.code === targetHotel)
      : travelerEvaluation.visibleResults[0];
    const shareText = targetItem
      ? `Cek rekomendasi ${targetItem.hotel.name} (${formatRupiah(targetItem.hotel.roomRateIdr)}/malam · ${targetItem.hotel.nearestTollGate}) di Rute Inap:\n${url}`
      : `Cek rekomendasi hotel Karawang di Rute Inap:\n${url}`;

    const isLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

    try {
      await navigator.clipboard.writeText(shareText);
      showToast(
        isLocal
          ? 'Pesan & tautan disalin (pakai domain asli saat sudah deploy)'
          : 'Pesan & tautan rekomendasi disalin!',
      );
    } catch {
      showToast('Gagal menyalin tautan otomatis');
    }
  };

  const handleGuestChange = (profile: GuestOccupancyProfile) => {
    setFilters((prev) => ({
      ...prev,
      guestProfile: profile,
      ...(profile === 'couple_2' ? { requireSingleUnit: false, kidFriendlyOnly: false } : {}),
    }));
  };

  const handleResetAll = () => {
    setSearchQuery('');
    resetTravelerSession();
  };

  return (
    <div className="space-y-6">
      {/* Clean Travel Header + Search Controls */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="hero-title text-[var(--ink-primary)]">
              Temukan hotel terbaik di Karawang
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--ink-secondary)]">
              Bandingkan tarif, jarak ke pintu tol, rating ulasan, dan fasilitas sesuai rencana menginap Anda.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleShareLink()}
              title="Salin tautan rekomendasi saat ini"
              className="min-h-11 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:border-[var(--brand-border)] hover:text-[var(--brand-ink)]"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Bagikan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTourOpen(false);
                setOnboardingMode('wizard');
              }}
              className="min-h-11 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--brand-border)] bg-[var(--brand-soft)] px-4 py-2 text-xs font-semibold text-[var(--brand-ink)] transition-colors hover:bg-[#bae6fd]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Bantu pilihkan
            </button>
          </div>
        </div>

        {/* Real-time Quick Search (Ctrl+K) */}
        <div className="relative mt-4">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama hotel, kawasan (Galuh Mas, Suryacipta, KIIC)..."
            aria-label="Cari hotel atau kawasan di Karawang"
            className="min-h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-10 pr-20 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors focus:border-[var(--brand-bright)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-muted)] sm:inline-block">
              Ctrl+K
            </kbd>
          )}
        </div>

        {/* Purpose Chips */}
        <div
          data-tour-id="priority-weights"
          className="mt-4 flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Pilih gaya perjalanan"
        >
          {TRAVELER_PRESETS.map((preset) => {
            const ui = PRESET_UI[preset.id] ?? { shortLabel: preset.name, icon: Scale };
            const Icon = ui.icon;
            const active = traveler.activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`min-h-10 inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all duration-150 ${
                  active
                    ? 'border-[var(--brand)] bg-[var(--brand)] text-white shadow-xs'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:border-[var(--brand-border)] hover:bg-[var(--brand-soft)]/60'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {ui.shortLabel}
              </button>
            );
          })}
          {traveler.activePresetId === 'kustom' && (
            <span className="inline-flex items-center rounded-lg border border-[var(--brand-border)] bg-[var(--brand-soft)] px-3 py-2 text-xs font-semibold text-[var(--brand-ink)]">
              Prioritas kustom
            </span>
          )}
        </div>

        {/* Compact Inline Filter Strip */}
        <div
          data-tour-id="strict-filters"
          className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
        >
          <select
            aria-label="Kapasitas tamu dan tipe kamar"
            value={activeGuestProfile}
            onChange={(e) => handleGuestChange(e.target.value as GuestOccupancyProfile)}
            className="min-h-11 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            {GUEST_OCCUPANCY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.shortLabel}
              </option>
            ))}
          </select>

          <select
            aria-label="Batas tarif maksimum per malam"
            value={traveler.filters.maxRateIdr === null ? '' : String(traveler.filters.maxRateIdr)}
            onChange={(e) => {
              const v = e.target.value;
              setFilters((prev) => ({
                ...prev,
                maxRateIdr: v === '' ? null : Number(v),
              }));
            }}
            className="min-h-11 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            {RATE_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value === null ? '' : String(opt.value)}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Gerbang tol terdekat"
            value={traveler.filters.tollGate}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                tollGate: e.target.value as TollGateName | 'ALL',
              }))
            }
            className="min-h-11 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            <option value="ALL">Semua gerbang tol</option>
            <option value="GT Karawang Barat">GT Karawang Barat</option>
            <option value="GT Karawang Timur">GT Karawang Timur</option>
          </select>

          <button
            type="button"
            onClick={() => setFilterDrawerOpen(true)}
            className="min-h-11 inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-2 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]/50"
          >
            <SlidersHorizontal className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="num-tabular pop-in rounded-full bg-[var(--brand)] px-2 py-0.5 text-[11px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Active removable filter chips */}
        {hasAnyModification && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--bg-subtle)] pt-3">
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="inline-flex items-center gap-1 rounded-md bg-[var(--brand-soft)] px-2.5 py-1 text-xs font-medium text-[var(--brand-deep)] hover:bg-[#bae6fd]"
              >
                Cari: &ldquo;{searchQuery.trim()}&rdquo;
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
            {traveler.filters.maxRateIdr !== null && (
              <button
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, maxRateIdr: null }))}
                className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-inset)]"
              >
                ≤ {formatRupiah(traveler.filters.maxRateIdr)}
                <X className="h-3 w-3 text-[var(--ink-muted)]" aria-hidden="true" />
              </button>
            )}
            {traveler.filters.tollGate !== 'ALL' && (
              <button
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, tollGate: 'ALL' }))}
                className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-inset)]"
              >
                {traveler.filters.tollGate}
                <X className="h-3 w-3 text-[var(--ink-muted)]" aria-hidden="true" />
              </button>
            )}
            {traveler.filters.minStars > 0 && (
              <button
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, minStars: 0 }))}
                className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-inset)]"
              >
                Min. bintang {traveler.filters.minStars}
                <X className="h-3 w-3 text-[var(--ink-muted)]" aria-hidden="true" />
              </button>
            )}
            {traveler.filters.requiredFacilities.map((key) => {
              const meta = FACILITY_CATALOG.find((f) => f.key === key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      requiredFacilities: prev.requiredFacilities.filter((f) => f !== key),
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-inset)]"
                >
                  {meta?.label ?? key}
                  <X className="h-3 w-3 text-[var(--ink-muted)]" aria-hidden="true" />
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleResetAll}
              className="ml-1 px-1.5 py-1 text-xs font-semibold text-[var(--brand)] hover:text-[var(--brand-hover)]"
            >
              Reset semua
            </button>
          </div>
        )}
      </section>

      {/* Main Clean Split: Hotel List (left) + Sticky Corridor Map (right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div data-tour-id="rank-and-fluctuation" className="min-w-0 space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-0.5">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              <span className="num-tabular font-bold">{displayedResults.length}</span> hotel di Karawang
              <span className="ml-1.5 font-normal text-[var(--ink-muted)]">
                · diurutkan sesuai {activePresetMeta?.name ?? 'prioritas kustom'}
              </span>
            </h2>
            <button
              type="button"
              onClick={() => openTechnicalAudit()}
              className="text-xs font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--brand)]"
            >
              Lihat cara perhitungan →
            </button>
          </div>

          <HotelRankList
            results={displayedResults}
            allGlobalResults={travelerEvaluation.allGlobalResults}
            selectedCode={traveler.selectedHotelCode}
            hoveredCode={hoveredHotelCode}
            savedCodes={savedCodes}
            onToggleSave={handleToggleSave}
            onHoverHotel={setHoveredHotelCode}
            onSelectHotel={(code) => setSelectedHotelCode(code)}
            onOpenDetail={handleOpenDetail}
            onClearSearch={searchQuery ? () => setSearchQuery('') : undefined}
          />
        </div>

        <aside
          data-tour-id="visual-stage"
          className="min-w-0 lg:sticky lg:top-20 lg:col-span-5"
        >
          <KarawangCorridorMap
            results={displayedResults}
            allGlobalResults={travelerEvaluation.allGlobalResults}
            selectedCode={traveler.selectedHotelCode}
            hoveredCode={hoveredHotelCode}
            onHoverHotel={setHoveredHotelCode}
            onSelectHotel={(code) => setSelectedHotelCode(code)}
            onOpenDetail={handleOpenDetail}
            compact
          />
        </aside>
      </div>

      {/* Floating Compare Tray when >=1 hotel saved */}
      {savedItems.length > 0 && (
        <div className="toast-enter fixed bottom-5 left-1/2 z-40 flex items-center gap-3 rounded-full border border-[var(--brand-border)] bg-[var(--bg-card)] py-2 pl-4 pr-2 shadow-[var(--shadow-floating)]">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink-primary)]">
            <GitCompareArrows className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
            <span className="num-tabular">{savedItems.length}</span> tersimpan
          </span>
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="min-h-9 rounded-full bg-[var(--brand)] px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--brand-hover)]"
          >
            Bandingkan
          </button>
        </div>
      )}

      <TravelerFilterDrawer
        open={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        totalMatches={travelerEvaluation.filteredCount}
      />

      <CompareHotelsDrawer
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        items={savedItems}
        allGlobalResults={travelerEvaluation.allGlobalResults}
        onRemove={(code) => setSavedCodes((prev) => prev.filter((c) => c !== code))}
        onClearAll={() => {
          setSavedCodes([]);
          setCompareOpen(false);
        }}
        onOpenDetail={handleOpenDetail}
      />

      <HotelDetailModal
        item={detailHotelItem}
        allVisibleResults={displayedResults}
        allGlobalResults={travelerEvaluation.allGlobalResults}
        isSaved={detailHotelItem ? savedCodes.includes(detailHotelItem.hotel.code) : false}
        onToggleSave={handleToggleSave}
        onShare={handleShareLink}
        onClose={() => setDetailHotelCode(null)}
        onSelectHotelCode={(code) => handleOpenDetail(code)}
        onOpenAudit={(code) => openTechnicalAudit(code)}
      />

      <TravelerOnboardingModal
        mode={onboardingMode}
        onModeChange={setOnboardingMode}
        onCompleteAndStartTour={() => {
          setOnboardingMode('closed');
          setTourOpen(true);
        }}
        onCompleteAndOpenDetail={(code) => {
          setOnboardingMode('closed');
          handleOpenDetail(code);
        }}
        onDismissToPage={() => setOnboardingMode('closed')}
      />

      <WebsiteGuideTour open={tourOpen} onClose={() => setTourOpen(false)} />
      <ToastNotice message={toastMessage} />
    </div>
  );
}
