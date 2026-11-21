import { AlertCircle, ArrowRightLeft, Info } from 'lucide-react';
import { formatDecimal4, formatRupiah } from '@shared/moora.ts';
import { CRITERIA_DEFINITIONS } from '@shared/rubric.ts';
import { DivergingYiChart } from '../components/DivergingYiChart.tsx';
import { HotelRankList } from '../components/HotelRankList.tsx';
import { KarawangCorridorMap } from '../components/KarawangCorridorMap.tsx';
import { PriorityControls } from '../components/PriorityControls.tsx';
import { useAppState } from '../context/AppStateContext.tsx';

export function TravelerPage() {
  const {
    traveler,
    travelerEvaluation,
    setSelectedHotelCode,
    navigate,
  } = useAppState();

  if (!travelerEvaluation) {
    return null;
  }

  const topWinner = travelerEvaluation.visibleResults[0] ?? null;

  return (
    <div className="space-y-6">
      <section className="editorial-panel overflow-hidden p-5 sm:p-7">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-8">
            <h1 className="hero-title text-[var(--ink-primary)]">
              Temukan Hotel Karawang Terbaik Sesuai Prioritas Anda
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
              Bandingkan tarif kamar, jarak ke Gerbang Tol Karawang Barat &amp; Timur, rating ulasan, kelengkapan fasilitas, dan kelas bintang secara objektif menggunakan normalisasi vektor metode <strong>MOORA</strong>.
            </p>

            {/* Live 100% Criterion Allocation Strip */}
            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[var(--ink-secondary)]">
                <span>Proporsi Bobot Aktif (100%)</span>
                <span className="num-tabular text-[var(--ink-muted)]">
                  Cost (C1–C2) vs Benefit (C3–C5)
                </span>
              </div>
              <div
                className="flex h-3 w-full overflow-hidden rounded border border-[var(--border-hairline)] bg-[var(--surface-muted)]"
                role="img"
                aria-label={`Komposisi bobot saat ini: ${CRITERIA_DEFINITIONS.map((c, i) => `${c.code} ${travelerEvaluation.integerPcts[i]}%`).join(', ')}`}
              >
                {CRITERIA_DEFINITIONS.map((crit, idx) => {
                  const pct = travelerEvaluation.integerPcts[idx] ?? 0;
                  if (pct <= 0) return null;
                  const isCost = crit.attrType === 'cost';
                  const bg = isCost
                    ? idx === 0
                      ? '#8C2D14'
                      : '#B85A3F'
                    : idx === 2
                      ? '#2E6B53'
                      : idx === 3
                        ? '#184D39'
                        : '#497F69';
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
                  <span key={crit.code} className="inline-flex items-center gap-1">
                    <strong
                      className={
                        crit.attrType === 'cost'
                          ? 'text-[var(--cost-terracotta)]'
                          : 'text-[var(--brand-pine)]'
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

          <div className="lg:col-span-4">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-4">
              {topWinner ? (
                <>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    Peringkat #1 Saat Ini
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="font-display text-lg font-bold text-[var(--ink-primary)]">
                      {topWinner.hotel.name}
                    </span>
                    <span className="num-tabular text-sm font-bold text-[var(--brand-pine)]">
                      Y<sub>1</sub>: +{formatDecimal4(topWinner.yi)}
                    </span>
                  </div>
                  <div className="num-tabular mt-1 text-xs text-[var(--ink-secondary)]">
                    {formatRupiah(topWinner.hotel.roomRateIdr)} ·{' '}
                    {topWinner.hotel.tollDistanceKm.toFixed(1).replace('.', ',')} km ({topWinner.hotel.nearestTollGate})
                  </div>
                </>
              ) : (
                <div className="text-xs text-[var(--ink-secondary)]">
                  Tidak ada hotel yang memenuhi filter aktif.
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5 text-xs">
                <span className="num-tabular text-[var(--ink-muted)]">
                  Menampilkan <strong>{travelerEvaluation.filteredCount}</strong> dari{' '}
                  {travelerEvaluation.totalActiveHotels} hotel aktif
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/audit')}
                  className="min-h-11 rounded-lg px-2.5 py-2 font-semibold text-[var(--brand-pine)] hover:bg-[var(--brand-pine-soft)]/70"
                >
                  Inspeksi Matriks
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <PriorityControls />
        </div>

        <div className="space-y-5 lg:col-span-7">
          {travelerEvaluation.fallbackReason && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] px-4 py-3 text-xs text-[var(--accent-amber-ink)]"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Fallback Otomatis ke Normalisasi Global</p>
                <p className="mt-0.5">{travelerEvaluation.fallbackReason}</p>
              </div>
            </div>
          )}

          {travelerEvaluation.rankReversalDetected && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--cost-terracotta-border)] bg-[var(--cost-terracotta-soft)] px-4 py-3 text-xs text-[#612110]"
            >
              <ArrowRightLeft className="mt-0.5 h-4 w-4 shrink-0 text-[var(--cost-terracotta)]" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  Terdeteksi Pembalikan Peringkat (Rank Reversal) pada Mode Subset
                </p>
                <p className="mt-0.5">
                  Karena pembagi vektor dihitung ulang hanya dari {travelerEvaluation.filteredCount} hotel terfilter, urutan relatif berubah dibanding peringkat global:{' '}
                  {travelerEvaluation.rankReversals
                    .slice(0, 3)
                    .map(
                      (pair) =>
                        `${pair.higherInSubset} vs ${pair.lowerInSubset} (subset #${pair.subsetRanks[0]}/#${pair.subsetRanks[1]} vs global #${pair.globalRanks[0]}/#${pair.globalRanks[1]})`,
                    )
                    .join('; ')}
                  .
                </p>
              </div>
            </div>
          )}

          {travelerEvaluation.modeUsed === 'subset_renormalize' &&
            !travelerEvaluation.rankReversalDetected &&
            !travelerEvaluation.fallbackReason && (
              <div className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-paper)] px-4 py-2.5 text-xs text-[var(--ink-secondary)]">
                <AlertCircle className="h-4 w-4 text-[var(--brand-pine)]" aria-hidden="true" />
                <span>
                  Mode hitung ulang subset aktif pada {travelerEvaluation.filteredCount} hotel terfilter; urutan relatif konsisten dengan peringkat global.
                </span>
              </div>
            )}

          <HotelRankList
            results={travelerEvaluation.visibleResults}
            selectedCode={traveler.selectedHotelCode}
            onSelectHotel={(code) => setSelectedHotelCode(code)}
          />

          {travelerEvaluation.visibleResults.length > 0 && (
            <>
              <KarawangCorridorMap
                results={travelerEvaluation.visibleResults}
                selectedCode={traveler.selectedHotelCode}
                onSelectHotel={(code) => setSelectedHotelCode(code)}
              />

              <DivergingYiChart
                results={travelerEvaluation.visibleResults}
                selectedCode={traveler.selectedHotelCode}
                onSelectHotel={(code) => setSelectedHotelCode(code)}
                title="Perbandingan Visual Skor MOORA (Yi) Hotel Terpilih"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
