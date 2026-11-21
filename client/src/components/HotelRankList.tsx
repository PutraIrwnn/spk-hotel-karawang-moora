import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ExternalLink,
  MapPin,
  Minus,
  Navigation,
  Star,
} from 'lucide-react';
import { formatDecimal4, formatRupiah } from '@shared/moora.ts';
import { CRITERIA_DEFINITIONS, FACILITY_CATALOG } from '@shared/rubric.ts';
import type { MooraHotelResult } from '@shared/types.ts';
import { useAppState } from '../context/AppStateContext.tsx';

function renderDeltaBadge(delta: number | null) {
  if (delta === null || delta === 0) {
    return (
      <span
        className="num-tabular inline-flex items-center gap-0.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-muted)]"
        title="Peringkat sama dengan bobot standar aktif"
      >
        <Minus className="h-3 w-3" aria-hidden="true" />
        Stabil
      </span>
    );
  }
  if (delta > 0) {
    return (
      <span
        className="num-tabular inline-flex items-center gap-0.5 rounded-full border border-[var(--brand-pine-border)] bg-[var(--brand-pine-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-pine)]"
        title={`Naik ${delta} peringkat dibanding bobot standar aktif`}
      >
        <ArrowUp className="h-3 w-3" aria-hidden="true" />
        +{delta}
      </span>
    );
  }
  return (
    <span
      className="num-tabular inline-flex items-center gap-0.5 rounded-full border border-[var(--cost-terracotta-border)] bg-[var(--cost-terracotta-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--cost-terracotta)]"
      title={`Turun ${Math.abs(delta)} peringkat dibanding bobot standar aktif`}
    >
      <ArrowDown className="h-3 w-3" aria-hidden="true" />
      {delta}
    </span>
  );
}

interface HotelRankListProps {
  results: MooraHotelResult[];
  selectedCode: string | null;
  onSelectHotel: (code: string) => void;
}

export function HotelRankList({
  results,
  selectedCode,
  onSelectHotel,
}: HotelRankListProps) {
  const { navigate, setFilters } = useAppState();
  const [expandedCodes, setExpandedCodes] = useState<Record<string, boolean>>({});

  const toggleExpanded = (code: string) => {
    setExpandedCodes((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  if (results.length === 0) {
    return (
      <section className="editorial-panel p-8 text-center">
        <p className="font-display text-lg font-semibold text-[var(--ink-primary)]">
          Tidak Ada Hotel yang Memenuhi Semua Filter
        </p>
        <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--ink-secondary)]">
          Kombinasi batas tarif, gerbang tol, kelas bintang, atau fasilitas wajib terlalu ketat untuk daftar hotel aktif saat ini.
        </p>
        <button
          type="button"
          onClick={() =>
            setFilters({
              maxRateIdr: null,
              requiredFacilities: [],
              tollGate: 'ALL',
              minStars: 0,
            })
          }
          className="mt-4 inline-flex items-center rounded-xl bg-[var(--brand-pine)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-pine-hover)]"
        >
          Hapus Semua Filter
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-3" aria-label="Daftar peringkat rekomendasi hotel">
      {results.map((item) => {
        const isTop1 = item.rank === 1;
        const isSelected = selectedCode === item.hotel.code;
        const isExpanded = Boolean(expandedCodes[item.hotel.code]);
        const facilitySet = new Set(item.hotel.facilities);

        return (
          <article
            key={item.hotel.code}
            className={`editorial-panel overflow-hidden transition-colors ${
              isSelected
                ? 'border-[var(--brand-pine)] ring-1 ring-[var(--brand-pine)]/35'
                : 'hover:border-[var(--border-strong)]'
            } ${isTop1 ? 'bg-gradient-to-br from-[#fcfbf7] to-[#f3f8f5]' : ''}`}
          >
            <div className="p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <button
                  type="button"
                  onClick={() => onSelectHotel(item.hotel.code)}
                  className="flex flex-1 items-start gap-3.5 text-left"
                >
                  <div
                    className={`num-tabular flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border text-center ${
                      isTop1
                        ? 'border-[var(--brand-pine)] bg-[var(--brand-pine)] text-white'
                        : item.rank <= 3
                          ? 'border-[var(--brand-pine-border)] bg-[var(--brand-pine-soft)] text-[var(--brand-pine)]'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    <span className="text-[10px] font-medium uppercase leading-none opacity-80">
                      Rank
                    </span>
                    <span className="text-base font-bold leading-tight">#{item.rank}</span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="num-tabular rounded-md bg-[var(--surface-muted)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                        {item.hotel.code}
                      </span>
                      <h3 className="font-display text-lg font-semibold leading-snug text-[var(--ink-primary)]">
                        {item.hotel.name}
                      </h3>
                      {isTop1 && (
                        <span className="rounded-full bg-[var(--brand-pine)] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          Rekomendasi Utama
                        </span>
                      )}
                      {item.isTie && (
                        <span className="rounded-full border border-amber-300 bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                          Seri Skor Y<sub>i</sub>
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-secondary)]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                        {item.hotel.area}
                      </span>
                      <span className="num-tabular inline-flex items-center gap-1">
                        <Navigation className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                        {item.hotel.tollDistanceKm.toFixed(1).replace('.', ',')} km ({item.hotel.nearestTollGate})
                      </span>
                      <span className="num-tabular inline-flex items-center gap-1 font-medium text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                        {item.hotel.reviewRating.toFixed(1).replace('.', ',')} · Bintang {item.hotel.starClass}
                      </span>
                    </div>
                  </div>
                </button>

                <div className="flex shrink-0 items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-2.5 sm:flex-col sm:items-end sm:justify-start sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                      Skor MOORA (Y<sub>i</sub>)
                    </div>
                    <div
                      className={`num-tabular font-display text-xl font-bold ${
                        item.yi < 0 ? 'text-[var(--cost-terracotta)]' : 'text-[var(--brand-pine)]'
                      }`}
                    >
                      {item.yi > 0 ? '+' : ''}
                      {formatDecimal4(item.yi)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="num-tabular text-xs font-semibold text-[var(--ink-primary)]">
                      {formatRupiah(item.hotel.roomRateIdr)}
                    </span>
                    {renderDeltaBadge(item.deltaVsDefault)}
                  </div>
                </div>
              </div>

              {/* Action / Progressive Disclosure Footer */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)]/80 pt-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                  <span className="num-tabular rounded-md bg-[var(--surface-canvas)] px-2 py-0.5 font-medium text-[var(--ink-secondary)] border border-[var(--border-hairline)]">
                    Indeks Fasilitas: {item.facilityIndex}/100
                  </span>
                  <span>·</span>
                  <span>
                    Matriks X: [{item.matrixX.join(', ')}]
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => toggleExpanded(item.hotel.code)}
                  aria-expanded={isExpanded}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--brand-pine)] hover:text-[var(--brand-pine-hover)]"
                >
                  <span>{isExpanded ? 'Tutup Rincian Skor' : 'Rincian Skor & Fasilitas'}</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {/* Accordion Body */}
              <div className="accordion-content" data-open={isExpanded}>
                <div className="accordion-inner">
                  <div className="mt-3.5 space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--ink-secondary)]">
                      <span>
                        <strong>Alamat:</strong> {item.hotel.address}
                      </span>
                      <span className="num-tabular text-[11px] text-[var(--ink-muted)]">
                        Observasi data: {item.hotel.dataObservedAt}
                        {item.hotel.paperAlias ? ` · Alias artikel: ${item.hotel.paperAlias}` : ''}
                      </span>
                    </div>

                    {/* Mini MOORA Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[460px] text-left text-[11px]">
                        <thead>
                          <tr className="border-b border-[var(--border-hairline)] text-[var(--ink-muted)]">
                            <th className="py-1.5 pr-2 font-semibold">Kriteria</th>
                            <th className="px-2 py-1.5 font-semibold">Jenis</th>
                            <th className="px-2 py-1.5 text-right font-semibold">Skala X</th>
                            <th className="px-2 py-1.5 text-right font-semibold">Normalisasi (r)</th>
                            <th className="pl-2 py-1.5 text-right font-semibold">Terbobot (v)</th>
                          </tr>
                        </thead>
                        <tbody className="num-tabular divide-y divide-[var(--border-hairline)]/60">
                          {CRITERIA_DEFINITIONS.map((crit, cIdx) => (
                            <tr key={crit.code}>
                              <td className="py-1.5 pr-2 font-medium text-[var(--ink-primary)]">
                                {crit.code} · {crit.travelerLabel}
                              </td>
                              <td className="px-2 py-1.5">
                                <span
                                  className={
                                    crit.attrType === 'cost'
                                      ? 'font-semibold text-[var(--cost-terracotta)]'
                                      : 'font-semibold text-[var(--brand-pine)]'
                                  }
                                >
                                  {crit.attrType === 'cost' ? 'Cost (-)' : 'Benefit (+)'}
                                </span>
                              </td>
                              <td className="px-2 py-1.5 text-right font-semibold">{item.matrixX[cIdx]}</td>
                              <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                                {formatDecimal4(item.normalizedX[cIdx]!)}
                              </td>
                              <td className="pl-2 py-1.5 text-right font-semibold text-[var(--ink-primary)]">
                                {crit.attrType === 'cost' ? '-' : '+'}
                                {formatDecimal4(item.weightedV[cIdx]!)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-[var(--border-strong)] bg-[var(--surface-paper)] font-semibold">
                            <td colSpan={2} className="py-1.5 text-[var(--ink-primary)]">
                              Y<sub>i</sub> = Max(Benefit) &minus; Min(Cost)
                            </td>
                            <td colSpan={3} className="num-tabular py-1.5 text-right text-[var(--brand-pine)]">
                              +{formatDecimal4(item.benefitSum)} &minus; {formatDecimal4(item.costSum)} ={' '}
                              {item.yi > 0 ? '+' : ''}
                              {formatDecimal4(item.yi)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    {/* Facilities */}
                    <div>
                      <span className="block text-[11px] font-semibold text-[var(--ink-secondary)]">
                        Ketersediaan Fasilitas ({item.hotel.facilities.length}/8 item)
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {FACILITY_CATALOG.map((fac) => {
                          const has = facilitySet.has(fac.key);
                          return (
                            <span
                              key={fac.key}
                              className={`rounded-md border px-2 py-0.5 text-[11px] ${
                                has
                                  ? 'border-[var(--brand-pine-border)] bg-[var(--brand-pine-soft)] font-medium text-[var(--brand-pine)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--surface-paper)] text-[var(--ink-muted)] line-through opacity-70'
                              }`}
                            >
                              {fac.label}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${item.hotel.latitude},${item.hotel.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline"
                      >
                        Buka di Google Maps
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        onClick={() => navigate('/audit')}
                        className="rounded-lg border border-[var(--brand-pine-border)] bg-[var(--surface-paper)] px-2.5 py-1 font-semibold text-[var(--brand-pine)] hover:bg-[var(--brand-pine-soft)]"
                      >
                        Buka Matriks Lengkap di Audit MOORA &rarr;
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}
