import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  Compass,
  MapPin,
  Navigation,
  Sparkles,
  Star,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  evaluateTravelerRecommendations,
  formatDecimal4,
  formatRupiah,
} from '@shared/moora.ts';
import { GUEST_OCCUPANCY_OPTIONS } from '@shared/roomCatalog.ts';
import { FACILITY_CATALOG, TRAVELER_PRESETS } from '@shared/rubric.ts';
import type {
  CriterionWeight,
  FacilityKey,
  GuestOccupancyProfile,
  TollGateName,
  TravelerFilters,
} from '@shared/types.ts';
import { useAppState } from '../context/AppStateContext.tsx';
import { buildHotelDossier } from '../lib/hotelDossier.ts';
import {
  buildPlainLanguageReasons,
  computeMatchPercent,
  estimateDriveMinutes,
  formatGateShort,
} from '../lib/hotelMatch.ts';
import { getHotelVisualProfile } from '../lib/hotelVisuals.ts';
import { PresetVignette } from './PresetVignette.tsx';
import { RuteInapMark } from './RuteInapMark.tsx';

export type OnboardingModalMode = 'closed' | 'wizard' | 'result';

interface TravelerOnboardingModalProps {
  mode: OnboardingModalMode;
  onModeChange: (nextMode: OnboardingModalMode) => void;
  onCompleteAndStartTour: () => void;
  onCompleteAndOpenDetail: (hotelCode: string) => void;
  onDismissToPage: () => void;
}

const TOTAL_WIZARD_STEPS = 5;

const STEP_META = [
  {
    short: 'Tujuan',
    question: 'Tujuan menginapmu di Karawang?',
    helper: 'Kami otomatis menyesuaikan prioritas rekomendasi agar paling pas untuk perjalananmu.',
  },
  {
    short: 'Tamu',
    question: 'Berapa orang yang menginap?',
    helper: 'Untuk keluarga atau rombongan, harga otomatis menyesuaikan tipe kamar yang cukup.',
  },
  {
    short: 'Anggaran',
    question: 'Berapa batas bujet per malam?',
    helper: 'Hotel di atas batas ini akan disembunyikan supaya pilihan tetap nyaman di kantong.',
  },
  {
    short: 'Pintu Tol',
    question: 'Dekat gerbang tol mana?',
    helper: 'Pilih pintu tol tujuanmu di Tol Jakarta–Cikampek, atau bebas semua arah.',
  },
  {
    short: 'Fasilitas',
    question: 'Ada fasilitas wajib atau bintang minimal?',
    helper: 'Opsional — boleh langsung klik tombol hasil kalau ingin melihat semua opsi terbaik.',
  },
] as const;

const PURPOSE_OPTIONS: readonly {
  presetId: string;
  headline: string;
  subline: string;
}[] = [
  {
    presetId: 'bisnis-akses-tol',
    headline: 'Bisnis / Kawasan Industri',
    subline: 'Cepat ke pintu tol, nyaman buat kerja & meeting.',
  },
  {
    presetId: 'hemat-biaya',
    headline: 'Hemat & Ramah Kantong',
    subline: 'Prioritaskan harga terbaik dengan akses tetap strategis.',
  },
  {
    presetId: 'kenyamanan-fasilitas',
    headline: 'Keluarga / Staycation',
    subline: 'Utamakan fasilitas lengkap, kolam renang, & rating tinggi.',
  },
  {
    presetId: 'standar-aktif',
    headline: 'Seimbang (All-in-One)',
    subline: 'Gabungan ideal harga, lokasi, rating, dan fasilitas.',
  },
];

const BUDGET_OPTIONS_STANDARD: readonly {
  value: number | null;
  label: string;
  desc: string;
}[] = [
  {
    value: 500_000,
    label: 'Hingga Rp 500.000',
    desc: 'Hotel ekonomis & bisnis ringkas.',
  },
  {
    value: 700_000,
    label: 'Hingga Rp 700.000',
    desc: 'Menengah nyaman & beberapa bintang 4.',
  },
  {
    value: 900_000,
    label: 'Hingga Rp 900.000',
    desc: 'Hampir semua hotel bisnis & keluarga populer.',
  },
  {
    value: null,
    label: 'Bebas semua harga',
    desc: 'Tampilkan seluruh pilihan tanpa batas tarif.',
  },
];

const BUDGET_OPTIONS_MULTI: readonly {
  value: number | null;
  label: string;
  desc: string;
}[] = [
  {
    value: 850_000,
    label: 'Hingga Rp 850.000',
    desc: 'Family suite ekonomis atau apartment suite.',
  },
  {
    value: 1_250_000,
    label: 'Hingga Rp 1.250.000',
    desc: 'Suite bintang 4, extra bed, atau 2 kamar bisnis.',
  },
  {
    value: 1_800_000,
    label: 'Hingga Rp 1.800.000',
    desc: '2-Bedroom Residence & kamar connecting.',
  },
  {
    value: null,
    label: 'Bebas semua harga',
    desc: 'Tampilkan seluruh opsi keluarga termasuk premium.',
  },
];

const TOLL_OPTIONS: readonly {
  value: TollGateName | 'ALL';
  label: string;
  desc: string;
}[] = [
  {
    value: 'ALL',
    label: 'Semua Gerbang Tol',
    desc: 'Bandingkan area Karawang Barat maupun Timur sekaligus.',
  },
  {
    value: 'GT Karawang Barat',
    label: 'GT Karawang Barat (KM 47)',
    desc: 'Terdekat ke KIIC, Galuh Mas, Grand Taruma & Telukjambe.',
  },
  {
    value: 'GT Karawang Timur',
    label: 'GT Karawang Timur (KM 54)',
    desc: 'Terdekat ke Kawasan Industri Suryacipta & sisi timur.',
  },
];

const STAR_CHOICES: readonly { value: number; label: string }[] = [
  { value: 0, label: 'Semua Bintang' },
  { value: 3, label: 'Min. ★3' },
  { value: 4, label: 'Min. ★4' },
];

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

export function TravelerOnboardingModal({
  mode,
  onModeChange,
  onCompleteAndStartTour,
  onCompleteAndOpenDetail,
  onDismissToPage,
}: TravelerOnboardingModalProps) {
  const {
    bootstrap,
    activePeriodHotels,
    selectedPeriodKey,
    traveler,
    applyOnboardingPreferences,
  } = useAppState();

  const [stepIndex, setStepIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<'next' | 'prev'>('next');
  const [matching, setMatching] = useState(false);
  const [showTechDetail, setShowTechDetail] = useState(false);
  const [draftPresetId, setDraftPresetId] = useState<string>('standar-aktif');
  const [draftFilters, setDraftFilters] = useState<TravelerFilters>({
    maxRateIdr: null,
    requiredFacilities: [],
    tollGate: 'ALL',
    minStars: 0,
    guestProfile: 'couple_2',
    requireSingleUnit: false,
    kidFriendlyOnly: false,
  });

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const matchTimerRef = useRef<number | null>(null);
  const onDismissRef = useRef(onDismissToPage);
  onDismissRef.current = onDismissToPage;

  const isOpen = mode !== 'closed';
  const prevOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      setStepIndex(0);
      setSlideDir('next');
      setMatching(false);
      setShowTechDetail(false);
      setDraftPresetId(
        traveler.activePresetId === 'kustom' ? 'standar-aktif' : traveler.activePresetId,
      );
      setDraftFilters({
        maxRateIdr: traveler.filters.maxRateIdr,
        requiredFacilities: [...traveler.filters.requiredFacilities],
        tollGate: traveler.filters.tollGate,
        minStars: traveler.filters.minStars,
        guestProfile: traveler.filters.guestProfile ?? 'couple_2',
        requireSingleUnit: Boolean(traveler.filters.requireSingleUnit),
        kidFriendlyOnly: Boolean(traveler.filters.kidFriendlyOnly),
      });
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, traveler.activePresetId, traveler.filters]);

  useEffect(() => {
    return () => {
      if (matchTimerRef.current !== null) {
        window.clearTimeout(matchTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onDismissRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [isOpen]);

  const draftWeightsTuple = useMemo<[number, number, number, number, number]>(() => {
    if (draftPresetId === 'standar-aktif' && bootstrap) {
      return weightsToTuple(bootstrap.activeWeights);
    }
    const preset = TRAVELER_PRESETS.find((p) => p.id === draftPresetId);
    if (preset) {
      return [...preset.weights] as [number, number, number, number, number];
    }
    return [25, 20, 15, 25, 15];
  }, [draftPresetId, bootstrap]);

  const draftEvaluation = useMemo(() => {
    if (!bootstrap || activePeriodHotels.length === 0) return null;
    return evaluateTravelerRecommendations(
      activePeriodHotels,
      draftWeightsTuple,
      bootstrap.activeWeights,
      draftFilters,
      traveler.requestedMode,
    );
  }, [bootstrap, activePeriodHotels, draftWeightsTuple, draftFilters, traveler.requestedMode]);

  if (!isOpen || !bootstrap) return null;

  const activePresetMeta =
    TRAVELER_PRESETS.find((p) => p.id === draftPresetId) ?? TRAVELER_PRESETS[0]!;

  const goToStep = (target: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_WIZARD_STEPS - 1, target));
    if (clamped === stepIndex) return;
    setSlideDir(clamped > stepIndex ? 'next' : 'prev');
    setStepIndex(clamped);
  };

  const toggleFacility = (key: FacilityKey) => {
    setDraftFilters((prev) => {
      const exists = prev.requiredFacilities.includes(key);
      return {
        ...prev,
        requiredFacilities: exists
          ? prev.requiredFacilities.filter((f) => f !== key)
          : [...prev.requiredFacilities, key],
      };
    });
  };

  const applyDraftNow = () => {
    applyOnboardingPreferences({
      presetId: draftPresetId,
      filters: draftFilters,
    });
  };

  const handleRevealResults = () => {
    applyDraftNow();
    setShowTechDetail(false);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      onModeChange('result');
      return;
    }
    setMatching(true);
    if (matchTimerRef.current !== null) {
      window.clearTimeout(matchTimerRef.current);
    }
    matchTimerRef.current = window.setTimeout(() => {
      setMatching(false);
      onModeChange('result');
    }, 1050);
  };

  const handleRelaxFilters = () => {
    const relaxed: TravelerFilters = {
      maxRateIdr: null,
      requiredFacilities: [],
      tollGate: 'ALL',
      minStars: 0,
      guestProfile: draftFilters.guestProfile ?? 'couple_2',
      requireSingleUnit: false,
      kidFriendlyOnly: false,
    };
    setDraftFilters(relaxed);
    applyOnboardingPreferences({
      presetId: draftPresetId,
      filters: relaxed,
    });
  };

  const handleSelectDraftGuestProfile = (nextProfile: GuestOccupancyProfile) => {
    setDraftFilters((prev) => {
      const prevProfile = prev.guestProfile ?? 'couple_2';
      const switchedFamilyGroup =
        (prevProfile === 'couple_2') !== (nextProfile === 'couple_2');
      return {
        ...prev,
        guestProfile: nextProfile,
        ...(switchedFamilyGroup ? { maxRateIdr: null } : {}),
        ...(nextProfile === 'couple_2'
          ? { requireSingleUnit: false, kidFriendlyOnly: false }
          : {}),
      };
    });
  };

  const currentStep = STEP_META[stepIndex] ?? STEP_META[0];
  const visibleResults = draftEvaluation?.visibleResults ?? [];
  const allGlobalResults = draftEvaluation?.allGlobalResults ?? visibleResults;
  const topWinner = visibleResults[0] ?? null;
  const runnerUps = visibleResults.slice(1, 3);
  const winnerDossier = topWinner ? buildHotelDossier(topWinner) : null;
  const winnerVisual = topWinner ? getHotelVisualProfile(topWinner.hotel) : null;
  const winnerMatchPct = topWinner ? computeMatchPercent(topWinner, allGlobalResults) : 0;
  const winnerReasons = topWinner
    ? buildPlainLanguageReasons(topWinner, visibleResults, draftFilters.maxRateIdr)
    : [];

  const activeGuestProfile: GuestOccupancyProfile = draftFilters.guestProfile ?? 'couple_2';
  const activeGuestMeta =
    GUEST_OCCUPANCY_OPTIONS.find((o) => o.id === activeGuestProfile) ??
    GUEST_OCCUPANCY_OPTIONS[0]!;
  const activeBudgetOptions =
    activeGuestProfile === 'couple_2' ? BUDGET_OPTIONS_STANDARD : BUDGET_OPTIONS_MULTI;

  const selectedBudgetLabel =
    draftFilters.maxRateIdr === null
      ? 'Bebas tarif'
      : `≤ ${formatRupiah(draftFilters.maxRateIdr)}`;
  const selectedTollLabel =
    draftFilters.tollGate === 'ALL' ? 'Semua tol' : formatGateShort(draftFilters.tollGate);

  return createPortal(
    <div
      className="backdrop-enter fixed inset-0 z-50 flex items-end justify-center bg-[#0f172a]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 lg:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget && !matching) {
          onDismissToPage();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-modal-title"
        className="modal-enter flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-floating)] sm:rounded-2xl"
      >
        {matching ? (
          /* Playful Pin-Hop Matching Reveal State */
          <div className="flex min-h-[380px] flex-col items-center justify-center px-6 py-12 text-center">
            <div className="relative flex flex-col items-center">
              <div className="pin-hop relative z-10 text-[var(--brand)]">
                <RuteInapMark className="h-16 w-16" />
              </div>
              <div className="relative -mt-0.5 flex h-5 w-16 items-center justify-center">
                <span
                  aria-hidden="true"
                  className="pin-ripple absolute h-4 w-10 rounded-[100%] border border-[var(--brand-bright)]"
                />
                <span
                  aria-hidden="true"
                  className="pin-shadow h-1.5 w-8 rounded-[100%] bg-[var(--brand-deep)]"
                />
              </div>
            </div>

            <h2
              id="onboarding-modal-title"
              className="intro-wordmark mt-6 text-xl font-bold text-[var(--ink-primary)]"
            >
              Mencocokkan hotel paling pas...
            </h2>
            <p className="intro-tagline mt-1.5 max-w-sm text-xs text-[var(--ink-secondary)]">
              Membandingkan {activePeriodHotels.length} hotel untuk{' '}
              <strong>{activeGuestMeta.shortLabel}</strong> · {selectedBudgetLabel} ·{' '}
              {selectedTollLabel}.
            </p>
            <div className="mt-5 h-1 w-40 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div className="hotel-loader-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[var(--brand)] via-[var(--brand-bright)] to-[var(--brand)]" />
            </div>
          </div>
        ) : mode === 'wizard' ? (
          <>
            {/* Interactive Step Header */}
            <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-card)] px-5 pb-4 pt-5 sm:px-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand)]">
                    <RuteInapMark className="h-4 w-4" />
                    Asisten Rute Inap
                    <span className="text-[var(--ink-muted)] font-medium">
                      · {stepIndex + 1}/{TOTAL_WIZARD_STEPS}
                    </span>
                  </span>
                  <h2
                    id="onboarding-modal-title"
                    key={`title-${stepIndex}`}
                    className={`${slideDir === 'next' ? 'wizard-step-next' : 'wizard-step-prev'} mt-1.5 text-xl font-bold leading-snug text-[var(--ink-primary)] sm:text-[22px]`}
                  >
                    {currentStep.question}
                  </h2>
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={onDismissToPage}
                  aria-label="Tutup asisten"
                  className="min-h-10 min-w-10 inline-flex shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {currentStep.helper}
              </p>

              {/* Clickable Stepper Pills */}
              <div className="mt-4 grid grid-cols-5 gap-1.5" role="tablist" aria-label="Langkah asisten">
                {STEP_META.map((meta, idx) => {
                  const isCurrent = idx === stepIndex;
                  const isDone = idx < stepIndex;
                  return (
                    <button
                      key={meta.short}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      onClick={() => goToStep(idx)}
                      className="group flex flex-col gap-1.5 text-left"
                    >
                      <span
                        className={`h-1.5 w-full rounded-full transition-all duration-300 ${
                          isCurrent
                            ? 'bg-[var(--brand)]'
                            : isDone
                              ? 'bg-[var(--brand-bright)]'
                              : 'bg-[var(--bg-inset)] group-hover:bg-[#cbd5e1]'
                        }`}
                      />
                      <span
                        className={`hidden text-[10.5px] font-semibold transition-colors sm:block ${
                          isCurrent
                            ? 'text-[var(--brand)]'
                            : isDone
                              ? 'text-[var(--ink-secondary)]'
                              : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {meta.short}
                      </span>
                    </button>
                  );
                })}
              </div>
            </header>

            {/* Animated Step Body */}
            <div className="editorial-scroll flex-1 overflow-y-auto overflow-x-hidden px-5 py-5 sm:px-6">
              <div
                key={`step-body-${stepIndex}`}
                className={slideDir === 'next' ? 'wizard-step-next' : 'wizard-step-prev'}
              >
                {stepIndex === 0 && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {PURPOSE_OPTIONS.map((opt) => {
                      const active = draftPresetId === opt.presetId;
                      return (
                        <button
                          key={opt.presetId}
                          type="button"
                          onClick={() => setDraftPresetId(opt.presetId)}
                          className={`group rounded-xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                            active
                              ? 'border-[var(--brand)] bg-[var(--brand-soft)]/55 ring-2 ring-[var(--brand-soft)] shadow-[var(--shadow-card-hover)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-card)] hover:border-[var(--brand-border)] hover:shadow-[var(--shadow-card-hover)]'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <PresetVignette presetId={opt.presetId} active={active} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <span
                                  className={`text-sm font-bold leading-snug ${
                                    active ? 'text-[var(--brand-deep)]' : 'text-[var(--ink-primary)]'
                                  }`}
                                >
                                  {opt.headline}
                                </span>
                                <span
                                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all ${
                                    active
                                      ? 'pop-in border-[var(--brand)] bg-[var(--brand)] text-white'
                                      : 'border-[var(--border-strong)] bg-[var(--bg-card)]'
                                  }`}
                                >
                                  {active && <Check className="h-3 w-3" aria-hidden="true" />}
                                </span>
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                                {opt.subline}
                              </p>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {stepIndex === 1 && (
                  <div className="space-y-4">
                    <div className="space-y-2.5">
                      {GUEST_OCCUPANCY_OPTIONS.map((opt) => {
                        const active = activeGuestProfile === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSelectDraftGuestProfile(opt.id)}
                            className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                              active
                                ? 'border-[var(--brand)] bg-[var(--brand-soft)]/55 ring-2 ring-[var(--brand-soft)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--brand-border)] hover:bg-[var(--bg-canvas)]'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                                  active
                                    ? 'bg-[var(--brand)] text-white'
                                    : 'bg-[var(--bg-subtle)] text-[var(--brand)]'
                                }`}
                              >
                                <Users className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <div>
                                <div className="text-sm font-bold text-[var(--ink-primary)]">
                                  {opt.label}
                                </div>
                                <div className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                                  {opt.description}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                active
                                  ? 'pop-in border-[var(--brand)] bg-[var(--brand)] text-white'
                                  : 'border-[var(--border-strong)] bg-[var(--bg-card)]'
                              }`}
                            >
                              {active && <Check className="h-3 w-3" aria-hidden="true" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {activeGuestProfile !== 'couple_2' && (
                      <div className="pop-in space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                        <span className="block text-[11px] font-bold text-[var(--ink-secondary)]">
                          Opsi tambahan kamar
                        </span>
                        <label className="flex items-center gap-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2.5 text-xs text-[var(--ink-primary)]">
                          <input
                            type="checkbox"
                            checked={Boolean(draftFilters.requireSingleUnit)}
                            onChange={(e) =>
                              setDraftFilters((prev) => ({
                                ...prev,
                                requireSingleUnit: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 accent-[var(--brand)]"
                          />
                          <span>Wajib 1 unit kamar besar (tidak pisah 2 kamar)</span>
                        </label>

                        {activeGuestProfile === 'family_kids' && (
                          <label className="flex items-center gap-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2.5 text-xs text-[var(--ink-primary)]">
                            <input
                              type="checkbox"
                              checked={Boolean(draftFilters.kidFriendlyOnly)}
                              onChange={(e) =>
                                setDraftFilters((prev) => ({
                                  ...prev,
                                  kidFriendlyOnly: e.target.checked,
                                }))
                              }
                              className="h-4 w-4 accent-[var(--brand)]"
                            />
                            <span>Hanya tampilkan hotel ramah anak (kolam / fasilitas keluarga)</span>
                          </label>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {stepIndex === 2 && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {activeBudgetOptions.map((opt) => {
                      const active = draftFilters.maxRateIdr === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() =>
                            setDraftFilters((prev) => ({ ...prev, maxRateIdr: opt.value }))
                          }
                          className={`flex flex-col justify-between gap-2 rounded-xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                            active
                              ? 'border-[var(--brand)] bg-[var(--brand-soft)]/55 ring-2 ring-[var(--brand-soft)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--brand-border)] hover:bg-[var(--bg-canvas)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                                active
                                  ? 'bg-[var(--brand)] text-white'
                                  : 'bg-[var(--bg-subtle)] text-[var(--brand)]'
                              }`}
                            >
                              <Wallet className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                                active
                                  ? 'pop-in border-[var(--brand)] bg-[var(--brand)] text-white'
                                  : 'border-[var(--border-strong)] bg-[var(--bg-card)]'
                              }`}
                            >
                              {active && <Check className="h-3 w-3" aria-hidden="true" />}
                            </span>
                          </div>
                          <div>
                            <div className="num-tabular text-sm font-bold text-[var(--ink-primary)]">
                              {opt.label}
                            </div>
                            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{opt.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {stepIndex === 3 && (
                  <div className="space-y-2.5">
                    {TOLL_OPTIONS.map((opt) => {
                      const active = draftFilters.tollGate === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setDraftFilters((prev) => ({ ...prev, tollGate: opt.value }))
                          }
                          className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                            active
                              ? 'border-[var(--brand)] bg-[var(--brand-soft)]/55 ring-2 ring-[var(--brand-soft)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--brand-border)] hover:bg-[var(--bg-canvas)]'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                active
                                  ? 'bg-[var(--brand)] text-white'
                                  : 'bg-[var(--bg-subtle)] text-[var(--brand)]'
                              }`}
                            >
                              <MapPin className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div>
                              <div className="text-sm font-bold text-[var(--ink-primary)]">
                                {opt.label}
                              </div>
                              <div className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                                {opt.desc}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              active
                                ? 'pop-in border-[var(--brand)] bg-[var(--brand)] text-white'
                                : 'border-[var(--border-strong)] bg-[var(--bg-card)]'
                            }`}
                          >
                            {active && <Check className="h-3 w-3" aria-hidden="true" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {stepIndex === 4 && (
                  <div className="space-y-5">
                    <div>
                      <span className="block text-xs font-bold text-[var(--ink-primary)]">
                        Kelas bintang minimal
                      </span>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        {STAR_CHOICES.map((opt) => {
                          const active = draftFilters.minStars === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                setDraftFilters((prev) => ({ ...prev, minStars: opt.value }))
                              }
                              className={`min-h-11 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                                active
                                  ? 'border-[var(--brand)] bg-[var(--brand)] text-white shadow-xs'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:border-[var(--brand-border)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--ink-primary)]">
                          Fasilitas wajib
                        </span>
                        <span className="text-[11px] font-semibold text-[var(--brand)]">
                          {draftFilters.requiredFacilities.length} dipilih
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {FACILITY_CATALOG.map((item) => {
                          const checked = draftFilters.requiredFacilities.includes(item.key);
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => toggleFacility(item.key)}
                              aria-pressed={checked}
                              className={`min-h-10 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                                checked
                                  ? 'pop-in border-[var(--brand)] bg-[var(--brand)] text-white shadow-xs'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--brand-border)] hover:text-[var(--ink-primary)]'
                              }`}
                            >
                              {checked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Live Match Preview + Navigation Footer */}
            <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-3.5 sm:px-6">
              <div
                key={`${visibleResults.length}-${topWinner?.hotel.code ?? 'none'}`}
                className="pop-in mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 py-2.5 text-xs"
              >
                {topWinner ? (
                  <>
                    <span className="flex min-w-0 items-center gap-2 text-[var(--ink-secondary)]">
                      <span className="flex h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                      <span className="truncate">
                        <strong className="num-tabular text-[var(--ink-primary)]">
                          {visibleResults.length} hotel cocok
                        </strong>{' '}
                        · Teratas:{' '}
                        <strong className="text-[var(--brand-deep)]">
                          {topWinner.hotel.name}
                        </strong>
                      </span>
                    </span>
                    <span className="num-tabular shrink-0 rounded-md bg-[var(--brand-soft)] px-2 py-0.5 font-bold text-[var(--brand-ink)]">
                      {winnerMatchPct}% Cocok
                    </span>
                  </>
                ) : (
                  <span className="flex items-center gap-2 font-semibold text-[var(--cost)]">
                    <span className="flex h-2 w-2 shrink-0 rounded-full bg-[var(--cost)]" />
                    0 hotel cocok — coba longgarkan filter atau ubah batas harga
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {stepIndex === 0 ? (
                  <button
                    type="button"
                    onClick={onDismissToPage}
                    className="min-h-11 rounded-lg px-3.5 py-2 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  >
                    Lewati dulu
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => goToStep(stepIndex - 1)}
                    className="min-h-11 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Kembali
                  </button>
                )}

                {stepIndex < TOTAL_WIZARD_STEPS - 1 ? (
                  <button
                    type="button"
                    onClick={() => goToStep(stepIndex + 1)}
                    className="min-h-11 inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--brand-hover)]"
                  >
                    Lanjut
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRevealResults}
                    className="min-h-11 inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--brand-hover)]"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Temukan Hotelku
                  </button>
                )}
              </div>
            </footer>
          </>
        ) : (
          <>
            {/* Consumer-First Recommendation Result Reveal */}
            <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-card)] px-5 py-4 sm:px-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand)]">
                    <RuteInapMark className="h-4 w-4" />
                    Rekomendasi Terbaik Untukmu
                  </span>
                  <h2
                    id="onboarding-modal-title"
                    className="mt-1 text-xl font-bold leading-snug text-[var(--ink-primary)] sm:text-2xl"
                  >
                    {topWinner
                      ? topWinner.hotel.name
                      : 'Belum ada hotel yang pas dengan semua filter'}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    {activePresetMeta.name} · {activeGuestMeta.shortLabel} · {selectedBudgetLabel}{' '}
                    · {selectedTollLabel}
                  </p>
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={() => {
                    applyDraftNow();
                    onDismissToPage();
                  }}
                  aria-label="Tutup hasil rekomendasi"
                  className="min-h-10 min-w-10 inline-flex shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </header>

            <div className="editorial-scroll flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              {topWinner && winnerDossier ? (
                <div className="space-y-4">
                  {/* #1 Hero Match Card */}
                  <div className="card-enter overflow-hidden rounded-2xl border border-[var(--brand-border)] bg-[var(--bg-card)] shadow-[var(--shadow-card-hover)]">
                    {winnerVisual && (
                      <div className="relative aspect-[16/8] w-full overflow-hidden bg-[var(--bg-subtle)]">
                        <img
                          src={winnerVisual.src}
                          alt={winnerVisual.alt}
                          className="h-full w-full object-cover object-center"
                        />
                        <div className="absolute left-3 top-3 flex items-center gap-1.5">
                          <span className="rounded-md bg-[var(--brand)] px-2.5 py-1 text-xs font-bold text-white shadow-xs">
                            #1 Pilihan Teratas
                          </span>
                          <span className="num-tabular rounded-md bg-white/95 px-2.5 py-1 text-xs font-bold text-[var(--brand-deep)] shadow-xs">
                            {winnerMatchPct}% Cocok
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--warm-bg)] px-2 py-0.5 font-semibold text-[var(--warm-ink)]">
                              <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                              Bintang {topWinner.hotel.starClass} ·{' '}
                              {topWinner.hotel.reviewRating.toFixed(1).replace('.', ',')}/5
                            </span>
                            <span className="inline-flex items-center gap-1 text-[var(--ink-secondary)]">
                              <MapPin className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                              {topWinner.hotel.area}
                            </span>
                          </div>
                          <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
                            <Navigation className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
                            {topWinner.hotel.tollDistanceKm.toFixed(1).replace('.', ',')} km (±
                            {estimateDriveMinutes(topWinner.hotel.tollDistanceKm)} mnt) dari{' '}
                            <strong>{topWinner.hotel.nearestTollGate}</strong>
                          </p>
                        </div>

                        <div className="num-tabular sm:text-right">
                          <div className="text-lg font-extrabold text-[var(--ink-primary)]">
                            {formatRupiah(topWinner.hotel.roomRateIdr)}
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)]">per malam</div>
                        </div>
                      </div>

                      {winnerReasons.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {winnerReasons.map((reason) => (
                            <span
                              key={reason}
                              className="rounded-md bg-[var(--brand-soft)]/70 px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-deep)]"
                            >
                              {reason}
                            </span>
                          ))}
                        </div>
                      )}

                      {topWinner.roomOption && topWinner.roomOption.profile !== 'couple_2' && (
                        <p className="mt-3 rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
                          Rekomendasi kamar:{' '}
                          <strong className="text-[var(--ink-primary)]">
                            {topWinner.roomOption.roomTypeName}
                          </strong>{' '}
                          ({topWinner.roomOption.unitsRequired === 1 ? '1 unit' : '2 kamar'}) —{' '}
                          {topWinner.roomOption.kidPolicyNote}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Clickable Runner-ups */}
                  {runnerUps.length > 0 && (
                    <div>
                      <p className="mb-2 text-xs font-bold text-[var(--ink-primary)]">
                        Alternatif lain yang layak dilirik
                      </p>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {runnerUps.map((alt) => {
                          const altVis = getHotelVisualProfile(alt.hotel);
                          const altPct = computeMatchPercent(alt, allGlobalResults);
                          return (
                            <button
                              key={alt.hotel.code}
                              type="button"
                              onClick={() => {
                                applyDraftNow();
                                onCompleteAndOpenDetail(alt.hotel.code);
                              }}
                              className="group flex items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-2.5 text-left transition-all hover:-translate-y-0.5 hover:border-[var(--brand-border)] hover:shadow-[var(--shadow-card-hover)]"
                            >
                              <img
                                src={altVis.src}
                                alt={altVis.alt}
                                className="h-16 w-20 shrink-0 rounded-lg object-cover"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 text-[10.5px] font-bold">
                                  <span className="text-[var(--ink-muted)]">#{alt.rank}</span>
                                  <span className="num-tabular text-[var(--brand)]">
                                    {altPct}% Cocok
                                  </span>
                                </div>
                                <div className="truncate text-xs font-bold text-[var(--ink-primary)] group-hover:text-[var(--brand)]">
                                  {alt.hotel.name}
                                </div>
                                <div className="num-tabular mt-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                                  {formatRupiah(alt.hotel.roomRateIdr)}/malam
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Collapsible Technical MOORA Proof */}
                  <section className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                    <button
                      type="button"
                      onClick={() => setShowTechDetail((v) => !v)}
                      aria-expanded={showTechDetail}
                      className="min-h-11 flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <BarChart3 className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
                        Mengapa {topWinner.hotel.name} menang? (Rincian MOORA)
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-200 ${
                          showTechDetail ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    <div className="accordion-content" data-open={showTechDetail}>
                      <div className="accordion-inner">
                        <div className="space-y-2 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 text-xs text-[var(--ink-secondary)]">
                          <div className="num-tabular flex items-center justify-between">
                            <span>Nilai akhir Y<sub>i</sub></span>
                            <strong className="text-[var(--brand)]">
                              {topWinner.yi > 0 ? '+' : ''}
                              {formatDecimal4(topWinner.yi)}
                            </strong>
                          </div>
                          <div className="num-tabular flex items-center justify-between">
                            <span>Benefit (+) / Cost (−)</span>
                            <strong>
                              <span className="text-[var(--brand)]">
                                +{formatDecimal4(topWinner.benefitSum)}
                              </span>
                              {' / '}
                              <span className="text-[var(--cost)]">
                                -{formatDecimal4(topWinner.costSum)}
                              </span>
                            </strong>
                          </div>
                          <p className="pt-1 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                            Kontribusi tertinggi dari {winnerDossier.strongestBenefit.code}{' '}
                            {winnerDossier.strongestBenefit.label} (+
                            {formatDecimal4(winnerDossier.strongestBenefit.weightedV)}). Indeks
                            fasilitas: {topWinner.facilityIndex}/100.
                          </p>
                        </div>
                      </div>
                    </div>
                  </section>
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--cost-border)] bg-[var(--cost-soft)] p-5 text-sm">
                  <p className="font-bold text-[var(--cost)]">
                    Belum ada hotel di periode {selectedPeriodKey} yang cocok
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Coba ubah salah satu jawaban atau longgarkan filter otomatis agar rekomendasi
                    tetap memakai prioritas <strong>{activePresetMeta.name}</strong>.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onModeChange('wizard')}
                      className="min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-2 text-xs font-bold text-[var(--ink-primary)]"
                    >
                      Ubah Jawaban
                    </button>
                    <button
                      type="button"
                      onClick={handleRelaxFilters}
                      className="min-h-10 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--brand-hover)]"
                    >
                      Longgarkan Filter Otomatis
                    </button>
                  </div>
                </div>
              )}
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-3.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onModeChange('wizard')}
                  className="min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                >
                  Ubah Jawaban
                </button>
                <button
                  type="button"
                  onClick={() => {
                    applyDraftNow();
                    onCompleteAndStartTour();
                  }}
                  className="min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  <Compass className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
                  Panduan Web
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    applyDraftNow();
                    onDismissToPage();
                  }}
                  className="min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                >
                  Lihat Semua
                </button>
                {topWinner && (
                  <button
                    type="button"
                    onClick={() => {
                      applyDraftNow();
                      onCompleteAndOpenDetail(topWinner.hotel.code);
                    }}
                    className="min-h-10 inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--brand-hover)]"
                  >
                    Lihat Detail &amp; Rute
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </footer>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
