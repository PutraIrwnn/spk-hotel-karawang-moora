import { AlertCircle, ArrowRightLeft, Award, Info } from 'lucide-react';
import { formatDecimal4, formatRupiah } from '@shared/moora.ts';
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
      {/* Editorial Intro Header */}
      <section className="editorial-panel overflow-hidden p-5 sm:p-7">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-pine-border)] bg-[var(--brand-pine-soft)] px-3 py-1 text-xs font-semibold text-[var(--brand-pine)]">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              Pendukung Keputusan Wisatawan &amp; Pelaku Bisnis Karawang
            </span>
            <h1 className="hero-title mt-3 text-[var(--ink-primary)]">
              Temukan Hotel Karawang Terbaik Sesuai Prioritas Anda
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
              Bandingkan tarif kamar, jarak ke Gerbang Tol Karawang Barat &amp; Timur, rating ulasan, kelengkapan fasilitas, dan kelas bintang secara objektif menggunakan normalisasi vektor metode <strong>MOORA</strong>.
            </p>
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

              <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5 text-xs">
                <span className="num-tabular text-[var(--ink-muted)]">
                  Menampilkan <strong>{travelerEvaluation.filteredCount}</strong> dari{' '}
                  {travelerEvaluation.totalActiveHotels} hotel aktif
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/audit')}
                  className="font-semibold text-[var(--brand-pine)] hover:underline"
                >
                  Inspeksi Matriks &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <PriorityControls />
        </div>

        <div className="space-y-5 lg:col-span-7">
          {/* Subset fallback alert */}
          {travelerEvaluation.fallbackReason && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-[var(--accent-amber-soft)] px-4 py-3 text-xs text-amber-950"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <div>
                <p className="font-semibold">Fallback Otomatis ke Normalisasi Global</p>
                <p className="mt-0.5">{travelerEvaluation.fallbackReason}</p>
              </div>
            </div>
          )}

          {/* Rank Reversal warning when subset_renormalize flips order */}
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
