import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, CalendarRange, Minus } from 'lucide-react';
import { computeMonthlyTrends, formatDecimal4, formatRupiah } from '@shared/moora.ts';
import type {
  CriterionWeight,
  EvaluationPeriod,
  HotelRecord,
  PeriodSourceKind,
} from '@shared/types.ts';

interface MonthlyFluctuationPanelProps {
  baseHotels: readonly HotelRecord[];
  periods: readonly EvaluationPeriod[];
  weights: readonly CriterionWeight[];
  selectedPeriodKey: string;
  onSelectPeriod: (periodKey: string) => void;
  selectedHotelCode?: string | null;
  onSelectHotel?: (code: string) => void;
  title?: string;
}

type ChartMetricMode = 'rank' | 'yi';

const SERIES_COLORS = [
  '#184D39',
  '#8C2D14',
  '#9A5B13',
  '#235A70',
  '#633B6E',
] as const;

export function formatSourceKindLabel(kind: PeriodSourceKind): string {
  if (kind === 'baseline') return 'Baseline Artikel';
  if (kind === 'simulation') return 'Skenario Simulasi';
  return 'Data Observasi';
}

export function getSourceKindBadgeClass(kind: PeriodSourceKind): string {
  if (kind === 'baseline') {
    return 'border-[var(--brand-pine-border)] bg-[var(--brand-pine-soft)] text-[var(--brand-pine)]';
  }
  if (kind === 'simulation') {
    return 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber-ink)]';
  }
  return 'border-[var(--border-strong)] bg-[var(--surface-muted)] text-[var(--ink-primary)]';
}

export function MonthlyFluctuationPanel({
  baseHotels,
  periods,
  weights,
  selectedPeriodKey,
  onSelectPeriod,
  selectedHotelCode = null,
  onSelectHotel,
  title = 'Fluktuasi Peringkat & Skor MOORA Antar-Bulan',
}: MonthlyFluctuationPanelProps) {
  const [metricMode, setMetricMode] = useState<ChartMetricMode>('rank');

  const { periodSummaries, hotelTrends } = useMemo(
    () => computeMonthlyTrends(baseHotels, periods, weights),
    [baseHotels, periods, weights],
  );

  // Pick up to 5 focal hotels: always include selectedHotelCode if present, plus top performers across periods.
  const featuredHotels = useMemo(() => {
    const scoreMap = new Map<string, number>();
    for (const t of hotelTrends) {
      const bestRank = t.points.reduce((best, p) => Math.min(best, p.rank), 99);
      const avgRank =
        t.points.length > 0
          ? t.points.reduce((s, p) => s + p.rank, 0) / t.points.length
          : 99;
      scoreMap.set(t.hotelCode, bestRank * 100 + avgRank);
    }
    const sorted = [...hotelTrends].sort(
      (a, b) => (scoreMap.get(a.hotelCode) ?? 999) - (scoreMap.get(b.hotelCode) ?? 999),
    );
    const chosen = sorted.slice(0, 5);
    if (
      selectedHotelCode &&
      !chosen.some((h) => h.hotelCode === selectedHotelCode)
    ) {
      const extra = hotelTrends.find((h) => h.hotelCode === selectedHotelCode);
      if (extra) {
        chosen[chosen.length - 1] = extra;
      }
    }
    return chosen;
  }, [hotelTrends, selectedHotelCode]);

  if (periodSummaries.length === 0) {
    return null;
  }

  const totalHotels = baseHotels.length;
  const multiPeriod = periodSummaries.length >= 2;

  // SVG chart layout
  const svgW = 720;
  const svgH = 260;
  const padL = 56;
  const padR = 132;
  const padT = 26;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const xForIndex = (idx: number): number => {
    if (periodSummaries.length <= 1) return padL + plotW / 2;
    return padL + (idx / (periodSummaries.length - 1)) * plotW;
  };

  const allYi = featuredHotels.flatMap((h) => h.points.map((p) => p.yi));
  const rawMinYi = allYi.length > 0 ? Math.min(0, ...allYi) : -0.05;
  const rawMaxYi = allYi.length > 0 ? Math.max(0.05, ...allYi) : 0.15;
  const yiPad = Math.max(0.015, (rawMaxYi - rawMinYi) * 0.14);
  const minYi = rawMinYi - yiPad;
  const maxYi = rawMaxYi + yiPad;

  const yForRank = (rank: number): number => {
    const denom = Math.max(1, totalHotels - 1);
    return padT + ((rank - 1) / denom) * plotH;
  };

  const yForYi = (yi: number): number => {
    const span = Math.max(0.01, maxYi - minYi);
    return padT + ((maxYi - yi) / span) * plotH;
  };

  const firstPeriodKey = periodSummaries[0]?.periodKey ?? '';
  const lastPeriodKey = periodSummaries[periodSummaries.length - 1]?.periodKey ?? '';

  return (
    <section
      className="ledger-section overflow-hidden"
      aria-label="Fluktuasi peringkat MOORA antar bulan"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--surface-muted)]/60 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <CalendarRange className="h-4 w-4 text-[var(--brand-pine)]" aria-hidden="true" />
          <div>
            <h3 className="font-display text-base font-semibold text-[var(--ink-primary)]">
              {title}
            </h3>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Membandingkan {periodSummaries.length} periode evaluasi. Klik kartu bulan untuk berpindah periode aktif.
            </p>
          </div>
        </div>

        <div
          className="flex items-center gap-1.5"
          role="group"
          aria-label="Pilih metrik grafik tren bulanan"
        >
          {(
            [
              { key: 'rank', label: 'Peringkat (#1–#10)' },
              { key: 'yi', label: 'Skor Yi' },
            ] as const
          ).map((opt) => {
            const active = metricMode === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setMetricMode(opt.key)}
                className={`min-h-11 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--surface-paper)]'
                    : 'border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Period #1 Winner Cards */}
      <div className="grid grid-cols-1 gap-3 border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-4 sm:grid-cols-2 lg:grid-cols-3">
        {periodSummaries.map((summary) => {
          const isCurrent = summary.periodKey === selectedPeriodKey;
          return (
            <button
              key={summary.periodKey}
              type="button"
              onClick={() => onSelectPeriod(summary.periodKey)}
              className={`min-h-11 flex flex-col justify-between rounded-md border p-3.5 text-left transition-colors ${
                isCurrent
                  ? 'border-[var(--brand-pine)] bg-[var(--brand-pine)] text-[var(--surface-paper)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--ink-primary)] hover:border-[var(--brand-pine)] hover:bg-[var(--brand-pine-soft)]/35'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="num-tabular text-xs font-bold tracking-wider uppercase">
                  {summary.periodKey}
                </span>
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                    isCurrent
                      ? 'border-[#5E8C79] bg-[#123B2B] text-[#F7ECCF]'
                      : getSourceKindBadgeClass(summary.sourceKind)
                  }`}
                >
                  {formatSourceKindLabel(summary.sourceKind)}
                </span>
              </div>

              <div className="mt-2">
                <div
                  className={`text-[11px] font-medium ${
                    isCurrent ? 'text-[#D1E5DC]' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  Peringkat #01 Bulan Ini
                </div>
                <div className="mt-0.5 flex items-baseline justify-between gap-2">
                  <span className="font-display text-base font-bold leading-snug">
                    {summary.topHotelCode} · {summary.topHotelName}
                  </span>
                  <span
                    className={`num-tabular shrink-0 text-sm font-bold ${
                      isCurrent ? 'text-[#F7ECCF]' : 'text-[var(--brand-pine)]'
                    }`}
                  >
                    {summary.topYi > 0 ? '+' : ''}
                    {formatDecimal4(summary.topYi)}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* SVG Bump / Yi Line Chart */}
      {multiPeriod ? (
        <div className="border-b border-[var(--border-hairline)] bg-[#FAF6EE] p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
            <span className="font-semibold text-[var(--ink-primary)]">
              {metricMode === 'rank'
                ? 'Grafik Pergerakan Peringkat Top 5 Hotel (Posisi #1 di atas)'
                : 'Grafik Perubahan Nilai Optimasi Yi Top 5 Hotel'}
            </span>
            <span>Klik titik atau nama hotel untuk menyorot jalur</span>
          </div>

          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="block h-auto min-w-[540px] w-full select-none"
              role="img"
              aria-label="Grafik tren pergerakan peringkat hotel antar bulan"
            >
              {/* Horizontal reference guides */}
              {metricMode === 'rank'
                ? Array.from({ length: totalHotels }, (_, i) => i + 1)
                    .filter((r) => r === 1 || r === 3 || r === 5 || r === totalHotels)
                    .map((rank) => {
                      const y = yForRank(rank);
                      return (
                        <g key={rank}>
                          <line
                            x1={padL}
                            y1={y}
                            x2={svgW - padR}
                            y2={y}
                            stroke="#E2D9C8"
                            strokeWidth="1"
                            strokeDasharray="3 4"
                          />
                          <text
                            x={padL - 10}
                            y={y + 3.5}
                            textAnchor="end"
                            fontSize="10"
                            fontWeight="700"
                            fill="#52473E"
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            #{rank}
                          </text>
                        </g>
                      );
                    })
                : [minYi, 0, maxYi].map((val, idx) => {
                    const y = yForYi(val);
                    const isZero = Math.abs(val) < 1e-6;
                    return (
                      <g key={idx}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={svgW - padR}
                          y2={y}
                          stroke={isZero ? '#786B5E' : '#E2D9C8'}
                          strokeWidth={isZero ? '1.3' : '1'}
                          strokeDasharray={isZero ? '4 3' : '3 4'}
                        />
                        <text
                          x={padL - 8}
                          y={y + 3.5}
                          textAnchor="end"
                          fontSize="9.5"
                          fontWeight={isZero ? '700' : '600'}
                          fill="#52473E"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {val > 0 ? '+' : ''}
                          {val.toFixed(2).replace('.', ',')}
                        </text>
                      </g>
                    );
                  })}

              {/* Vertical month grid lines & labels */}
              {periodSummaries.map((summary, idx) => {
                const x = xForIndex(idx);
                const isCurrent = summary.periodKey === selectedPeriodKey;
                return (
                  <g key={summary.periodKey}>
                    <line
                      x1={x}
                      y1={padT}
                      x2={x}
                      y2={svgH - padB}
                      stroke={isCurrent ? '#184D39' : '#D5CBBA'}
                      strokeWidth={isCurrent ? '1.8' : '1'}
                      strokeDasharray={isCurrent ? undefined : '3 4'}
                    />
                    <text
                      x={x}
                      y={svgH - 14}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight={isCurrent ? '800' : '600'}
                      fill={isCurrent ? '#184D39' : '#52473E'}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {summary.periodKey}
                    </text>
                  </g>
                );
              })}

              {/* Series polylines + nodes */}
              {featuredHotels.map((series, sIdx) => {
                const color = SERIES_COLORS[sIdx % SERIES_COLORS.length]!;
                const isHighlighted = selectedHotelCode === series.hotelCode;
                const coords = series.points.map((pt, pIdx) => ({
                  x: xForIndex(pIdx),
                  y: metricMode === 'rank' ? yForRank(pt.rank) : yForYi(pt.yi),
                  pt,
                }));
                const polyPts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
                const lastCoord = coords[coords.length - 1];
                const lastPt = lastCoord?.pt;

                return (
                  <g
                    key={series.hotelCode}
                    style={{ cursor: onSelectHotel ? 'pointer' : 'default' }}
                    onClick={() => onSelectHotel?.(series.hotelCode)}
                  >
                    <polyline
                      points={polyPts}
                      fill="none"
                      stroke="#FAF6EE"
                      strokeWidth={isHighlighted ? '6' : '4.5'}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <polyline
                      points={polyPts}
                      fill="none"
                      stroke={color}
                      strokeWidth={isHighlighted ? '3.4' : '2.3'}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={selectedHotelCode && !isHighlighted ? 0.55 : 1}
                    />
                    {coords.map((c) => (
                      <g key={c.pt.periodKey}>
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r={isHighlighted ? '6' : '4.6'}
                          fill="#FCFBF7"
                          stroke={color}
                          strokeWidth="2.4"
                        />
                        <title>
                          {`${series.hotelCode} (${series.hotelName}) · ${c.pt.periodKey}: #${c.pt.rank}, Yi ${formatDecimal4(c.pt.yi)}, Tarif ${formatRupiah(c.pt.roomRateIdr)}`}
                        </title>
                      </g>
                    ))}
                    {lastCoord && lastPt && (
                      <text
                        x={lastCoord.x + 12}
                        y={lastCoord.y + 3.5}
                        fontSize="10.5"
                        fontWeight="700"
                        fill={color}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {series.hotelCode} ({metricMode === 'rank' ? `#${lastPt.rank}` : formatDecimal4(lastPt.yi)})
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      ) : (
        <div className="border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-4 py-3 text-xs text-[var(--ink-secondary)]">
          Saat ini baru tersedia 1 periode ({firstPeriodKey}). Tambahkan periode bulan lain di panel Admin untuk melihat grafik perubahan peringkat antar-bulan.
        </div>
      )}

      {/* Multi-period comparison table */}
      <div className="overflow-x-auto bg-[var(--surface-paper)]">
        <table className="w-full min-w-[680px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b-2 border-[var(--ink-primary)] bg-[var(--surface-muted)]/60 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
              <th className="px-4 py-2.5">Hotel</th>
              {periodSummaries.map((p) => (
                <th key={p.periodKey} className="num-tabular px-3 py-2.5 text-right">
                  {p.periodKey}
                  {p.periodKey === selectedPeriodKey ? ' (Aktif)' : ''}
                </th>
              ))}
              {multiPeriod && (
                <th className="px-4 py-2.5 text-right">
                  Tren ({firstPeriodKey} &rarr; {lastPeriodKey})
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {hotelTrends.map((trend) => {
              const firstPt = trend.points[0];
              const lastPt = trend.points[trend.points.length - 1];
              const delta = firstPt && lastPt ? firstPt.rank - lastPt.rank : 0;
              const isSelected = selectedHotelCode === trend.hotelCode;

              return (
                <tr
                  key={trend.hotelCode}
                  onClick={() => onSelectHotel?.(trend.hotelCode)}
                  className={`${
                    onSelectHotel ? 'cursor-pointer hover:bg-[var(--surface-canvas)]' : ''
                  } ${isSelected ? 'bg-[var(--brand-pine-soft)]/45' : ''}`}
                >
                  <td className="px-4 py-2.5">
                    <span className="num-tabular mr-1.5 rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--ink-primary)]">
                      {trend.hotelCode}
                    </span>
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {trend.hotelName}
                    </span>
                  </td>

                  {trend.points.map((pt) => (
                    <td key={pt.periodKey} className="num-tabular px-3 py-2.5 text-right">
                      <div className="font-bold text-[var(--ink-primary)]">
                        #{pt.rank}{' '}
                        <span
                          className={
                            pt.yi < 0
                              ? 'text-[var(--cost-terracotta)]'
                              : 'text-[var(--brand-pine)]'
                          }
                        >
                          ({pt.yi > 0 ? '+' : ''}
                          {formatDecimal4(pt.yi)})
                        </span>
                      </div>
                      <div className="text-[10px] text-[var(--ink-muted)]">
                        {formatRupiah(pt.roomRateIdr)} · {pt.reviewRating.toFixed(1).replace('.', ',')}
                      </div>
                    </td>
                  ))}

                  {multiPeriod && (
                    <td className="num-tabular px-4 py-2.5 text-right">
                      {delta > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[var(--brand-pine-border)] bg-[var(--brand-pine-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--brand-pine)]">
                          <ArrowUp className="h-3 w-3" aria-hidden="true" />
                          Naik +{delta}
                        </span>
                      ) : delta < 0 ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[var(--cost-terracotta-border)] bg-[var(--cost-terracotta-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--cost-terracotta)]">
                          <ArrowDown className="h-3 w-3" aria-hidden="true" />
                          Turun {delta}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                          <Minus className="h-3 w-3" aria-hidden="true" />
                          Stabil
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
