import { useEffect, useState } from "react";
import { AlertCircle, ArrowRightLeft, CalendarRange, Compass, Info, Sparkles } from "lucide-react";
import { applyWeightPctsToCriteria, formatDecimal4, formatRupiah } from "@shared/moora.ts";
import { CRITERIA_DEFINITIONS } from "@shared/rubric.ts";
import { BenefitCostButterflyChart } from "../components/BenefitCostButterflyChart.tsx";
import { DivergingYiChart } from "../components/DivergingYiChart.tsx";
import { HotelDetailModal } from "../components/HotelDetailModal.tsx";
import { HotelRankList } from "../components/HotelRankList.tsx";
import { KarawangCorridorMap } from "../components/KarawangCorridorMap.tsx";
import {
  formatSourceKindLabel,
  getSourceKindBadgeClass,
  MonthlyFluctuationPanel,
} from "../components/MonthlyFluctuationPanel.tsx";
import { PriorityControls } from "../components/PriorityControls.tsx";
import {
  TravelerOnboardingModal,
  type OnboardingModalMode,
} from "../components/TravelerOnboardingModal.tsx";
import { WebsiteGuideTour } from "../components/WebsiteGuideTour.tsx";
import { useAppState } from "../context/AppStateContext.tsx";
import { CORRIDOR_HERO_VISUAL, getHotelVisualProfile } from "../lib/hotelVisuals.ts";

const ONBOARDING_STORAGE_KEY = "spk-karawang:onboarding-seen:v1";

function readOnboardingSeen(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function markOnboardingSeen(): void {
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, "1");
  } catch {
    // Ignore storage quota or restricted mode failures
  }
}

type VisualStageTab = "both" | "map" | "chart" | "butterfly";
type DualChartMode = "yi" | "butterfly";

export function TravelerPage() {
  const {
    bootstrap,
    selectedPeriodKey,
    setSelectedPeriodKey,
    selectedPeriod,
    traveler,
    travelerEvaluation,
    setSelectedHotelCode,
    navigate,
  } = useAppState();

  const [visualTab, setVisualTab] = useState<VisualStageTab>("both");
  const [dualChartMode, setDualChartMode] = useState<DualChartMode>("yi");
  const [detailHotelCode, setDetailHotelCode] = useState<string | null>(null);
  const [onboardingMode, setOnboardingMode] = useState<OnboardingModalMode>("closed");
  const [tourOpen, setTourOpen] = useState(false);

  useEffect(() => {
    if (!bootstrap || !travelerEvaluation) return;
    if (!readOnboardingSeen()) {
      setOnboardingMode("wizard");
    }
  }, [Boolean(bootstrap), Boolean(travelerEvaluation)]);

  if (!travelerEvaluation || !bootstrap) {
    return null;
  }

  const handleDismissOnboarding = () => {
    markOnboardingSeen();
    setOnboardingMode("closed");
  };

  const handleStartTourFromOnboarding = () => {
    markOnboardingSeen();
    setOnboardingMode("closed");
    setTourOpen(true);
  };

  const handleOpenDetailFromOnboarding = (code: string) => {
    markOnboardingSeen();
    setOnboardingMode("closed");
    setSelectedHotelCode(code);
    setDetailHotelCode(code);
  };

  const activeWeightsForTrend = applyWeightPctsToCriteria(
    bootstrap.activeWeights,
    travelerEvaluation.integerPcts,
  );

  const topWinner = travelerEvaluation.visibleResults[0] ?? null;
  const winnerVisual = topWinner ? getHotelVisualProfile(topWinner.hotel) : null;
  const detailHotelItem = detailHotelCode
    ? (travelerEvaluation.visibleResults.find(
        (r) => r.hotel.code === detailHotelCode,
      ) ?? null)
    : null;

  const handleOpenDetail = (code: string) => {
    setSelectedHotelCode(code);
    setDetailHotelCode(code);
  };

  return (
    <div className="space-y-8">
      {/* Quick Onboarding & Guide Strip + Monthly Evaluation Period Selector */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-muted)]/55 px-4 py-2.5 text-xs">
          <span className="text-[var(--ink-secondary)]">
            Butuh dibantu memilih hotel atau memahami cara kerja sistem?
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTourOpen(false);
                setOnboardingMode("wizard");
              }}
              className="min-h-11 inline-flex items-center gap-1.5 rounded-md border border-[var(--brand-pine)] bg-[var(--brand-pine)] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--brand-pine-hover)]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#F7ECCF]" aria-hidden="true" />
              Asisten Pilih Hotel
            </button>
            <button
              type="button"
              onClick={() => {
                setOnboardingMode("closed");
                setTourOpen(true);
              }}
              className="min-h-11 inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3.5 py-2 text-xs font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-pine)] hover:bg-[var(--brand-pine-soft)]"
            >
              <Compass className="h-3.5 w-3.5 text-[var(--brand-pine)]" aria-hidden="true" />
              Panduan Web
            </button>
          </div>
        </div>

        {bootstrap.periods.length > 0 && (
          <section
            data-tour-id="period-strip"
            aria-label="Pemilih periode evaluasi bulanan"
            className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-paper)] px-4 py-3"
          >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-2.5">
              <CalendarRange
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-pine)]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
                    Periode Evaluasi Bulanan
                  </span>
                  {selectedPeriod && (
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-bold ${getSourceKindBadgeClass(
                        selectedPeriod.sourceKind,
                      )}`}
                    >
                      {formatSourceKindLabel(selectedPeriod.sourceKind)}
                    </span>
                  )}
                </div>
                {selectedPeriod?.notes && (
                  <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                    {selectedPeriod.notes}
                  </p>
                )}
              </div>
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Pilih bulan evaluasi"
            >
              {bootstrap.periods.map((period) => {
                const active = period.periodKey === selectedPeriodKey;
                return (
                  <button
                    key={period.periodKey}
                    type="button"
                    onClick={() => setSelectedPeriodKey(period.periodKey)}
                    className={`min-h-11 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? "border-[var(--brand-pine)] bg-[var(--brand-pine)] text-white"
                        : "border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] hover:border-[var(--brand-pine)] hover:bg-[var(--brand-pine-soft)]/50"
                    }`}
                  >
                    <span className="num-tabular font-bold">{period.periodKey}</span>
                    <span className="ml-1.5 hidden sm:inline font-normal opacity-90">
                      ({period.sourceKind === "baseline" ? "Baseline" : period.sourceKind === "simulation" ? "Simulasi" : "Observasi"})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          </section>
        )}
      </div>

      {/* Open Editorial Hero Spread paired directly with the Deep Pine #01 Podium Monolith */}
      <section className="grid grid-cols-1 gap-6 border-b border-[var(--border-hairline)] pb-7 lg:grid-cols-12 lg:items-stretch">
        <div className="flex flex-col justify-between border-t-2 border-[var(--ink-primary)] pt-4 lg:col-span-7">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--ink-secondary)]">
              Rekomendasi Multi-Kriteria · Kabupaten Karawang
            </p>
            <h1 className="hero-title mt-2 text-[var(--ink-primary)]">
              Temukan Hotel Karawang Terbaik Sesuai Prioritas Anda
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
              Evaluasi objektif berdasarkan tarif kamar, akses Gerbang Tol
              Karawang Barat &amp; Timur, rating ulasan, indeks fasilitas 100
              poin, dan kelas bintang menggunakan normalisasi vektor{" "}
              <strong>MOORA</strong>.
            </p>

            <figure className="mt-4">
              <img
                src={CORRIDOR_HERO_VISUAL.src}
                alt={CORRIDOR_HERO_VISUAL.alt}
                className="aspect-[16/5] w-full rounded border border-[var(--border-strong)] bg-[var(--surface-canvas)] object-cover object-center sm:aspect-[16/4.6]"
              />
              <figcaption className="mt-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                {CORRIDOR_HERO_VISUAL.caption}
              </figcaption>
            </figure>
          </div>

          <div className="mt-6">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
              <span>Proporsi Bobot Aktif (100%)</span>
              <span className="num-tabular normal-case tracking-normal text-[var(--ink-muted)]">
                Cost (C1–C2) vs Benefit (C3–C5)
              </span>
            </div>
            <div
              className="flex h-3.5 w-full overflow-hidden rounded-sm border border-[var(--border-strong)] bg-[var(--surface-muted)]"
              role="img"
              aria-label={`Komposisi bobot saat ini: ${CRITERIA_DEFINITIONS.map((c, i) => `${c.code} ${travelerEvaluation.integerPcts[i]}%`).join(", ")}`}
            >
              {CRITERIA_DEFINITIONS.map((crit, idx) => {
                const pct = travelerEvaluation.integerPcts[idx] ?? 0;
                if (pct <= 0) return null;
                const isCost = crit.attrType === "cost";
                const bg = isCost
                  ? idx === 0
                    ? "#8C2D14"
                    : "#B85A3F"
                  : idx === 2
                    ? "#2E6B53"
                    : idx === 3
                      ? "#184D39"
                      : "#497F69";
                return (
                  <div
                    key={crit.code}
                    style={{ width: `${pct}%`, backgroundColor: bg }}
                    title={`${crit.code} (${crit.travelerLabel}): ${pct}%`}
                    className="h-full border-r border-[var(--surface-paper)]/60 last:border-r-0"
                  />
                );
              })}
            </div>
            <div className="num-tabular mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--ink-secondary)]">
              {CRITERIA_DEFINITIONS.map((crit, idx) => (
                <span
                  key={crit.code}
                  className="inline-flex items-center gap-1"
                >
                  <strong
                    className={
                      crit.attrType === "cost"
                        ? "text-[var(--cost-terracotta)]"
                        : "text-[var(--brand-pine)]"
                    }
                  >
                    {crit.code}
                  </strong>
                  <span>
                    {crit.travelerLabel}: {travelerEvaluation.integerPcts[idx]}%
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Single Focal Point: Dark Forest Pine Winner Monolith */}
        <div
          data-tour-id="winner-monolith"
          className="monolith-pine flex flex-col justify-between p-5 sm:p-6 lg:col-span-5"
        >
          {topWinner ? (
            <>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#F7ECCF]">
                    Peringkat #01 · Pilihan Utama
                  </span>
                  <span className="num-tabular rounded bg-[#123B2B] px-2 py-0.5 text-xs font-bold text-[#E4F1EB] border border-[#5E8C79]">
                    {topWinner.hotel.code}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3">
                  <h2 className="font-display text-2xl font-bold leading-tight text-[#FCFBF7]">
                    {topWinner.hotel.name}
                  </h2>
                  <span className="num-tabular font-display text-2xl font-bold text-[#F7ECCF]">
                    {topWinner.yi > 0 ? "+" : ""}
                    {formatDecimal4(topWinner.yi)}
                  </span>
                </div>

                <p className="num-tabular mt-1.5 text-xs text-[#E4F1EB]">
                  {formatRupiah(topWinner.hotel.roomRateIdr)} / malam ·{" "}
                  {topWinner.hotel.tollDistanceKm.toFixed(1).replace(".", ",")}{" "}
                  km ({topWinner.hotel.nearestTollGate})
                </p>
                {topWinner.roomOption && topWinner.roomOption.profile !== "couple_2" && (
                  <p className="mt-1.5 inline-block rounded border border-[#5E8C79] bg-[#123B2B] px-2 py-0.5 text-[11px] font-semibold text-[#F7ECCF]">
                    {topWinner.roomOption.roomTypeName} · {topWinner.roomOption.maxCapacityLabel}
                  </p>
                )}

                {winnerVisual && (
                  <figure className="mt-3">
                    <img
                      src={winnerVisual.src}
                      alt={winnerVisual.alt}
                      className="aspect-[16/9] max-h-36 w-full rounded border border-[#5E8C79] bg-[#F8F4EC] object-cover object-center"
                    />
                    <figcaption className="mt-1 text-[11px] font-medium text-[#E4F1EB]">
                      {winnerVisual.label}
                    </figcaption>
                  </figure>
                )}

                <div className="num-tabular mt-4 grid grid-cols-3 gap-2 border-y border-[#5E8C79]/50 py-3 text-xs">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#D1E5DC]">
                      Benefit (+)
                    </div>
                    <div className="font-bold text-[#FCFBF7]">
                      +{formatDecimal4(topWinner.benefitSum)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#D1E5DC]">
                      Cost (-)
                    </div>
                    <div className="font-bold text-[#F7ECCF]">
                      -{formatDecimal4(topWinner.costSum)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#D1E5DC]">
                      Fasilitas C4
                    </div>
                    <div className="font-bold text-[#FCFBF7]">
                      {topWinner.facilityIndex}/100
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <span className="num-tabular text-xs font-medium text-[#E4F1EB]">
                  Menampilkan{" "}
                  <strong>{travelerEvaluation.filteredCount}</strong> dari{" "}
                  {travelerEvaluation.totalActiveHotels} hotel aktif
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(topWinner.hotel.code)}
                    className="min-h-11 rounded-md border border-[#5E8C79] bg-[#123B2B] px-3.5 py-2 text-xs font-bold text-[#FCFBF7] transition-colors hover:bg-[#0D2B1F]"
                  >
                    Detail &amp; Rute
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/audit")}
                    className="min-h-11 rounded-md bg-[#F7ECCF] px-3.5 py-2 text-xs font-bold text-[#1F1A16] transition-colors hover:bg-[#E8B84B]"
                  >
                    Audit Matriks Lengkap
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex h-full flex-col justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#F7ECCF]">
                  Filter Terlalu Ketat
                </span>
                <p className="mt-2 font-display text-xl font-semibold text-[#FCFBF7]">
                  0 dari {travelerEvaluation.totalActiveHotels} hotel lolos
                  filter aktif.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate("/audit")}
                className="min-h-11 self-end rounded-md bg-[#F7ECCF] px-3.5 py-2 text-xs font-bold text-[#1F1A16] hover:bg-[#E8B84B]"
              >
                Buka Audit MOORA
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:overscroll-y-contain lg:pr-1.5 editorial-scroll">
          <PriorityControls />
        </div>

        <div className="space-y-6 lg:col-span-7 xl:col-span-8">
          {travelerEvaluation.fallbackReason && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-md border border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] px-4 py-3 text-xs text-[var(--accent-amber-ink)]"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  Fallback Otomatis ke Normalisasi Global
                </p>
                <p className="mt-0.5">{travelerEvaluation.fallbackReason}</p>
              </div>
            </div>
          )}

          {travelerEvaluation.rankReversalDetected && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-md border border-[var(--cost-terracotta-border)] bg-[var(--cost-terracotta-soft)] px-4 py-3 text-xs text-[#612110]"
            >
              <ArrowRightLeft
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--cost-terracotta)]"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">
                  Terdeteksi Pembalikan Peringkat (Rank Reversal) pada Mode
                  Subset
                </p>
                <p className="mt-0.5">
                  Karena pembagi vektor dihitung ulang hanya dari{" "}
                  {travelerEvaluation.filteredCount} hotel terfilter, urutan
                  relatif berubah dibanding peringkat global:{" "}
                  {travelerEvaluation.rankReversals
                    .slice(0, 3)
                    .map(
                      (pair) =>
                        `${pair.higherInSubset} vs ${pair.lowerInSubset} (subset #${pair.subsetRanks[0]}/#${pair.subsetRanks[1]} vs global #${pair.globalRanks[0]}/#${pair.globalRanks[1]})`,
                    )
                    .join("; ")}
                  .
                </p>
              </div>
            </div>
          )}

          {travelerEvaluation.modeUsed === "subset_renormalize" &&
            !travelerEvaluation.rankReversalDetected &&
            !travelerEvaluation.fallbackReason && (
              <div className="flex items-center gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-paper)] px-4 py-2.5 text-xs text-[var(--ink-secondary)]">
                <AlertCircle
                  className="h-4 w-4 text-[var(--brand-pine)]"
                  aria-hidden="true"
                />
                <span>
                  Mode hitung ulang subset aktif pada{" "}
                  {travelerEvaluation.filteredCount} hotel terfilter; urutan
                  relatif konsisten dengan peringkat global.
                </span>
              </div>
            )}

          {/* Above-the-Fold Visual Atlas & Chart Stage */}
          {travelerEvaluation.visibleResults.length > 0 && (
            <div data-tour-id="visual-stage" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink-primary)] pb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
                  Visualisasi Spasial &amp; Skor Optimasi
                </span>
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label="Pilih tampilan visual"
                >
                  {(
                    [
                      { key: "both", label: "Peta + Grafik" },
                      { key: "map", label: "Peta Koridor Tol" },
                      { key: "chart", label: "Grafik Skor Yi" },
                      { key: "butterfly", label: "Benefit vs Cost" },
                    ] as const
                  ).map((opt) => {
                    const active = visualTab === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setVisualTab(opt.key)}
                        className={`min-h-11 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--surface-paper)]"
                            : "border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                className={
                  visualTab === "both"
                    ? "grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start"
                    : "space-y-4"
                }
              >
                {(visualTab === "map" || visualTab === "both") && (
                  <KarawangCorridorMap
                    results={travelerEvaluation.visibleResults}
                    selectedCode={traveler.selectedHotelCode}
                    onSelectHotel={(code) => setSelectedHotelCode(code)}
                    onOpenDetail={handleOpenDetail}
                    compact={visualTab === "both"}
                  />
                )}

                {visualTab === "both" && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-paper)] px-3 py-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                        Mode Grafik:
                      </span>
                      <div className="flex items-center gap-1.5" role="group" aria-label="Pilih grafik pendamping peta">
                        <button
                          type="button"
                          onClick={() => setDualChartMode("yi")}
                          className={`min-h-9 rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                            dualChartMode === "yi"
                              ? "bg-[var(--brand-pine)] text-white"
                              : "bg-[var(--surface-canvas)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                          }`}
                        >
                          Skor Akhir Y<sub>i</sub>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDualChartMode("butterfly")}
                          className={`min-h-9 rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                            dualChartMode === "butterfly"
                              ? "bg-[var(--brand-pine)] text-white"
                              : "bg-[var(--surface-canvas)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                          }`}
                        >
                          Benefit vs Cost
                        </button>
                      </div>
                    </div>

                    {dualChartMode === "yi" ? (
                      <DivergingYiChart
                        results={travelerEvaluation.visibleResults}
                        selectedCode={traveler.selectedHotelCode}
                        onSelectHotel={(code) => setSelectedHotelCode(code)}
                        title="Perbandingan Visual Skor MOORA (Yi)"
                        compact
                      />
                    ) : (
                      <BenefitCostButterflyChart
                        results={travelerEvaluation.visibleResults}
                        selectedCode={traveler.selectedHotelCode}
                        onSelectHotel={(code) => setSelectedHotelCode(code)}
                        title="Komposisi Benefit (+) vs Cost (-)"
                        compact
                      />
                    )}
                  </div>
                )}

                {visualTab === "chart" && (
                  <DivergingYiChart
                    results={travelerEvaluation.visibleResults}
                    selectedCode={traveler.selectedHotelCode}
                    onSelectHotel={(code) => setSelectedHotelCode(code)}
                    title="Perbandingan Visual Skor MOORA (Yi)"
                  />
                )}

                {visualTab === "butterfly" && (
                  <BenefitCostButterflyChart
                    results={travelerEvaluation.visibleResults}
                    selectedCode={traveler.selectedHotelCode}
                    onSelectHotel={(code) => setSelectedHotelCode(code)}
                    title="Grafik Perbandingan Benefit (+) vs Cost (-) MOORA"
                  />
                )}
              </div>
            </div>
          )}

          <div data-tour-id="rank-and-fluctuation" className="space-y-6">
            <HotelRankList
              results={travelerEvaluation.visibleResults}
              selectedCode={traveler.selectedHotelCode}
              onSelectHotel={(code) => setSelectedHotelCode(code)}
              onOpenDetail={handleOpenDetail}
            />

            <MonthlyFluctuationPanel
              baseHotels={bootstrap.hotels}
              periods={bootstrap.periods}
              weights={activeWeightsForTrend}
              selectedPeriodKey={selectedPeriodKey}
              onSelectPeriod={(key) => setSelectedPeriodKey(key)}
              selectedHotelCode={traveler.selectedHotelCode}
              onSelectHotel={(code) => setSelectedHotelCode(code)}
            />
          </div>
        </div>
      </div>

      <HotelDetailModal
        item={detailHotelItem}
        allVisibleResults={travelerEvaluation.visibleResults}
        onClose={() => setDetailHotelCode(null)}
        onSelectHotelCode={(code) => handleOpenDetail(code)}
        onOpenAudit={() => navigate("/audit")}
      />

      <TravelerOnboardingModal
        mode={onboardingMode}
        onModeChange={setOnboardingMode}
        onCompleteAndStartTour={handleStartTourFromOnboarding}
        onCompleteAndOpenDetail={handleOpenDetailFromOnboarding}
        onDismissToPage={handleDismissOnboarding}
      />

      <WebsiteGuideTour open={tourOpen} onClose={() => setTourOpen(false)} />
    </div>
  );
}
