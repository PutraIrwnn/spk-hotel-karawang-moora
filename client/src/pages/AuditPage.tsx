import { useMemo, useState } from "react";
import { ChevronDown, Download, Printer } from "lucide-react";
import {
  applyWeightPctsToCriteria,
  computeMoora,
  formatDecimal4,
  formatRupiah,
  resolveHotelsForPeriod,
} from "@shared/moora.ts";
import {
  CONVERSION_RUBRIC,
  CRITERIA_DEFINITIONS,
  FACILITY_CATALOG,
} from "@shared/rubric.ts";
import type { AuditSource, HotelRecord } from "@shared/types.ts";
import { BenefitCostButterflyChart } from "../components/BenefitCostButterflyChart.tsx";
import { DivergingYiChart } from "../components/DivergingYiChart.tsx";
import { MonthlyFluctuationPanel } from "../components/MonthlyFluctuationPanel.tsx";
import { useAppState } from "../context/AppStateContext.tsx";
import { buildCsvExportUrl } from "../lib/api.ts";

type CsvSectionOption =
  | "all"
  | "ranking"
  | "matrix_x"
  | "matrix_norm"
  | "matrix_weighted";

function formatRawCriterionValue(
  hotel: HotelRecord,
  facilityIdx: number,
  colIndex: number,
): string {
  switch (colIndex) {
    case 0:
      return formatRupiah(hotel.roomRateIdr);
    case 1:
      return `${hotel.tollDistanceKm.toFixed(1).replace(".", ",")} km`;
    case 2:
      return `${hotel.reviewRating.toFixed(1).replace(".", ",")} / 5,0`;
    case 3:
      return `Indeks ${facilityIdx}/100`;
    case 4:
    default:
      return `Bintang ${hotel.starClass}`;
  }
}

export function AuditPage() {
  const {
    bootstrap,
    travelerEvaluation,
    selectedPeriodKey,
    setSelectedPeriodKey,
    selectedPeriod,
  } = useAppState();
  const [source, setSource] = useState<AuditSource>("active");
  const [delimiter, setDelimiter] = useState<"comma" | "semicolon">("comma");
  const [csvSection, setCsvSection] = useState<CsvSectionOption>("all");
  const [showMethodology, setShowMethodology] = useState(false);
  const [showRubric, setShowRubric] = useState(false);

  const customPcts = travelerEvaluation?.integerPcts ?? [25, 20, 15, 25, 15];
  const customWeightsParam = customPcts.join(",");

  const auditWeights = useMemo(() => {
    if (!bootstrap) return [];
    if (source === "baseline") return bootstrap.paperDefaultWeights;
    if (source === "custom") {
      return applyWeightPctsToCriteria(bootstrap.activeWeights, customPcts);
    }
    return bootstrap.activeWeights;
  }, [bootstrap, source, customPcts]);

  const auditData = useMemo(() => {
    if (!bootstrap) return null;

    if (source === "baseline") {
      return computeMoora(
        bootstrap.paperBaselineHotels,
        bootstrap.paperDefaultWeights,
      );
    }

    const periodHotels = resolveHotelsForPeriod(
      bootstrap.hotels,
      selectedPeriod,
    );

    if (source === "custom") {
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

  // Matrix tables index rows numerically (A1..A10) while the optimization table orders by Y_i rank.
  const byCodeResults = [...auditData.results].sort((a, b) =>
    a.hotel.code.localeCompare(b.hotel.code, "en", { numeric: true }),
  );

  const csvUrl = buildCsvExportUrl({
    delimiter,
    section: csvSection,
    source,
    weightsParam: source === "custom" ? customWeightsParam : undefined,
    periodKey: source !== "baseline" ? selectedPeriodKey : undefined,
  });

  const periodSuffix =
    source !== "baseline" && selectedPeriod
      ? ` · Periode ${selectedPeriod.label}`
      : "";

  const sourceTitle =
    source === "baseline"
      ? "Baseline Artikel Penelitian (A1-A10 · Bobot 25/20/15/25/15%)"
      : source === "custom"
        ? `Simulasi Bobot Wisatawan (${customPcts.join(" / ")}%)${periodSuffix}`
        : `Data & Bobot Aktif Sistem (${auditData.criteria.map((c) => c.weightPct).join(" / ")}%)${periodSuffix}`;

  return (
    <div className="space-y-6">
      <div className="print-only border-b-2 border-stone-800 pb-3 mb-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="font-display text-xl font-bold text-stone-900">
              Laporan Audit Perhitungan Metode MOORA: SPK Hotel Kabupaten
              Karawang
            </h1>
            <p className="text-xs text-stone-700 mt-0.5">
              Sumber Data: {sourceTitle} · Jumlah Alternatif:{" "}
              {auditData.results.length} Hotel
            </p>
          </div>
          <div className="text-right text-xs text-stone-600 num-tabular">
            <div>Dicetak: {new Date().toLocaleDateString("id-ID")}</div>
            {bootstrap.latestRevision && (
              <div>Rev #{bootstrap.latestRevision.revId}</div>
            )}
          </div>
        </div>
      </div>

      <section className="no-print border-t-2 border-[var(--ink-primary)] pt-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--ink-secondary)]">
              Audit Matematis Metode MOORA
            </p>
            <h1 className="hero-title mt-1.5 text-[var(--ink-primary)]">
              Inspeksi Lengkap Matriks X, R, V, dan Y<sub>i</sub>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
              Verifikasi setiap tahapan normalisasi vektor, pembobotan kriteria
              Cost/Benefit, pembagi akar kuadrat, hingga ekspor CSV yang aman
              dari formula injection dan siap cetak A4 lanskap.
            </p>
          </div>

          <div className="flex flex-col gap-3 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-paper)] p-4 sm:min-w-[340px]">
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="audit-csv-section"
                className="text-[11px] font-semibold text-[var(--ink-secondary)]"
              >
                Bagian CSV:
              </label>
              <select
                id="audit-csv-section"
                value={csvSection}
                onChange={(e) =>
                  setCsvSection(e.target.value as CsvSectionOption)
                }
                className="min-h-11 flex-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-2.5 py-2 text-xs text-[var(--ink-primary)]"
              >
                <option value="all">Semua Bagian (Lengkap)</option>
                <option value="ranking">Peringkat &amp; Skor Yi</option>
                <option value="matrix_x">Matriks Keputusan (X)</option>
                <option value="matrix_norm">Matriks Normalisasi (R)</option>
                <option value="matrix_weighted">Matriks Terbobot (V)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="audit-csv-delimiter"
                className="text-[11px] font-semibold text-[var(--ink-secondary)]"
              >
                Pemisah Kolom:
              </label>
              <select
                id="audit-csv-delimiter"
                value={delimiter}
                onChange={(e) =>
                  setDelimiter(e.target.value as "comma" | "semicolon")
                }
                className="min-h-11 flex-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-2.5 py-2 text-xs text-[var(--ink-primary)]"
              >
                <option value="comma">
                  Koma ( , ) · Standar Internasional
                </option>
                <option value="semicolon">
                  Titik Koma ( ; ) · Excel Indonesia
                </option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={csvUrl}
                download
                className="min-h-11 inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[var(--brand-pine)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-pine-hover)]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Unduh CSV Audit
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-11 inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-muted)]"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Cetak A4 Lanskap
              </button>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-4">
          <span className="mr-1 text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Sumber Audit:
          </span>
          {(
            [
              {
                key: "active",
                label: "Data & Bobot Aktif Sistem",
              },
              {
                key: "baseline",
                label: "Baseline Artikel (A1–A10 · 25/20/15/25/15)",
              },
              {
                key: "custom",
                label: `Simulasi Slider Wisatawan (${customPcts.join("/")}%)`,
              },
            ] as const
          ).map((opt) => {
            const active = source === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSource(opt.key)}
                className={`min-h-11 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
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

        {bootstrap.periods.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
            <span className="mr-1 text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Periode Bulan:
            </span>
            {bootstrap.periods.map((period) => {
              const active =
                source === "baseline"
                  ? period.periodKey === bootstrap.defaultPeriodKey
                  : period.periodKey === selectedPeriodKey;
              return (
                <button
                  key={period.periodKey}
                  type="button"
                  disabled={source === "baseline"}
                  onClick={() => setSelectedPeriodKey(period.periodKey)}
                  className={`min-h-11 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${
                    active
                      ? "border-[var(--brand-pine)] bg-[var(--brand-pine)] text-white"
                      : "border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                  }`}
                >
                  <span className="num-tabular font-bold">{period.periodKey}</span>
                  <span className="ml-1.5 font-normal">
                    ({period.sourceKind === "baseline" ? "Baseline" : period.sourceKind === "simulation" ? "Simulasi" : "Observasi"})
                  </span>
                </button>
              );
            })}
            {source === "baseline" && (
              <span className="text-[11px] text-[var(--ink-muted)]">
                (Sumber Baseline Artikel terkunci pada periode 2026-11)
              </span>
            )}
          </div>
        )}
      </section>

      <section className="no-print editorial-panel overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMethodology((v) => !v)}
          aria-expanded={showMethodology}
          className="min-h-11 flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[var(--surface-canvas)]"
        >
          <span className="font-display text-base font-semibold text-[var(--ink-primary)]">
            Rumus MOORA &amp; 5 Catatan Perbaikan Teknis Artikel Kelompok 4
          </span>
          <ChevronDown
            className={`h-4 w-4 text-[var(--ink-secondary)] transition-transform duration-200 ${
              showMethodology ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>

        <div className="accordion-content" data-open={showMethodology}>
          <div className="accordion-inner">
            <div className="grid grid-cols-1 gap-5 border-t border-[var(--border-hairline)] bg-[var(--surface-canvas)]/60 p-5 md:grid-cols-2">
              <div className="space-y-2 text-xs text-[var(--ink-secondary)]">
                <h3 className="font-semibold text-[var(--ink-primary)]">
                  Tahapan Matematis Metode MOORA
                </h3>
                <ol className="list-decimal space-y-1.5 pl-4 leading-relaxed">
                  <li>
                    <strong>Matriks Keputusan (X):</strong> tiap alternatif{" "}
                    <em>i</em> dinilai pada kriteria <em>C1–C5</em> (skala 1–5
                    sesuai Tabel 3).
                  </li>
                  <li>
                    <strong>Normalisasi Vektor (R):</strong> pembagi kriteria{" "}
                    <em>j</em> adalah <code>&radic;(&Sigma; x_ij&sup2;)</code>,
                    lalu <code>r_ij = x_ij / pembagi_j</code>.
                  </li>
                  <li>
                    <strong>Matriks Terbobot (V):</strong>{" "}
                    <code>v_ij = (W_j / 100) &times; r_ij</code>.
                  </li>
                  <li>
                    <strong>
                      Nilai Optimasi (Y<sub>i</sub>):
                    </strong>{" "}
                    <code>
                      Y_i = (v_C3 + v_C4 + v_C5) &minus; (v_C1 + v_C2)
                    </code>
                    . Nilai tertinggi menempati peringkat #1.
                  </li>
                </ol>
              </div>

              <div className="space-y-2 text-xs text-[var(--ink-secondary)]">
                <h3 className="font-semibold text-[var(--ink-primary)]">
                  Catatan Perbaikan dari Artikel Awal (Kelompok 4 SI24A)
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

      {/* Deep Pine Focal Monolith summarizing weights and vector divisors */}
      <section className="monolith-pine print-avoid-break p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <h2 className="font-display text-base font-semibold text-[#FCFBF7]">
            Ringkasan Bobot &amp; Pembagi Vektor Normalisasi ({sourceTitle})
          </h2>
          <span className="text-[11px] text-[#E4F1EB]">
            {auditData.precisionNote}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {auditData.criteria.map((c, idx) => {
            const isCost = c.attrType === "cost";
            return (
              <div
                key={c.code}
                className="rounded-md border border-[#5E8C79] bg-[#123B2B] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-[#F7ECCF]">{c.code}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                      isCost
                        ? "bg-[#8C2D14] text-[#FCFBF7]"
                        : "bg-[#E4F1EB] text-[#184D39]"
                    }`}
                  >
                    {c.attrType}
                  </span>
                </div>
                <div className="mt-1 line-clamp-1 text-[11px] text-[#E4F1EB]">
                  {c.name}
                </div>
                <div className="num-tabular mt-1.5 flex items-baseline justify-between gap-2 border-t border-[#5E8C79]/50 pt-1.5">
                  <span className="font-display text-lg font-bold text-[#FCFBF7]">
                    {c.weightPct}%
                  </span>
                  <span
                    className="text-[11px] text-[#D1E5DC]"
                    title="Pembagi vektor akar kuadrat"
                  >
                    &radic;&Sigma;:{" "}
                    {formatDecimal4(auditData.divisors[idx] ?? 0)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {bootstrap.periods.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
            <span className="mr-1 text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Periode Bulan:
            </span>
            {bootstrap.periods.map((period) => {
              const active =
                source === "baseline"
                  ? period.periodKey === bootstrap.defaultPeriodKey
                  : period.periodKey === selectedPeriodKey;
              return (
                <button
                  key={period.periodKey}
                  type="button"
                  disabled={source === "baseline"}
                  onClick={() => setSelectedPeriodKey(period.periodKey)}
                  className={`min-h-11 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${
                    active
                      ? "border-[var(--brand-pine)] bg-[var(--brand-pine)] text-white"
                      : "border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                  }`}
                >
                  <span className="num-tabular font-bold">{period.periodKey}</span>
                  <span className="ml-1.5 font-normal">
                    ({period.sourceKind === "baseline" ? "Baseline" : period.sourceKind === "simulation" ? "Simulasi" : "Observasi"})
                  </span>
                </button>
              );
            })}
            {source === "baseline" && (
              <span className="text-[11px] text-[var(--ink-muted)]">
                (Sumber Baseline Artikel terkunci pada periode 2026-11)
              </span>
            )}
          </div>
        )}
      </section>

      <section className="ledger-section print-avoid-break overflow-hidden">
        <div className="border-b border-[var(--border-hairline)] bg-[var(--surface-muted)]/45 px-5 py-3">
          <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
            1. Matriks Keputusan (X) &amp; Pembagi Vektor (&radic;&Sigma;x
            <sub>ij</sub>&sup2;)
          </h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            Skala rubrik 1–5 hasil konversi dari data mentah masing-masing
            hotel.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)]">
                <th className="px-4 py-2.5 font-semibold">Kode</th>
                <th className="px-4 py-2.5 font-semibold">Nama Hotel</th>
                {auditData.criteria.map((c) => (
                  <th
                    key={c.code}
                    className="px-3 py-2.5 text-right font-semibold"
                  >
                    {c.code} ({c.attrType === "cost" ? "Cost" : "Ben"})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]/70">
              {byCodeResults.map((row) => (
                <tr
                  key={row.hotel.code}
                  className="hover:bg-[var(--surface-canvas)]/60"
                >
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
                        {formatRawCriterionValue(
                          row.hotel,
                          row.facilityIndex,
                          idx,
                        )}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[var(--border-strong)] bg-[var(--surface-muted)]/60 font-semibold">
                <td
                  colSpan={2}
                  className="px-4 py-2.5 text-[var(--ink-primary)]"
                >
                  Pembagi Vektor &radic;(&Sigma; x<sub>ij</sub>&sup2;)
                </td>
                {auditData.divisors.map((d, idx) => (
                  <td
                    key={idx}
                    className="num-tabular px-3 py-2.5 text-right text-[var(--brand-pine)]"
                  >
                    {formatDecimal4(d)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className="ledger-section print-avoid-break overflow-hidden">
        <div className="border-b border-[var(--border-hairline)] bg-[var(--surface-muted)]/45 px-5 py-3">
          <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
            2. Matriks Normalisasi Vektor (R)
          </h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            Nilai r<sub>ij</sub> = x<sub>ij</sub> / Pembagi<sub>j</sub> (presisi
            internal IEEE-754, ditampilkan 4 desimal).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)]">
                <th className="px-4 py-2.5 font-semibold">Kode</th>
                <th className="px-4 py-2.5 font-semibold">Nama Hotel</th>
                {auditData.criteria.map((c) => (
                  <th
                    key={c.code}
                    className="px-3 py-2.5 text-right font-semibold"
                  >
                    R ({c.code})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="num-tabular divide-y divide-[var(--border-hairline)]/70">
              {byCodeResults.map((row) => (
                <tr
                  key={row.hotel.code}
                  className="hover:bg-[var(--surface-canvas)]/60"
                >
                  <td className="px-4 py-2 font-bold text-[var(--ink-primary)]">
                    {row.hotel.code}
                  </td>
                  <td className="px-4 py-2 font-sans font-medium text-[var(--ink-primary)]">
                    {row.hotel.name}
                  </td>
                  {row.normalizedX.map((val, idx) => (
                    <td
                      key={idx}
                      className="px-3 py-2 text-right text-[var(--ink-secondary)]"
                    >
                      {formatDecimal4(val)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ledger-section print-avoid-break overflow-hidden">
        <div className="border-b border-[var(--border-hairline)] bg-[var(--surface-muted)]/45 px-5 py-3">
          <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
            3. Matriks Ternormalisasi Terbobot (V = w<sub>j</sub> &times; r
            <sub>ij</sub>)
          </h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            Kolom C1–C2 merupakan unsur pengurang (Cost); kolom C3–C5 merupakan
            unsur penambah (Benefit).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)]">
                <th className="px-4 py-2.5 font-semibold">Kode</th>
                <th className="px-4 py-2.5 font-semibold">Nama Hotel</th>
                {auditData.criteria.map((c) => (
                  <th
                    key={c.code}
                    className={`px-3 py-2.5 text-right font-semibold ${
                      c.attrType === "cost"
                        ? "text-[var(--cost-terracotta)]"
                        : "text-[var(--brand-pine)]"
                    }`}
                  >
                    V ({c.code} · {c.weightPct}%)
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="num-tabular divide-y divide-[var(--border-hairline)]/70">
              {byCodeResults.map((row) => (
                <tr
                  key={row.hotel.code}
                  className="hover:bg-[var(--surface-canvas)]/60"
                >
                  <td className="px-4 py-2 font-bold text-[var(--ink-primary)]">
                    {row.hotel.code}
                  </td>
                  <td className="px-4 py-2 font-sans font-medium text-[var(--ink-primary)]">
                    {row.hotel.name}
                  </td>
                  {row.weightedV.map((val, idx) => (
                    <td
                      key={idx}
                      className="px-3 py-2 text-right font-medium text-[var(--ink-primary)]"
                    >
                      {formatDecimal4(val)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ledger-section print-avoid-break overflow-hidden">
        <div className="border-b border-[var(--border-hairline)] bg-[var(--brand-pine-soft)]/55 px-5 py-3">
          <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
            4. Nilai Optimasi (Y<sub>i</sub>) &amp; Peringkat Akhir
          </h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            Diurutkan berdasarkan Y<sub>i</sub> terbesar; jika terjadi seri,
            tie-breaker menggunakan rating ulasan tertinggi, tarif termurah,
            lalu kode hotel.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)]">
                <th className="px-4 py-2.5 font-semibold">Peringkat</th>
                <th className="px-3 py-2.5 font-semibold">Kode</th>
                <th className="px-4 py-2.5 font-semibold">Nama Hotel</th>
                <th className="px-3 py-2.5 font-semibold">Kawasan</th>
                <th className="px-3 py-2.5 text-right font-semibold text-[var(--brand-pine)]">
                  &Sigma; Benefit (+)
                </th>
                <th className="px-3 py-2.5 text-right font-semibold text-[var(--cost-terracotta)]">
                  &Sigma; Cost (&minus;)
                </th>
                <th className="px-4 py-2.5 text-right font-semibold">
                  Nilai Y<sub>i</sub>
                </th>
              </tr>
            </thead>
            <tbody className="num-tabular divide-y divide-[var(--border-hairline)]/70">
              {auditData.results.map((row) => (
                <tr
                  key={row.hotel.code}
                  className={
                    row.rank <= 3
                      ? "bg-[var(--brand-pine-soft)]/25"
                      : "hover:bg-[var(--surface-canvas)]/60"
                  }
                >
                  <td className="px-4 py-2.5 font-bold text-[var(--ink-primary)]">
                    #{row.rank}
                    {row.isTie && (
                      <span className="ml-1.5 rounded bg-[var(--accent-amber-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-amber-ink)]">
                        Tie
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-bold text-[var(--ink-secondary)]">
                    {row.hotel.code}
                  </td>
                  <td className="px-4 py-2.5 font-sans font-semibold text-[var(--ink-primary)]">
                    {row.hotel.name}
                  </td>
                  <td className="px-3 py-2.5 font-sans text-[var(--ink-secondary)]">
                    {row.hotel.area}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[var(--brand-pine)]">
                    +{formatDecimal4(row.benefitSum)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[var(--cost-terracotta)]">
                    {formatDecimal4(row.costSum)}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-bold ${
                      row.yi < 0
                        ? "text-[var(--cost-terracotta)]"
                        : "text-[var(--brand-pine)]"
                    }`}
                  >
                    {row.yi > 0 ? "+" : ""}
                    {formatDecimal4(row.yi)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <DivergingYiChart
        results={auditData.results}
        title={`Grafik Diverging Skor MOORA (Yi): ${sourceTitle}`}
      />

      <BenefitCostButterflyChart
        results={auditData.results}
        title={`Grafik Perbandingan Benefit (+) vs Cost (-): ${sourceTitle}`}
      />

      <section className="no-print editorial-panel overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRubric((v) => !v)}
          aria-expanded={showRubric}
          className="min-h-11 flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[var(--surface-canvas)]"
        >
          <span className="font-display text-base font-semibold text-[var(--ink-primary)]">
            Referensi Rubrik Konversi Skala 1–5 (Tabel 3 Kontigu) &amp; Katalog
            Fasilitas 100 Poin
          </span>
          <ChevronDown
            className={`h-4 w-4 text-[var(--ink-secondary)] transition-transform duration-200 ${
              showRubric ? "rotate-180" : ""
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
                      <th className="pl-3 py-2 text-right font-semibold">
                        Skala X
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]/60">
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
                        <td className="num-tabular pl-3 py-1.5 text-right font-bold text-[var(--brand-pine)]">
                          {row.scaleValue}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold text-[var(--ink-primary)]">
                  Pembentuk Indeks Fasilitas C4 (Total Maksimal 100 Poin)
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {FACILITY_CATALOG.map((item) => (
                    <div
                      key={item.key}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {item.label}
                        </span>
                        <span className="num-tabular font-bold text-[var(--brand-pine)]">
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

      <MonthlyFluctuationPanel
        baseHotels={bootstrap.hotels}
        periods={bootstrap.periods}
        weights={auditWeights}
        selectedPeriodKey={
          source === "baseline" ? bootstrap.defaultPeriodKey : selectedPeriodKey
        }
        onSelectPeriod={(key) => {
          if (source === "baseline") setSource("active");
          setSelectedPeriodKey(key);
        }}
        title="Perbandingan Fluktuasi Peringkat & Skor Yi Antar-Bulan"
      />
    </div>
  );
}
