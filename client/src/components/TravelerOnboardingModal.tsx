import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Compass,
  Filter,
  MapPin,
  SlidersHorizontal,
  Sparkles,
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
import { getHotelVisualProfile } from '../lib/hotelVisuals.ts';
import { PresetVignette } from './PresetVignette.tsx';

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
    code: 'Langkah 1 dari 5',
    title: 'Tujuan Menginap di Karawang',
    question: 'Halo! Keperluan menginap Anda di Karawang kali ini untuk apa?',
    helper:
      'Jawaban Anda otomatis mengatur proporsi bobot kriteria C1 sampai C5 pada perhitungan MOORA.',
  },
  {
    code: 'Langkah 2 dari 5',
    title: 'Kapasitas Tamu & Tipe Kamar',
    question: 'Siapa saja yang menginap dan kebutuhan kamarnya bagaimana?',
    helper:
      'Untuk keluarga membawa anak kecil atau rombongan 4 orang, tarif C1 otomatis memakai harga kamar keluarga, residence, atau 2 kamar standar.',
  },
  {
    code: 'Langkah 3 dari 5',
    title: 'Batas Anggaran per Malam',
    question: 'Berapa kisaran anggaran menginap per malam yang Anda siapkan?',
    helper:
      'Hotel dengan tarif melebihi batas anggaran akan disaring agar rekomendasi tetap sesuai rencana biaya Anda.',
  },
  {
    code: 'Langkah 4 dari 5',
    title: 'Akses Gerbang Tol Terdekat',
    question: 'Apakah Anda mengincar akses dari gerbang tol tertentu?',
    helper:
      'Karawang dilayani dua gerbang tol utama pada koridor Tol Jakarta-Cikampek (KM 47 dan KM 54).',
  },
  {
    code: 'Langkah 5 dari 5',
    title: 'Kelas Bintang & Fasilitas Wajib',
    question: 'Ada kelas bintang minimal atau fasilitas wajib yang Anda butuhkan?',
    helper:
      'Bagian ini bersifat opsional. Anda boleh langsung memproses hasil rekomendasi tanpa memilih fasilitas.',
  },
] as const;

const PURPOSE_OPTIONS: readonly {
  presetId: string;
  headline: string;
  subline: string;
}[] = [
  {
    presetId: 'bisnis-akses-tol',
    headline: 'Perjalanan Bisnis / Kawasan Industri',
    subline: 'Prioritaskan akses cepat ke Gerbang Tol (35%) dan ruang rapat/Wi-Fi (25%).',
  },
  {
    presetId: 'hemat-biaya',
    headline: 'Cari Tarif Hemat & Efisien',
    subline: 'Utamakan tarif kamar terjangkau (45%) dengan akses tol tetap efisien (20%).',
  },
  {
    presetId: 'kenyamanan-fasilitas',
    headline: 'Keluarga / Staycation Nyaman',
    subline: 'Fokus kelengkapan fasilitas (35%), ulasan tamu (25%), dan kelas bintang (20%).',
  },
  {
    presetId: 'standar-aktif',
    headline: 'Masih Melihat-lihat (Standar Seimbang)',
    subline: 'Gunakan komposisi bobot standar sistem (25% / 20% / 15% / 25% / 15%).',
  },
];

const BUDGET_OPTIONS_STANDARD: readonly {
  value: number | null;
  label: string;
  desc: string;
}[] = [
  {
    value: 500_000,
    label: 'Maksimal Rp 500.000 / malam',
    desc: 'Fokus pilihan hotel ekonomis dan bisnis ringkas.',
  },
  {
    value: 700_000,
    label: 'Maksimal Rp 700.000 / malam',
    desc: 'Menjangkau hotel menengah dan bintang 4 di koridor interchange.',
  },
  {
    value: 900_000,
    label: 'Maksimal Rp 900.000 / malam',
    desc: 'Mencakup hampir semua hotel bisnis dan keluarga populer.',
  },
  {
    value: null,
    label: 'Bebas (Semua Tarif)',
    desc: 'Tampilkan seluruh hotel tanpa pembatasan harga maksimum.',
  },
];

const BUDGET_OPTIONS_MULTI: readonly {
  value: number | null;
  label: string;
  desc: string;
}[] = [
  {
    value: 850_000,
    label: 'Maksimal Rp 850.000 / malam',
    desc: 'Cocok untuk Family Suite ekonomis, Apartment Suite, atau kamar kebijakan anak.',
  },
  {
    value: 1_250_000,
    label: 'Maksimal Rp 1.250.000 / malam',
    desc: 'Menjangkau Suite bintang 4, Extra Bed, atau opsi 2 kamar hotel bisnis.',
  },
  {
    value: 1_800_000,
    label: 'Maksimal Rp 1.800.000 / malam',
    desc: 'Mencakup 2-Bedroom Residence dan kamar connecting bintang 4.',
  },
  {
    value: null,
    label: 'Bebas (Semua Tarif)',
    desc: 'Tampilkan seluruh opsi termasuk paket keluarga premium.',
  },
];

const TOLL_OPTIONS: readonly {
  value: TollGateName | 'ALL';
  label: string;
  desc: string;
}[] = [
  {
    value: 'ALL',
    label: 'Semua Gerbang Tol (Bebas)',
    desc: 'Bandingkan seluruh hotel baik dari arah Karawang Barat maupun Timur.',
  },
  {
    value: 'GT Karawang Barat',
    label: 'GT Karawang Barat (KM 47)',
    desc: 'Cocok untuk akses ke KIIC, Galuh Mas, Grand Taruma, dan Telukjambe.',
  },
  {
    value: 'GT Karawang Timur',
    label: 'GT Karawang Timur (KM 54)',
    desc: 'Cocok untuk akses menuju Kawasan Industri Suryacipta dan sisi timur.',
  },
];

const STAR_CHOICES: readonly { value: number; label: string }[] = [
  { value: 0, label: 'Semua Bintang' },
  { value: 3, label: 'Min. Bintang 3' },
  { value: 4, label: 'Min. Bintang 4' },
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
  const onDismissRef = useRef(onDismissToPage);
  onDismissRef.current = onDismissToPage;

  const isOpen = mode !== 'closed';
  const prevOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      setStepIndex(0);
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
  const topWinner = visibleResults[0] ?? null;
  const runnerUp = visibleResults[1] ?? null;
  const thirdPlace = visibleResults[2] ?? null;
  const winnerDossier = topWinner ? buildHotelDossier(topWinner) : null;
  const winnerVisual = topWinner ? getHotelVisualProfile(topWinner.hotel) : null;

  const activeGuestProfile: GuestOccupancyProfile = draftFilters.guestProfile ?? 'couple_2';
  const activeGuestMeta =
    GUEST_OCCUPANCY_OPTIONS.find((o) => o.id === activeGuestProfile) ??
    GUEST_OCCUPANCY_OPTIONS[0]!;
  const activeBudgetOptions =
    activeGuestProfile === 'couple_2' ? BUDGET_OPTIONS_STANDARD : BUDGET_OPTIONS_MULTI;

  const selectedBudgetLabel =
    draftFilters.maxRateIdr === null
      ? 'Semua tarif'
      : `Maks. ${formatRupiah(draftFilters.maxRateIdr)}`;
  const selectedTollLabel =
    draftFilters.tollGate === 'ALL' ? 'Semua gerbang tol' : draftFilters.tollGate;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#F8F4EC]/55 p-0 backdrop-blur-md sm:items-center sm:p-4 lg:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onDismissToPage();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-modal-title"
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-xl border-2 border-[var(--ink-primary)] bg-[var(--surface-paper)] shadow-[0_24px_60px_rgba(31,26,22,0.16)] sm:rounded-lg"
      >
        {mode === 'wizard' ? (
          <>
            {/* Top Progress & Dismiss Header */}
            <div className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-5 py-4 sm:px-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--brand-pine)]">
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    Asisten Preferensi MOORA · {currentStep.code}
                  </span>
                  <h2
                    id="onboarding-modal-title"
                    className="mt-1 font-display text-xl font-bold leading-snug text-[var(--ink-primary)] sm:text-2xl"
                  >
                    {currentStep.question}
                  </h2>
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={onDismissToPage}
                  aria-label="Lewati dan tutup asisten"
                  className="min-h-11 min-w-11 inline-flex shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {currentStep.helper}
              </p>

              {/* Step Progress Bar */}
              <div className="mt-3.5 grid grid-cols-5 gap-1.5" aria-hidden="true">
                {Array.from({ length: TOTAL_WIZARD_STEPS }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-1.5 rounded-sm transition-colors ${
                      idx <= stepIndex
                        ? 'bg-[var(--brand-pine)]'
                        : 'bg-[var(--border-hairline)]'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Step Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 editorial-scroll sm:px-6">
              {stepIndex === 0 && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {PURPOSE_OPTIONS.map((opt) => {
                    const preset = TRAVELER_PRESETS.find((p) => p.id === opt.presetId);
                    const active = draftPresetId === opt.presetId;
                    return (
                      <button
                        key={opt.presetId}
                        type="button"
                        onClick={() => setDraftPresetId(opt.presetId)}
                        className={`min-h-11 rounded-md border p-3.5 text-left transition-colors ${
                          active
                            ? 'border-[var(--brand-pine)] bg-[var(--brand-pine)] text-[var(--surface-paper)]'
                            : 'border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] hover:border-[var(--brand-pine)] hover:bg-[var(--surface-muted)]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <PresetVignette presetId={opt.presetId} active={active} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-sm font-bold leading-snug">
                                {opt.headline}
                              </span>
                              {active && (
                                <Check
                                  className="mt-0.5 h-4 w-4 shrink-0 text-[#F7ECCF]"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <p
                              className={`mt-1 text-xs leading-relaxed ${
                                active ? 'text-[#E4F1EB]' : 'text-[var(--ink-secondary)]'
                              }`}
                            >
                              {opt.subline}
                            </p>
                            {preset && (
                              <span
                                className={`num-tabular mt-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  active
                                    ? 'bg-[#123B2B] text-[#F7ECCF]'
                                    : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'
                                }`}
                              >
                                Bobot: {preset.weights.join(' / ')}%
                              </span>
                            )}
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
                          className={`min-h-11 flex w-full items-center justify-between gap-3 rounded-md border px-4 py-3 text-left transition-colors ${
                            active
                              ? 'border-[var(--brand-pine)] bg-[var(--brand-pine)] text-[var(--surface-paper)]'
                              : 'border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] hover:border-[var(--brand-pine)] hover:bg-[var(--surface-muted)]'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <Users
                              className={`mt-0.5 h-4 w-4 shrink-0 ${
                                active ? 'text-[#F7ECCF]' : 'text-[var(--brand-pine)]'
                              }`}
                              aria-hidden="true"
                            />
                            <div>
                              <div className="text-sm font-bold">{opt.label}</div>
                              <div
                                className={`mt-0.5 text-xs ${
                                  active ? 'text-[#E4F1EB]' : 'text-[var(--ink-secondary)]'
                                }`}
                              >
                                {opt.description}
                              </div>
                            </div>
                          </div>
                          {active && (
                            <Check className="h-4 w-4 shrink-0 text-[#F7ECCF]" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {activeGuestProfile !== 'couple_2' && (
                    <div className="space-y-2 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3.5">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                        Preferensi Tambahan Kamar (Opsional)
                      </span>
                      <label className="min-h-11 flex items-center gap-2.5 rounded border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 text-xs text-[var(--ink-primary)]">
                        <input
                          type="checkbox"
                          checked={Boolean(draftFilters.requireSingleUnit)}
                          onChange={(e) =>
                            setDraftFilters((prev) => ({
                              ...prev,
                              requireSingleUnit: e.target.checked,
                            }))
                          }
                          className="h-4 w-4 accent-[var(--brand-pine)]"
                        />
                        <span>
                          Wajib 1 unit kamar besar (Family Suite / Residence / Apartemen, tidak
                          pisah 2 kamar)
                        </span>
                      </label>

                      {activeGuestProfile === 'family_kids' && (
                        <label className="min-h-11 flex items-center gap-2.5 rounded border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 text-xs text-[var(--ink-primary)]">
                          <input
                            type="checkbox"
                            checked={Boolean(draftFilters.kidFriendlyOnly)}
                            onChange={(e) =>
                              setDraftFilters((prev) => ({
                                ...prev,
                                kidFriendlyOnly: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 accent-[var(--brand-pine)]"
                          />
                          <span>
                            Hanya tampilkan hotel ramah anak (tersedia kolam renang / fasilitas
                            keluarga)
                          </span>
                        </label>
                      )}
                    </div>
                  )}
                </div>
              )}

              {stepIndex === 2 && (
                <div className="space-y-2.5">
                  {activeBudgetOptions.map((opt) => {
                    const active = draftFilters.maxRateIdr === opt.value;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() =>
                          setDraftFilters((prev) => ({ ...prev, maxRateIdr: opt.value }))
                        }
                        className={`min-h-11 flex w-full items-center justify-between gap-3 rounded-md border px-4 py-3 text-left transition-colors ${
                          active
                            ? 'border-[var(--brand-pine)] bg-[var(--brand-pine)] text-[var(--surface-paper)]'
                            : 'border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] hover:border-[var(--brand-pine)] hover:bg-[var(--surface-muted)]'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <Wallet
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              active ? 'text-[#F7ECCF]' : 'text-[var(--brand-pine)]'
                            }`}
                            aria-hidden="true"
                          />
                          <div>
                            <div className="num-tabular text-sm font-bold">{opt.label}</div>
                            <div
                              className={`mt-0.5 text-xs ${
                                active ? 'text-[#E4F1EB]' : 'text-[var(--ink-secondary)]'
                              }`}
                            >
                              {opt.desc}
                            </div>
                          </div>
                        </div>
                        {active && (
                          <Check className="h-4 w-4 shrink-0 text-[#F7ECCF]" aria-hidden="true" />
                        )}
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
                        className={`min-h-11 flex w-full items-center justify-between gap-3 rounded-md border px-4 py-3 text-left transition-colors ${
                          active
                            ? 'border-[var(--brand-pine)] bg-[var(--brand-pine)] text-[var(--surface-paper)]'
                            : 'border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] hover:border-[var(--brand-pine)] hover:bg-[var(--surface-muted)]'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <MapPin
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              active ? 'text-[#F7ECCF]' : 'text-[var(--brand-pine)]'
                            }`}
                            aria-hidden="true"
                          />
                          <div>
                            <div className="text-sm font-bold">{opt.label}</div>
                            <div
                              className={`mt-0.5 text-xs ${
                                active ? 'text-[#E4F1EB]' : 'text-[var(--ink-secondary)]'
                              }`}
                            >
                              {opt.desc}
                            </div>
                          </div>
                        </div>
                        {active && (
                          <Check className="h-4 w-4 shrink-0 text-[#F7ECCF]" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {stepIndex === 4 && (
                <div className="space-y-5">
                  <div>
                    <span className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                      Minimal Kelas Bintang
                    </span>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {STAR_CHOICES.map((opt) => {
                        const active = draftFilters.minStars === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setDraftFilters((prev) => ({ ...prev, minStars: opt.value }))
                            }
                            className={`min-h-11 rounded-md border px-3 py-2 text-xs font-bold transition-colors ${
                              active
                                ? 'border-[var(--brand-pine)] bg-[var(--brand-pine)] text-white'
                                : 'border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                      Fasilitas Wajib Tersedia ({draftFilters.requiredFacilities.length} dipilih)
                    </span>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {FACILITY_CATALOG.map((item) => {
                        const checked = draftFilters.requiredFacilities.includes(item.key);
                        return (
                          <label
                            key={item.key}
                            className={`min-h-11 flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs transition-colors ${
                              checked
                                ? 'border-[var(--brand-pine)] bg-[var(--brand-pine-soft)] font-semibold text-[var(--ink-primary)]'
                                : 'border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleFacility(item.key)}
                                className="h-4 w-4 accent-[var(--brand-pine)]"
                              />
                              <span>{item.label}</span>
                            </span>
                            <span className="num-tabular text-[11px] text-[var(--ink-muted)]">
                              +{item.points}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer with live candidate count & navigation */}
            <div className="border-t border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-5 py-3.5 sm:px-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-paper)] px-3 py-2 text-xs">
                <span className="flex items-center gap-1.5 font-medium text-[var(--ink-secondary)]">
                  <Filter className="h-3.5 w-3.5 text-[var(--brand-pine)]" aria-hidden="true" />
                  Kandidat cocok (periode <strong className="num-tabular">{selectedPeriodKey}</strong>):
                </span>
                {visibleResults.length > 0 ? (
                  <span className="num-tabular font-bold text-[var(--brand-pine)]">
                    {visibleResults.length} dari {activePeriodHotels.length} hotel aktif
                  </span>
                ) : (
                  <span className="font-bold text-[var(--cost-terracotta)]">
                    0 hotel cocok (filter terlalu ketat)
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {stepIndex === 0 ? (
                  <button
                    type="button"
                    onClick={onDismissToPage}
                    className="min-h-11 rounded-md border border-[var(--border-strong)] bg-[var(--surface-paper)] px-4 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                  >
                    Lewati Asisten
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setStepIndex((s) => Math.max(0, s - 1))}
                    className="min-h-11 inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-paper)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Kembali
                  </button>
                )}

                {stepIndex < TOTAL_WIZARD_STEPS - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStepIndex((s) => Math.min(TOTAL_WIZARD_STEPS - 1, s + 1))}
                    className="min-h-11 inline-flex items-center gap-1.5 rounded-md bg-[var(--brand-pine)] px-5 py-2 text-xs font-bold text-white hover:bg-[var(--brand-pine-hover)]"
                  >
                    Lanjut
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      applyDraftNow();
                      onModeChange('result');
                    }}
                    className="min-h-11 inline-flex items-center gap-1.5 rounded-md bg-[var(--brand-pine)] px-5 py-2 text-xs font-bold text-white hover:bg-[var(--brand-pine-hover)]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#F7ECCF]" aria-hidden="true" />
                    Lihat Hasil Rekomendasi
                  </button>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Pop-up 2: Dedicated Recommendation Result & Reason Notification */}
            <div className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-5 py-4 sm:px-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--brand-pine)]">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    Hasil Rekomendasi Sistem MOORA
                  </span>
                  <h2
                    id="onboarding-modal-title"
                    className="mt-1 font-display text-xl font-bold leading-snug text-[var(--ink-primary)] sm:text-2xl"
                  >
                    {topWinner
                      ? `Pilihan Terbaik untuk Anda: ${topWinner.hotel.name}`
                      : 'Belum Ada Hotel yang Cocok dengan Semua Filter'}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    Preferensi: <strong>{activePresetMeta.name}</strong> ·{' '}
                    <strong>{activeGuestMeta.shortLabel}</strong> · {selectedBudgetLabel} ·{' '}
                    {selectedTollLabel}
                    {draftFilters.requireSingleUnit ? ' · Wajib 1 unit' : ''}
                    {draftFilters.kidFriendlyOnly ? ' · Ramah anak' : ''}
                    {draftFilters.minStars > 0 ? ` · Min. Bintang ${draftFilters.minStars}` : ''}
                    {draftFilters.requiredFacilities.length > 0
                      ? ` · ${draftFilters.requiredFacilities.length} fasilitas wajib`
                      : ''}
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
                  className="min-h-11 min-w-11 inline-flex shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5 editorial-scroll sm:px-6">
              {topWinner && winnerDossier ? (
                <div className="space-y-4">
                  {/* Winner Feature Card */}
                  <div className="monolith-pine overflow-hidden p-4 sm:p-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-center">
                      {winnerVisual && (
                        <div className="sm:col-span-5">
                          <img
                            src={winnerVisual.src}
                            alt={winnerVisual.alt}
                            className="aspect-[16/10] w-full rounded border border-[#5E8C79] bg-[#F8F4EC] object-cover object-center"
                          />
                        </div>
                      )}
                      <div className={winnerVisual ? 'sm:col-span-7' : 'sm:col-span-12'}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded bg-[#123B2B] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#F7ECCF] border border-[#5E8C79]">
                            Peringkat #01 · {topWinner.hotel.code}
                          </span>
                          <span className="num-tabular font-display text-xl font-bold text-[#F7ECCF]">
                            Yi = {topWinner.yi > 0 ? '+' : ''}
                            {formatDecimal4(topWinner.yi)}
                          </span>
                        </div>
                        <h3 className="mt-2 font-display text-xl font-bold leading-tight text-[#FCFBF7]">
                          {topWinner.hotel.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#E4F1EB]">
                          {topWinner.hotel.area} · Bintang {topWinner.hotel.starClass}
                        </p>
                        {topWinner.roomOption && (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="rounded bg-[#123B2B] px-2 py-0.5 font-bold text-[#F7ECCF] border border-[#5E8C79]">
                              {topWinner.roomOption.unitsRequired === 1 ? '1 Unit' : '2 Kamar'}
                            </span>
                            <span className="font-semibold text-[#FCFBF7]">
                              {topWinner.roomOption.roomTypeName}
                            </span>
                          </div>
                        )}

                        <div className="num-tabular mt-3 grid grid-cols-2 gap-2 border-t border-[#5E8C79]/50 pt-3 text-xs">
                          <div>
                            <span className="block text-[10px] uppercase text-[#D1E5DC]">
                              Tarif Kamar
                            </span>
                            <strong className="text-[#FCFBF7]">
                              {formatRupiah(topWinner.hotel.roomRateIdr)}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase text-[#D1E5DC]">
                              Jarak Tol Terdekat
                            </span>
                            <strong className="text-[#FCFBF7]">
                              {topWinner.hotel.tollDistanceKm.toFixed(1).replace('.', ',')} km (±
                              {winnerDossier.route.estimatedMinutes} mnt)
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase text-[#D1E5DC]">
                              Rating / Fasilitas
                            </span>
                            <strong className="text-[#FCFBF7]">
                              {topWinner.hotel.reviewRating.toFixed(1).replace('.', ',')}/5,0 ·{' '}
                              {topWinner.facilityIndex}/100
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase text-[#D1E5DC]">
                              Benefit (+) / Cost (-)
                            </span>
                            <strong className="text-[#F7ECCF]">
                              +{formatDecimal4(topWinner.benefitSum)} / -
                              {formatDecimal4(topWinner.costSum)}
                            </strong>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Transparent MOORA Reasoning */}
                  <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-4">
                    <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
                      Alasan Sistem Merekomendasikan {topWinner.hotel.name}
                    </h3>
                    <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      <li className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand-pine)]" />
                        <span>
                          <strong className="text-[var(--ink-primary)]">
                            Skor Optimasi MOORA Tertinggi:
                          </strong>{' '}
                          Memperoleh nilai akhir{' '}
                          <strong className="num-tabular text-[var(--brand-pine)]">
                            Y<sub>i</sub> = {topWinner.yi > 0 ? '+' : ''}
                            {formatDecimal4(topWinner.yi)}
                          </strong>{' '}
                          dari selisih total manfaat{' '}
                          <span className="num-tabular">(+{formatDecimal4(topWinner.benefitSum)})</span>{' '}
                          dikurangi beban biaya dan jarak{' '}
                          <span className="num-tabular">(-{formatDecimal4(topWinner.costSum)})</span>
                          {runnerUp
                            ? `, unggul +${formatDecimal4(topWinner.yi - runnerUp.yi)} poin di atas peringkat #2 (${runnerUp.hotel.name}).`
                            : ` dari seluruh kandidat yang lolos filter Anda.`}
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand-pine)]" />
                        <span>
                          <strong className="text-[var(--ink-primary)]">
                            Keunggulan Kriteria Paling Dominan ({winnerDossier.strongestBenefit.code}{' '}
                            {winnerDossier.strongestBenefit.label}):
                          </strong>{' '}
                          Tercatat {winnerDossier.strongestBenefit.rawDisplay} (kategori{' '}
                          {winnerDossier.strongestBenefit.categoryLabel}), menyumbang kontribusi
                          terbobot terbesar sebesar{' '}
                          <span className="num-tabular font-semibold text-[var(--brand-pine)]">
                            +{formatDecimal4(winnerDossier.strongestBenefit.weightedV)}
                          </span>{' '}
                          sesuai profil <strong>{activePresetMeta.name}</strong>.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand-pine)]" />
                        <span>
                          <strong className="text-[var(--ink-primary)]">
                            Efisiensi Tarif &amp; Akses Tol:
                          </strong>{' '}
                          Tarif {formatRupiah(topWinner.hotel.roomRateIdr)} per malam dan berjarak{' '}
                          {topWinner.hotel.tollDistanceKm.toFixed(1).replace('.', ',')} km dari{' '}
                          {topWinner.hotel.nearestTollGate} (±{winnerDossier.route.estimatedMinutes}{' '}
                          menit berkendara), sehingga beban <em>Cost</em> tetap terjaga ringan.
                        </span>
                      </li>
                      {topWinner.roomOption && (
                        <li className="flex items-start gap-2">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand-pine)]" />
                          <span>
                            <strong className="text-[var(--ink-primary)]">
                              Kesesuaian Tipe Kamar &amp; Kebijakan Tamu ({activeGuestMeta.shortLabel}):
                            </strong>{' '}
                            Merekomendasikan tipe <strong>{topWinner.roomOption.roomTypeName}</strong> (
                            {topWinner.roomOption.maxCapacityLabel}). {topWinner.roomOption.kidPolicyNote}{' '}
                            <span className="text-[var(--ink-muted)]">
                              (Sumber acuan: {topWinner.roomOption.sourceLabel}).
                            </span>
                          </span>
                        </li>
                      )}
                      <li className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand-pine)]" />
                        <span>
                          <strong className="text-[var(--ink-primary)]">
                            Kenyamanan &amp; Fasilitas:
                          </strong>{' '}
                          Rating ulasan {topWinner.hotel.reviewRating.toFixed(1).replace('.', ',')}{' '}
                          / 5,0 ({winnerDossier.ratingCategory}) dengan indeks kelengkapan fasilitas{' '}
                          <span className="num-tabular font-semibold">
                            {topWinner.facilityIndex}/100
                          </span>{' '}
                          ({topWinner.hotel.facilities.length}/8 indikator tersedia).
                        </span>
                      </li>
                    </ul>
                  </div>

                  {/* Runner-ups quick strip */}
                  {(runnerUp || thirdPlace) && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)]">
                      <span className="font-semibold text-[var(--ink-primary)]">
                        Alternatif berikutnya:
                      </span>
                      {runnerUp && (
                        <span className="num-tabular rounded border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2.5 py-1">
                          #2 {runnerUp.hotel.name} (Yi {runnerUp.yi > 0 ? '+' : ''}
                          {formatDecimal4(runnerUp.yi)})
                        </span>
                      )}
                      {thirdPlace && (
                        <span className="num-tabular rounded border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2.5 py-1">
                          #3 {thirdPlace.hotel.name} (Yi {thirdPlace.yi > 0 ? '+' : ''}
                          {formatDecimal4(thirdPlace.yi)})
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-md border border-[var(--cost-terracotta-border)] bg-[var(--cost-terracotta-soft)] p-5 text-sm text-[var(--ink-primary)]">
                  <p className="font-display text-base font-bold text-[var(--cost-terracotta)]">
                    Kombinasi Filter Saat Ini Menghasilkan 0 Hotel
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Tidak ada hotel di periode {selectedPeriodKey} yang memenuhi seluruh batasan tarif,
                    gerbang tol, kelas bintang, dan fasilitas wajib secara bersamaan. Anda dapat
                    mengubah jawaban atau melonggarkan filter agar rekomendasi tetap memakai bobot{' '}
                    <strong>{activePresetMeta.name}</strong>.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onModeChange('wizard')}
                      className="min-h-11 rounded-md border border-[var(--border-strong)] bg-[var(--surface-paper)] px-4 py-2 text-xs font-bold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
                    >
                      Ubah Jawaban
                    </button>
                    <button
                      type="button"
                      onClick={handleRelaxFilters}
                      className="min-h-11 rounded-md bg-[var(--brand-pine)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--brand-pine-hover)]"
                    >
                      Longgarkan Filter Otomatis
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Result Pop-up Footer */}
            <div className="border-t border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-5 py-3.5 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onModeChange('wizard')}
                    className="min-h-11 rounded-md border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
                  >
                    Ubah Jawaban
                  </button>
                  {topWinner && (
                    <button
                      type="button"
                      onClick={() => {
                        applyDraftNow();
                        onCompleteAndOpenDetail(topWinner.hotel.code);
                      }}
                      className="min-h-11 rounded-md border border-[var(--brand-pine)] bg-[var(--brand-pine-soft)] px-3.5 py-2 text-xs font-bold text-[var(--brand-pine)] hover:bg-[#d5e9df]"
                    >
                      Lihat Detail &amp; Rute {topWinner.hotel.code}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      applyDraftNow();
                      onDismissToPage();
                    }}
                    className="min-h-11 rounded-md border border-[var(--border-strong)] bg-[var(--surface-paper)] px-4 py-2 text-xs font-bold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
                  >
                    Oke, Masuk Halaman Utama
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      applyDraftNow();
                      onCompleteAndStartTour();
                    }}
                    className="min-h-11 inline-flex items-center gap-1.5 rounded-md bg-[var(--brand-pine)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--brand-pine-hover)]"
                  >
                    <Compass className="h-3.5 w-3.5 text-[#F7ECCF]" aria-hidden="true" />
                    Oke, Mulai Panduan Web
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
