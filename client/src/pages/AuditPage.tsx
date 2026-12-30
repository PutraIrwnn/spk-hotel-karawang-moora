import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRightLeft,
  BarChart3,
  CalendarRange,
  ChevronDown,
  Download,
  Printer,
  Table2,
} from 'lucide-react';
import {
  applyWeightPctsToCriteria,
  computeMoora,
  formatDecimal4,
  formatRupiah,
  resolveHotelsForPeriod,
} from '@shared/moora.ts';
import {
  CONVERSION_RUBRIC,
  CRITERIA_DEFINITIONS,
  FACILITY_CATALOG,
} from '@shared/rubric.ts';
import type { AuditSource, HotelRecord } from '@shared/types.ts';
import { BenefitCostButterflyChart } from '../components/BenefitCostButterflyChart.tsx';
import { DivergingYiChart } from '../components/DivergingYiChart.tsx';
import { MonthlyFluctuationPanel } from '../components/MonthlyFluctuationPanel.tsx';
import { useAppState } from '../context/AppStateContext.tsx';
import { buildCsvExportUrl } from '../lib/api.ts';

type CsvSectionOption =
  | 'all'
  | 'ranking'
  | 'matrix_x'
  | 'matrix_norm'
  | 'matrix_weighted';

type AuditTab = 'summary' | 'matrices' | 'trends' | 'export';

function formatRawCriterionValue(
  hotel: HotelRecord,
  facilityIdx: number,
  colIndex: number,
): string {
  switch (colIndex) {
    case 0:
      return formatRupiah(hotel.roomRateIdr);
    case 1:
      return `${hotel.tollDistanceKm.toFixed(1).replace('.', ',')} km`;
    case 2:
      return `${hotel.reviewRating.toFixed(1).replace('.', ',')} / 5,0`;
    case 3:
      return `Indeks ${facilityIdx}/100`;
    case 4:
    default:
      return `Bintang ${hotel.starClass}`;
  }
}

function readInitialAuditSource(): AuditSource {
  if (typeof window === 'undefined') return 'active';
  const raw = new URLSearchParams(window.location.search).get('source');
  if (raw === 'baseline' || raw === 'custom' || raw === 'active') return raw;
  return 'active';
}

function readInitialAuditTab(): AuditTab {
  if (typeof window === 'undefined') return 'summary';
  const raw = new URLSearchParams(window.location.search).get('tab');
  if (raw === 'matrices' || raw === 'trends' || raw === 'export') return raw;
  return 'summary';
}

export function AuditPage() {
  const {
    bootstrap,
    traveler,
    travelerEvaluation,
    selectedPeriodKey,
    setSelectedPeriodKey,
    selectedPeriod,
    setPriorityAt,
    setRequestedMode,
    setSelectedHotelCode,
    navigate,
  } = useAppState();

  const [source, setSource] = useState<AuditSource>(readInitialAuditSource);
  const [activeTab, setActiveTab] = useState<AuditTab>(readInitialAuditTab);
  const [delimiter, setDelimiter] = useState<'comma' | 'semicolon'>('comma');
  const [csvSection, setCsvSection] = useState<CsvSectionOption>('all');
  const [showMethodology, setShowMethodology] = useState(false);
  const [showRubric, setShowRubric] = useState(false);

  const customPcts = travelerEvaluation?.integerPcts ?? [25, 20, 15, 25, 15];
  const customWeightsParam = customPcts.join(',');

  const auditWeights = useMemo(() => {
    if (!bootstrap) return [];
    if (source === 'baseline') return bootstrap.paperDefaultWeights;
    if (source === 'custom') {
      return applyWeightPctsToCriteria(bootstrap.activeWeights, customPcts);
    }
    return bootstrap.activeWeights;
  }, [bootstrap, source, customPcts]);

  const auditData = useMemo(() => {
    if (!bootstrap) return null;

    if (source === 'baseline') {
      return computeMoora(
        bootstrap.paperBaselineHotels,
        bootstrap.paperDefaultWeights,
      );
    }

    const periodHotels = resolveHotelsForPeriod(
      bootstrap.hotels,
      selectedPeriod,
    );

    if (source === 'custom') {
      const customCriteria = applyWeightPctsToCriteria(
        bootstrap.activeWeights,
        customPcts,
      );
      return computeMoora(periodHotels, customCriteria);
    }

    return computeMoora(periodHotels, bootstrap.activeWeights);
  }, [bootstrap, selectedPeriod, source, customPcts]);

  if (!bootstrap || !auditData) {
    return null;
  }

  const byCodeResults = [...auditData.results].sort((a, b) =>
    a.hotel.code.localeCompare(b.hotel.code, 'en', { numeric: true }),
  );

  const csvUrl = buildCsvExportUrl({
    delimiter,
    section: csvSection,
    source,
    weightsParam: source === 'custom' ? customWeightsParam : undefined,
    periodKey: source !== 'baseline' ? selectedPeriodKey : undefined,
  });

  const periodSuffix =
    source !== 'baseline' && selectedPeriod
      ? ` · Periode ${selectedPeriod.label}`
      : '';

  const sourceTitle =
    source === 'baseline'
      ? 'Baseline Artikel (A1–A10 · 25/20/15/25/15%)'
      : source === 'custom'
        ? `Simulasi Bobot (${customPcts.join(' / ')}%)${periodSuffix}`
        : `Data & Bobot Aktif (${auditData.criteria.map((c) => c.weightPct).join(' / ')}%)${periodSuffix}`;

  const tabs: readonly { key: AuditTab; label: string; icon: typeof BarChart3 }[] = [
    { key: 'summary', label: 'Ringkasan & Grafik', icon: BarChart3 },
    { key: 'matrices', label: 'Matriks X, R, V', icon: Table2 },
    { key: 'trends', label: 'Fluktuasi Bulanan', icon: CalendarRange },
    { key: 'export', label: 'Ekspor & Cetak', icon: Download },
  ];

  const showSummary = activeTab === 'summary';
  const showMatrices = activeTab === 'matrices';
  const showTrends = activeTab === 'trends';
  const showExport = activeTab === 'export';

  return (
    <div className="space-y-6">
      {/* Print-Only Header */}
      <div className="print-only border-b-2 border-slate-900 pb-3 mb-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Laporan Audit Metode MOORA: SPK Hotel Kabupaten Karawang
            </h1>
            <p className="mt-0.5 text-xs text-slate-700">
              Sumber Data: {sourceTitle} · Jumlah Alternatif:{' '}
              {auditData.results.length} Hotel
            </p>
          </div>
          <div className="num-tabular text-right text-xs text-slate-600">
            <div>Dicetak: {new Date().toLocaleDateString('id-ID')}</div>
            {bootstrap.latestRevision && (
              <div>Rev #{bootstrap.latestRevision.revId}</div>
            )}
          </div>
        </div>
      </div>

      {/* Page Header & Source Controls */}
      <section className="no-print rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] hover:text-[var(--brand-hover)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Kembali ke Cari Hotel
            </button>
            <h1 className="hero-title text-[var(--ink-primary)]">
              Analisis &amp; Audit Metode MOORA
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--ink-secondary)]">
              Inspeksi lengkap perhitungan normalisasi vektor, matriks X, R, V, pembobotan Cost/Benefit, tren bulanan, serta ekspor laporan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={csvUrl}
              download
              className="min-h-10 inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Unduh CSV
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Cetak A4
            </button>
          </div>
        </div>

        {/* Source + Period Bar */}
        <div className="mt-5 flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-[var(--ink-muted)]">
              Sumber:
            </span>
            {(
              [
                { key: 'active', label: 'Data Aktif' },
                { key: 'baseline', label: 'Baseline Artikel (A1–A10)' },
                { key: 'custom', label: `Simulasi Bobot (${customPcts.join('/')})` },
              ] as const
            ).map((opt) => {
              const active = source === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSource(opt.key)}
                  className={`min-h-9 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[var(--brand)] bg-[var(--brand)] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {bootstrap.periods.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-[var(--ink-muted)]">
                Periode:
              </span>
              {bootstrap.periods.map((period) => {
                const active =
                  source === 'baseline'
                    ? period.periodKey === bootstrap.defaultPeriodKey
                    : period.periodKey === selectedPeriodKey;
                return (
                  <button
                    key={period.periodKey}
                    type="button"
                    disabled={source === 'baseline'}
                    onClick={() => setSelectedPeriodKey(period.periodKey)}
                    className={`num-tabular min-h-9 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      active
                        ? 'border-[var(--brand-border)] bg-[var(--brand-soft)] text-[var(--brand-ink)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {period.periodKey}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Step Tabs */}
        <div
          role="tablist"
          aria-label="Bagian analisis MOORA"
          className="mt-4 flex flex-wrap gap-1 border-t border-[var(--bg-subtle)] pt-3"
        >
          {tabs.map((t) => {
            const active = activeTab === t.key;
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.key)}
                className={`min-h-10 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? 'bg-[var(--brand-soft)] text-[var(--brand-ink)]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Weight & Divisor Strip (always visible on Summary & Matrices & Print) */}
      <section
        className={`${showSummary || showMatrices ? 'block' : 'hidden print-show'} hero-ocean-panel print-avoid-break p-5`}
      >
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white sm:text-base">
            Bobot &amp; Pembagi Vektor Normalisasi ({sourceTitle})
          </h2>
          <span className="text-[11px] text-sky-100">{auditData.precisionNote}</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {auditData.criteria.map((c, idx) => {
            const isCost = c.attrType === 'cost';
            return (
              <div
                key={c.code}
                className="rounded-lg border border-sky-400/30 bg-[#075985]/70 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-sky-100">{c.code}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                      isCost
                        ? 'bg-[#FFE4E6] text-[#9F1239]'
                        : 'bg-[#E0F2FE] text-[#075985]'
                    }`}
                  >
                    {c.attrType}
                  </span>
                </div>
                <div className="mt-1 line-clamp-1 text-[11px] text-sky-50/90">
                  {c.name}
                </div>
                <div className="num-tabular mt-1.5 flex items-baseline justify-between gap-2 border-t border-sky-300/25 pt-1.5">
                  <span className="text-lg font-bold text-white">
                    {c.weightPct}%
                  </span>
                  <span
                    className="text-[11px] text-sky-100"
                    title="Pembagi vektor akar kuadrat"
                  >
                    &radic;&Sigma;: {formatDecimal4(auditData.divisors[idx] ?? 0)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* TAB 1: Ringkasan & Grafik */}
      <div className={`${showSummary ? 'block' : 'hidden'} no-print space-y-6`}>
        {source === 'custom' && (
          <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
            <h3 className="text-sm font-bold text-[var(--ink-primary)]">
              Simulasi Bobot Cepat (C1–C5)
            </h3>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              Geser slider untuk menguji perubahan peringkat secara langsung. Total otomatis dinormalisasi ke 100%.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {CRITERIA_DEFINITIONS.map((crit, idx) => {
                const sliderIdx = idx as 0 | 1 | 2 | 3 | 4;
                return (
                  <div key={crit.code} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor={`audit-slider-${crit.code}`} className="font-semibold text-[var(--ink-primary)]">
                        {crit.code} · {crit.travelerLabel}
                      </label>
                      <span className={`num-tabular font-bold ${crit.attrType === 'cost' ? 'text-[var(--cost)]' : 'text-[var(--brand)]'}`}>
                        {customPcts[sliderIdx]}%
                      </span>
                    </div>
                    <input
                      id={`audit-slider-${crit.code}`}
                      type="range"
                      min={0}
                      max={100}
                      value={traveler.rawPriorities[sliderIdx]}
                      onChange={(e) => setPriorityAt(sliderIdx, Number(e.target.value))}
                      className="sky-slider h-2 w-full appearance-none rounded-full bg-[var(--bg-inset)]"
                    />
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Normalization Scope & Rank Reversal Audit */}
        {travelerEvaluation && (
          <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                  Lingkup Normalisasi Vektor (Uji Rank Reversal)
                </h3>
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  Bandingkan hasil filter Wisatawan saat pembagi dihitung dari seluruh katalog vs subset terfilter.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setRequestedMode('global_mask')}
                  className={`min-h-9 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    traveler.requestedMode === 'global_mask'
                      ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-ink)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
                  }`}
                >
                  Global Context
                </button>
                <button
                  type="button"
                  onClick={() => setRequestedMode('subset_renormalize')}
                  className={`min-h-9 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    traveler.requestedMode === 'subset_renormalize'
                      ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-ink)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
                  }`}
                >
                  Subset Renormalize
                </button>
              </div>
            </div>

            {travelerEvaluation.rankReversalDetected && (
              <div
                role="status"
                className="mt-3 flex items-start gap-2 rounded-lg border border-[var(--cost-border)] bg-[var(--cost-soft)] px-3.5 py-2.5 text-xs text-[var(--cost)]"
              >
                <ArrowRightLeft className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <strong>Terdeteksi Rank Reversal:</strong>{' '}
                  {travelerEvaluation.rankReversals
                    .slice(0, 3)
                    .map(
                      (pair) =>
                        `${pair.higherInSubset} vs ${pair.lowerInSubset} (subset #${pair.subsetRanks[0]}/#${pair.subsetRanks[1]} vs global #${pair.globalRanks[0]}/#${pair.globalRanks[1]})`,
                    )
                    .join('; ')}
                </div>
              </div>
            )}

            {travelerEvaluation.modeUsed === 'subset_renormalize' &&
              !travelerEvaluation.rankReversalDetected &&
              !travelerEvaluation.fallbackReason && (
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-[var(--brand-border)] bg-[var(--brand-soft)]/60 px-3.5 py-2 text-xs text-[var(--brand-ink)]">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Mode subset aktif pada {travelerEvaluation.filteredCount} hotel terfilter; urutan relatif konsisten dengan global.
                  </span>
                </div>
              )}

            {travelerEvaluation.fallbackReason && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-[var(--warm-border)] bg-[var(--warm-bg)] px-3.5 py-2 text-xs text-[var(--warm-ink)]">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{travelerEvaluation.fallbackReason}</span>
              </div>
            )}
          </section>
        )}

        <DivergingYiChart
          results={auditData.results}
          selectedCode={traveler.selectedHotelCode}
          onSelectHotel={setSelectedHotelCode}
          title={`Distribusi Nilai Optimasi MOORA (Yi): ${sourceTitle}`}
        />

        <BenefitCostButterflyChart
          results={auditData.results}
          selectedCode={traveler.selectedHotelCode}
          onSelectHotel={setSelectedHotelCode}
          title={`Perbandingan Benefit (+) vs Cost (−): ${sourceTitle}`}
        />
      </div>

      {/* TAB 2: Matriks X, R, V, Yi (Also shown in Print!) */}
      <div className={`${showMatrices ? 'block' : 'hidden print-show'} space-y-6`}>
        <section className="no-print editorial-panel overflow-hidden">
          <button
            type="button"
            onClick={() => setShowMethodology((v) => !v)}
            aria-expanded={showMethodology}
            className="min-h-11 flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[var(--bg-canvas)]"
          >
            <span className="text-sm font-bold text-[var(--ink-primary)]">
              Rumus MOORA &amp; 5 Catatan Perbaikan Teknis Artikel Kelompok 4
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[var(--ink-secondary)] transition-transform duration-200 ${
                showMethodology ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <div className="accordion-content" data-open={showMethodology}>
            <div className="accordion-inner">
              <div className="grid grid-cols-1 gap-5 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 md:grid-cols-2">
                <div className="space-y-2 text-xs text-[var(--ink-secondary)]">
                  <h3 className="font-bold text-[var(--ink-primary)]">
                    Tahapan Matematis Metode MOORA
                  </h3>
                  <ol className="list-decimal space-y-1.5 pl-4 leading-relaxed">
                    <li>
                      <strong>Matriks Keputusan (X):</strong> tiap alternatif <em>i</em> dinilai pada kriteria <em>C1–C5</em> (skala 1–5).
                    </li>
                    <li>
                      <strong>Normalisasi Vektor (R):</strong> pembagi kriteria <em>j</em> adalah <code>&radic;(&Sigma; x_ij&sup2;)</code>, lalu <code>r_ij = x_ij / pembagi_j</code>.
                    </li>
                    <li>
                      <strong>Matriks Terbobot (V):</strong> <code>v_ij = (W_j / 100) &times; r_ij</code>.
                    </li>
                    <li>
                      <strong>Nilai Optimasi (Y<sub>i</sub>):</strong> <code>Y_i = (v_C3 + v_C4 + v_C5) &minus; (v_C1 + v_C2)</code>.
                    </li>
                  </ol>
                </div>

                <div className="space-y-2 text-xs text-[var(--ink-secondary)]">
                  <h3 className="font-bold text-[var(--ink-primary)]">
                    Catatan Perbaikan Artikel Awal (Kelompok 4 SI24A)
                  </h3>
                  <ul className="list-disc space-y-1.5 pl-4 leading-relaxed">
                    {bootstrap.paperErrataNotes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Matrix X */}
        <section className="ledger-section print-avoid-break overflow-hidden">
          <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-5 py-3">
            <h2 className="text-sm font-bold text-[var(--ink-primary)]">
              1. Matriks Keputusan (X) &amp; Pembagi Vektor (&radic;&Sigma;x<sub>ij</sub>&sup2;)
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Skala rubrik 1–5 hasil konversi dari data mentah tiap hotel.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]">
                  <th className="px-4 py-2.5 font-semibold">Kode</th>
                  <th className="px-4 py-2.5 font-semibold">Nama Hotel</th>
                  {auditData.criteria.map((c) => (
                    <th key={c.code} className="px-3 py-2.5 text-right font-semibold">
                      {c.code} ({c.attrType === 'cost' ? 'Cost' : 'Ben'})
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {byCodeResults.map((row) => (
                  <tr key={row.hotel.code} className="hover:bg-[var(--bg-canvas)]">
                    <td className="num-tabular px-4 py-2 font-bold text-[var(--ink-primary)]">
                      {row.hotel.code}
                    </td>
                    <td className="px-4 py-2 font-medium text-[var(--ink-primary)]">
                      {row.hotel.name}
                    </td>
                    {row.matrixX.map((val, idx) => (
                      <td key={idx} className="num-tabular px-3 py-2 text-right">
                        <span className="block font-bold text-[var(--ink-primary)]">
                          {val}
                        </span>
                        <span className="block text-[10px] text-[var(--ink-muted)]">
                          {formatRawCriterionValue(row.hotel, row.facilityIndex, idx)}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[var(--border-strong)] bg-[var(--bg-subtle)] font-semibold">
                  <td colSpan={2} className="px-4 py-2.5 text-[var(--ink-primary)]">
                    Pembagi Vektor &radic;(&Sigma; x<sub>ij</sub>&sup2;)
                  </td>
                  {auditData.divisors.map((d, idx) => (
                    <td key={idx} className="num-tabular px-3 py-2.5 text-right text-[var(--brand)]">
                      {formatDecimal4(d)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Matrix R */}
        <section className="ledger-section print-avoid-break overflow-hidden">
          <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-5 py-3">
            <h2 className="text-sm font-bold text-[var(--ink-primary)]">
              2. Matriks Normalisasi Vektor (R)
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              r<sub>ij</sub> = x<sub>ij</sub> / Pembagi<sub>j</sub> (presisi float64, ditampilkan 4 desimal).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]">
                  <th className="px-4 py-2.5 font-semibold">Kode</th>
                  <th className="px-4 py-2.5 font-semibold">Nama Hotel</th>
                  {auditData.criteria.map((c) => (
                    <th key={c.code} className="px-3 py-2.5 text-right font-semibold">
                      R ({c.code})
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="num-tabular divide-y divide-[var(--border-hairline)]">
                {byCodeResults.map((row) => (
                  <tr key={row.hotel.code} className="hover:bg-[var(--bg-canvas)]">
                    <td className="px-4 py-2 font-bold text-[var(--ink-primary)]">
                      {row.hotel.code}
                    </td>
                    <td className="px-4 py-2 font-medium text-[var(--ink-primary)]">
                      {row.hotel.name}
                    </td>
                    {row.normalizedX.map((val, idx) => (
                      <td key={idx} className="px-3 py-2 text-right text-[var(--ink-secondary)]">
                        {formatDecimal4(val)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Matrix V */}
        <section className="ledger-section print-avoid-break overflow-hidden">
          <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-5 py-3">
            <h2 className="text-sm font-bold text-[var(--ink-primary)]">
              3. Matriks Ternormalisasi Terbobot (V = w<sub>j</sub> &times; r<sub>ij</sub>)
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Kolom C1–C2 merupakan unsur pengurang (Cost); C3–C5 merupakan unsur penambah (Benefit).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]">
                  <th className="px-4 py-2.5 font-semibold">Kode</th>
                  <th className="px-4 py-2.5 font-semibold">Nama Hotel</th>
                  {auditData.criteria.map((c) => (
                    <th
                      key={c.code}
                      className={`px-3 py-2.5 text-right font-semibold ${
                        c.attrType === 'cost' ? 'text-[var(--cost)]' : 'text-[var(--brand)]'
                      }`}
                    >
                      V ({c.code} · {c.weightPct}%)
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="num-tabular divide-y divide-[var(--border-hairline)]">
                {byCodeResults.map((row) => (
                  <tr key={row.hotel.code} className="hover:bg-[var(--bg-canvas)]">
                    <td className="px-4 py-2 font-bold text-[var(--ink-primary)]">
                      {row.hotel.code}
                    </td>
                    <td className="px-4 py-2 font-medium text-[var(--ink-primary)]">
                      {row.hotel.name}
                    </td>
                    {row.weightedV.map((val, idx) => (
                      <td key={idx} className="px-3 py-2 text-right font-medium text-[var(--ink-primary)]">
                        {formatDecimal4(val)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Final Ranking Yi */}
        <section className="ledger-section print-avoid-break overflow-hidden">
          <div className="border-b border-[var(--border-hairline)] bg-[var(--brand-soft)]/70 px-5 py-3">
            <h2 className="text-sm font-bold text-[var(--brand-deep)]">
              4. Nilai Optimasi (Y<sub>i</sub>) &amp; Peringkat Akhir
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Diurutkan berdasarkan Y<sub>i</sub> terbesar (tie-breaker: rating ulasan, tarif termurah, lalu kode hotel).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]">
                  <th className="px-4 py-2.5 font-semibold">Rank</th>
                  <th className="px-3 py-2.5 font-semibold">Kode</th>
                  <th className="px-4 py-2.5 font-semibold">Nama Hotel</th>
                  <th className="px-3 py-2.5 font-semibold">Kawasan</th>
                  <th className="px-3 py-2.5 text-right font-semibold text-[var(--brand)]">
                    &Sigma; Benefit (+)
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold text-[var(--cost)]">
                    &Sigma; Cost (&minus;)
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    Nilai Y<sub>i</sub>
                  </th>
                </tr>
              </thead>
              <tbody className="num-tabular divide-y divide-[var(--border-hairline)]">
                {auditData.results.map((row) => {
                  const isFocused = traveler.selectedHotelCode === row.hotel.code;
                  return (
                    <tr
                      key={row.hotel.code}
                      className={
                        isFocused
                          ? 'bg-[var(--brand-soft)]/55'
                          : row.rank <= 3
                            ? 'bg-[var(--brand-soft)]/25'
                            : 'hover:bg-[var(--bg-canvas)]'
                      }
                    >
                      <td className="px-4 py-2.5 font-bold text-[var(--ink-primary)]">
                        #{row.rank}
                        {row.isTie && (
                          <span className="ml-1.5 rounded bg-[var(--warm-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--warm-ink)]">
                            Tie
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-bold text-[var(--ink-secondary)]">
                        {row.hotel.code}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[var(--ink-primary)]">
                        {row.hotel.name}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--ink-secondary)]">
                        {row.hotel.area}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[var(--brand)]">
                        +{formatDecimal4(row.benefitSum)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[var(--cost)]">
                        {formatDecimal4(row.costSum)}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-bold ${
                          row.yi < 0 ? 'text-[var(--cost)]' : 'text-[var(--brand)]'
                        }`}
                      >
                        {row.yi > 0 ? '+' : ''}
                        {formatDecimal4(row.yi)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Rubric Reference Accordion */}
        <section className="no-print editorial-panel overflow-hidden">
          <button
            type="button"
            onClick={() => setShowRubric((v) => !v)}
            aria-expanded={showRubric}
            className="min-h-11 flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[var(--bg-canvas)]"
          >
            <span className="text-sm font-bold text-[var(--ink-primary)]">
              Referensi Rubrik Konversi Skala 1–5 &amp; Indeks Fasilitas 100 Poin
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[var(--ink-secondary)] transition-transform duration-200 ${
                showRubric ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <div className="accordion-content" data-open={showRubric}>
            <div className="accordion-inner">
              <div className="space-y-6 border-t border-[var(--border-hairline)] p-5">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                        <th className="py-2 pr-3 font-semibold">Kriteria</th>
                        <th className="px-3 py-2 font-semibold">Rentang Nilai</th>
                        <th className="px-3 py-2 font-semibold">Kategori</th>
                        <th className="px-3 py-2 font-semibold">Indeks</th>
                        <th className="pl-3 py-2 text-right font-semibold">Skala X</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {CONVERSION_RUBRIC.map((row, idx) => (
                        <tr key={`${row.criterionCode}-${idx}`}>
                          <td className="py-1.5 pr-3 font-medium text-[var(--ink-primary)]">
                            {row.criterionCode} · {row.criterionName}
                          </td>
                          <td className="px-3 py-1.5 text-[var(--ink-secondary)]">
                            {row.rangeLabel}
                          </td>
                          <td className="px-3 py-1.5 text-[var(--ink-secondary)]">
                            {row.categoryLabel}
                          </td>
                          <td className="num-tabular px-3 py-1.5 text-[var(--ink-muted)]">
                            {row.indexLabel}
                          </td>
                          <td className="num-tabular pl-3 py-1.5 text-right font-bold text-[var(--brand)]">
                            {row.scaleValue}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-bold text-[var(--ink-primary)]">
                    Pembentuk Indeks Fasilitas C4 (Maksimal 100 Poin)
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {FACILITY_CATALOG.map((item) => (
                      <div
                        key={item.key}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            {item.label}
                          </span>
                          <span className="num-tabular font-bold text-[var(--brand)]">
                            +{item.points}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                          {item.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* TAB 3: Fluktuasi Bulanan */}
      <div className={`${showTrends ? 'block' : 'hidden'} no-print`}>
        <MonthlyFluctuationPanel
          baseHotels={bootstrap.hotels}
          periods={bootstrap.periods}
          weights={auditWeights}
          selectedPeriodKey={
            source === 'baseline' ? bootstrap.defaultPeriodKey : selectedPeriodKey
          }
          onSelectPeriod={(key) => {
            if (source === 'baseline') setSource('active');
            setSelectedPeriodKey(key);
          }}
          selectedHotelCode={traveler.selectedHotelCode}
          onSelectHotel={setSelectedHotelCode}
          title="Perbandingan Fluktuasi Peringkat & Skor Yi Antar-Bulan"
        />
      </div>

      {/* TAB 4: Ekspor & Cetak */}
      <div className={`${showExport ? 'block' : 'hidden'} no-print`}>
        <section className="mx-auto max-w-2xl rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]">
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            Ekspor CSV &amp; Cetak Laporan A4 Lanskap
          </h2>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            File CSV aman dari formula injection (dilengkapi UTF-8 BOM). Saat mencetak A4, seluruh 4 matriks otomatis dimuat utuh.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="audit-csv-section"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Bagian CSV
              </label>
              <select
                id="audit-csv-section"
                value={csvSection}
                onChange={(e) => setCsvSection(e.target.value as CsvSectionOption)}
                className="min-h-11 mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              >
                <option value="all">Semua Bagian (Lengkap)</option>
                <option value="ranking">Peringkat &amp; Skor Yi</option>
                <option value="matrix_x">Matriks Keputusan (X)</option>
                <option value="matrix_norm">Matriks Normalisasi (R)</option>
                <option value="matrix_weighted">Matriks Terbobot (V)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="audit-csv-delimiter"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Pemisah Kolom
              </label>
              <select
                id="audit-csv-delimiter"
                value={delimiter}
                onChange={(e) =>
                  setDelimiter(e.target.value as 'comma' | 'semicolon')
                }
                className="min-h-11 mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              >
                <option value="comma">Koma ( , ) · Standar Internasional</option>
                <option value="semicolon">Titik Koma ( ; ) · Excel Indonesia</option>
              </select>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <a
              href={csvUrl}
              download
              className="min-h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Unduh CSV Audit
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-11 inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Cetak A4 Lanskap
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
