import { Check, Minus, Star, Trash2, X } from 'lucide-react';
import { formatRupiah } from '@shared/moora.ts';
import { FACILITY_CATALOG } from '@shared/rubric.ts';
import type { MooraHotelResult } from '@shared/types.ts';
import {
  computeMatchPercent,
  estimateDriveMinutes,
  formatGateShort,
} from '../lib/hotelMatch.ts';
import { getHotelVisualProfile } from '../lib/hotelVisuals.ts';
import { SlideOverDrawer } from './ui/SlideOverDrawer.tsx';

interface CompareHotelsDrawerProps {
  open: boolean;
  onClose: () => void;
  items: MooraHotelResult[];
  allGlobalResults: readonly MooraHotelResult[];
  onRemove: (code: string) => void;
  onClearAll: () => void;
  onOpenDetail: (code: string) => void;
}

export function CompareHotelsDrawer({
  open,
  onClose,
  items,
  allGlobalResults,
  onRemove,
  onClearAll,
  onOpenDetail,
}: CompareHotelsDrawerProps) {
  const lowestRate = items.length > 0 ? Math.min(...items.map((i) => i.hotel.roomRateIdr)) : 0;
  const highestRating = items.length > 0 ? Math.max(...items.map((i) => i.hotel.reviewRating)) : 0;
  const closestDist = items.length > 0 ? Math.min(...items.map((i) => i.hotel.tollDistanceKm)) : 0;

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      title="Bandingkan Hotel"
      subtitle={`Perbandingan berdampingan (${items.length}/3 hotel tersimpan)`}
      widthClass="max-w-3xl"
      footer={
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClearAll}
            disabled={items.length === 0}
            className="min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--cost)] hover:bg-[var(--cost-soft)] disabled:opacity-45"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Hapus semua
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-hover)]"
          >
            Selesai
          </button>
        </div>
      }
    >
      {items.length === 0 ? (
        <div className="py-12 text-center text-sm text-[var(--ink-secondary)]">
          Belum ada hotel yang disimpan. Klik ikon hati pada kartu hotel untuk membandingkan hingga 3 pilihan sekaligus.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] border-separate border-spacing-x-2 border-spacing-y-0 text-xs">
            <thead>
              <tr>
                <th className="w-28 pb-3 text-left align-bottom text-[11px] font-semibold text-[var(--ink-muted)]">
                  Kriteria
                </th>
                {items.map((item) => {
                  const visual = getHotelVisualProfile(item.hotel);
                  const pct = computeMatchPercent(item, allGlobalResults);
                  return (
                    <th key={item.hotel.code} className="pb-3 text-left align-top">
                      <div className="relative overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                        <img
                          src={visual.src}
                          alt={visual.alt}
                          className="aspect-[16/10] w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => onRemove(item.hotel.code)}
                          aria-label={`Hapus ${item.hotel.name}`}
                          className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0f172a]/70 text-white hover:bg-[#0f172a]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <div className="p-2.5">
                          <span className="num-tabular inline-block rounded bg-[var(--brand-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--brand-ink)]">
                            #{item.rank} · {pct}% Cocok
                          </span>
                          <div className="mt-1 line-clamp-2 text-xs font-bold leading-snug text-[var(--ink-primary)]">
                            {item.hotel.name}
                          </div>
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              <tr>
                <td className="py-2.5 font-semibold text-[var(--ink-secondary)]">Tarif / malam</td>
                {items.map((item) => {
                  const isBest = items.length > 1 && item.hotel.roomRateIdr === lowestRate;
                  return (
                    <td key={item.hotel.code} className="num-tabular py-2.5">
                      <span
                        className={`font-bold ${isBest ? 'text-emerald-700' : 'text-[var(--ink-primary)]'}`}
                      >
                        {formatRupiah(item.hotel.roomRateIdr)}
                      </span>
                      {isBest && (
                        <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-700">
                          Termurah
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-2.5 font-semibold text-[var(--ink-secondary)]">Bintang &amp; rating</td>
                {items.map((item) => {
                  const isBest = items.length > 1 && item.hotel.reviewRating === highestRating;
                  return (
                    <td key={item.hotel.code} className="num-tabular py-2.5">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink-primary)]">
                        <Star className="h-3 w-3 fill-[var(--warm-accent)] text-[var(--warm-accent)]" />
                        {item.hotel.starClass} · {item.hotel.reviewRating.toFixed(1).replace('.', ',')}/5
                      </span>
                      {isBest && (
                        <span className="ml-1 rounded bg-[var(--warm-bg)] px-1.5 py-0.5 text-[9.5px] font-bold text-[var(--warm-ink)]">
                          Tertinggi
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-2.5 font-semibold text-[var(--ink-secondary)]">Jarak tol</td>
                {items.map((item) => {
                  const isBest = items.length > 1 && item.hotel.tollDistanceKm === closestDist;
                  return (
                    <td key={item.hotel.code} className="num-tabular py-2.5">
                      <div className={isBest ? 'font-bold text-[var(--brand)]' : 'font-medium text-[var(--ink-primary)]'}>
                        {item.hotel.tollDistanceKm.toFixed(1).replace('.', ',')} km (±
                        {estimateDriveMinutes(item.hotel.tollDistanceKm)} mnt)
                      </div>
                      <div className="text-[10.5px] text-[var(--ink-muted)]">
                        {formatGateShort(item.hotel.nearestTollGate)}
                      </div>
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-2.5 font-semibold text-[var(--ink-secondary)]">Fasilitas</td>
                {items.map((item) => (
                  <td key={item.hotel.code} className="num-tabular py-2.5 font-semibold text-[var(--ink-primary)]">
                    {item.hotel.facilities.length}/8 item
                  </td>
                ))}
              </tr>
              {FACILITY_CATALOG.map((fac) => (
                <tr key={fac.key}>
                  <td className="py-2 text-[var(--ink-secondary)]">{fac.label}</td>
                  {items.map((item) => {
                    const has = item.hotel.facilities.includes(fac.key);
                    return (
                      <td key={item.hotel.code} className="py-2">
                        {has ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" /> Ada
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[var(--ink-muted)]">
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" /> Tidak
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <td className="pt-3" />
                {items.map((item) => (
                  <td key={item.hotel.code} className="pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenDetail(item.hotel.code);
                      }}
                      className="min-h-9 w-full rounded-lg border border-[var(--brand-border)] bg-[var(--brand-soft)] px-3 py-1.5 text-[11px] font-bold text-[var(--brand-ink)] hover:bg-[#bae6fd]"
                    >
                      Lihat Detail
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </SlideOverDrawer>
  );
}
