import { Heart, MapPin, Navigation, Star } from 'lucide-react';
import { formatRupiah } from '@shared/moora.ts';
import type { MooraHotelResult } from '@shared/types.ts';
import { useAppState } from '../context/AppStateContext.tsx';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber.ts';
import {
  buildPlainLanguageReasons,
  computeMatchPercent,
  estimateDriveMinutes,
  formatGateShort,
} from '../lib/hotelMatch.ts';
import { getHotelVisualProfile } from '../lib/hotelVisuals.ts';

interface HotelRankListProps {
  results: MooraHotelResult[];
  allGlobalResults: readonly MooraHotelResult[];
  selectedCode: string | null;
  hoveredCode?: string | null;
  savedCodes: readonly string[];
  onToggleSave: (code: string) => void;
  onHoverHotel?: (code: string | null) => void;
  onSelectHotel: (code: string) => void;
  onOpenDetail?: (code: string) => void;
  onClearSearch?: () => void;
}

function AnimatedMatchBadge({ value }: { value: number }) {
  const animated = useAnimatedNumber(value, 420);
  return (
    <span
      title="Skor kecocokan relatif berdasarkan prioritas Anda saat ini"
      className="num-tabular rounded-md bg-[var(--brand-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--brand-ink)]"
    >
      {Math.round(animated)}% Cocok
    </span>
  );
}

function AnimatedPrice({ value }: { value: number }) {
  const animated = useAnimatedNumber(value, 420);
  const rounded = Math.round(animated / 1000) * 1000;
  return (
    <div className="num-tabular text-base font-bold text-[var(--ink-primary)] sm:text-[17px]">
      {formatRupiah(Math.abs(animated - value) < 1500 ? value : rounded)}
    </div>
  );
}

export function HotelRankList({
  results,
  allGlobalResults,
  selectedCode,
  hoveredCode,
  savedCodes,
  onToggleSave,
  onHoverHotel,
  onSelectHotel,
  onOpenDetail,
  onClearSearch,
}: HotelRankListProps) {
  const { resetTravelerSession, traveler } = useAppState();
  const savedSet = new Set(savedCodes);

  if (results.length === 0) {
    return (
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-6 py-12 text-center shadow-[var(--shadow-card)]">
        <p className="text-base font-bold text-[var(--ink-primary)]">
          Belum ada hotel yang cocok dengan pencarian / filter ini
        </p>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--ink-secondary)]">
          Coba hapus kata kunci, naikkan batas tarif, ubah gerbang tol, atau kurangi fasilitas wajib.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {onClearSearch && (
            <button
              type="button"
              onClick={onClearSearch}
              className="min-h-11 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              Hapus kata kunci
            </button>
          )}
          <button
            type="button"
            onClick={resetTravelerSession}
            className="min-h-11 rounded-lg bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
          >
            Reset semua filter
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-3" aria-label="Daftar rekomendasi hotel Karawang">
      {results.map((item, idx) => {
        const isTop1 = item.rank === 1;
        const isSelected = selectedCode === item.hotel.code;
        const isHovered = hoveredCode === item.hotel.code && !isSelected;
        const isSaved = savedSet.has(item.hotel.code);
        const visual = getHotelVisualProfile(item.hotel);
        const matchPct = computeMatchPercent(item, allGlobalResults);
        const reasons = buildPlainLanguageReasons(
          item,
          results,
          traveler.filters.maxRateIdr,
        );
        const driveMins = estimateDriveMinutes(item.hotel.tollDistanceKm);
        const distLabel = item.hotel.tollDistanceKm.toFixed(1).replace('.', ',');
        const ratingLabel = item.hotel.reviewRating.toFixed(1).replace('.', ',');

        return (
          <article
            key={item.hotel.code}
            onClick={() => onSelectHotel(item.hotel.code)}
            onMouseEnter={onHoverHotel ? () => onHoverHotel(item.hotel.code) : undefined}
            onMouseLeave={onHoverHotel ? () => onHoverHotel(null) : undefined}
            style={idx < 6 ? { animationDelay: `${idx * 45}ms` } : undefined}
            className={`card-enter group cursor-pointer rounded-xl border bg-[var(--bg-card)] p-3.5 transition-[border-color,box-shadow,transform] duration-200 sm:p-4 ${
              isSelected
                ? 'border-[var(--brand-bright)] ring-2 ring-[var(--brand-soft)] shadow-[var(--shadow-card-hover)]'
                : isHovered
                  ? 'border-[var(--brand-border)] bg-[#f0f9ff]/40 shadow-[var(--shadow-card-hover)]'
                  : 'border-[var(--border-hairline)] shadow-[var(--shadow-card)] hover:border-[var(--brand-border)] hover:shadow-[var(--shadow-card-hover)]'
            }`}
          >
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[136px_1fr_auto] sm:items-center sm:gap-4">
              {/* Thumbnail with smooth hover zoom & Save heart */}
              <div className="relative overflow-hidden rounded-lg bg-[var(--bg-subtle)]">
                <img
                  src={visual.src}
                  alt={visual.alt}
                  loading={isTop1 ? 'eager' : 'lazy'}
                  className="aspect-[16/10] w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.05] sm:aspect-[4/3] sm:h-[104px]"
                />
                <span
                  className={`num-tabular absolute left-2 top-2 rounded-md px-2 py-0.5 text-[11px] font-bold shadow-xs ${
                    isTop1
                      ? 'bg-[var(--brand)] text-white'
                      : 'bg-[var(--bg-card)]/95 text-[var(--ink-primary)]'
                  }`}
                >
                  #{item.rank}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSave(item.hotel.code);
                  }}
                  aria-label={
                    isSaved
                      ? `Hapus ${item.hotel.name} dari perbandingan`
                      : `Simpan ${item.hotel.name} untuk dibandingkan`
                  }
                  aria-pressed={isSaved}
                  title={isSaved ? 'Tersimpan untuk dibanding' : 'Simpan & bandingkan'}
                  className={`absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-xs transition-all duration-150 ${
                    isSaved
                      ? 'pop-in bg-[var(--cost)] text-white shadow-sm'
                      : 'bg-[#0f172a]/50 text-white hover:bg-[#0f172a]/75'
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {/* Info */}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  {isTop1 && (
                    <span className="rounded-md bg-[var(--brand-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-ink)]">
                      Pilihan Terbaik
                    </span>
                  )}
                  <span className="num-tabular inline-flex items-center gap-1 rounded-md bg-[var(--warm-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--warm-ink)]">
                    <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                    {item.hotel.starClass} · {ratingLabel}/5
                  </span>
                </div>

                <h3 className="mt-1.5 text-base font-bold leading-snug text-[var(--ink-primary)] transition-colors group-hover:text-[var(--brand-hover)] sm:text-[17px]">
                  {item.hotel.name}
                </h3>

                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                    {item.hotel.area}
                  </span>
                  <span className="num-tabular inline-flex items-center gap-1">
                    <Navigation className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                    {distLabel} km (±{driveMins} mnt) · {formatGateShort(item.hotel.nearestTollGate)}
                  </span>
                </div>

                {item.roomOption && item.roomOption.profile !== 'couple_2' && (
                  <p className="mt-1.5 text-[11px] font-medium text-[var(--brand-ink)]">
                    {item.roomOption.unitsRequired === 1 ? '1 unit' : '2 kamar'} ·{' '}
                    {item.roomOption.roomTypeName}
                  </p>
                )}

                {reasons.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {reasons.map((reason) => (
                      <span
                        key={reason}
                        className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]"
                      >
                        {reason}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Price & CTA */}
              <div className="flex items-center justify-between gap-3 border-t border-[var(--bg-subtle)] pt-3 sm:min-w-[138px] sm:flex-col sm:items-end sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0 sm:text-right">
                <AnimatedMatchBadge value={matchPct} />

                <div className="sm:mt-1">
                  <AnimatedPrice value={item.hotel.roomRateIdr} />
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    per malam
                  </div>
                </div>

                {onOpenDetail && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenDetail(item.hotel.code);
                    }}
                    className="min-h-10 rounded-lg bg-[var(--brand)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] sm:mt-1 sm:w-full"
                  >
                    Lihat Detail
                  </button>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
