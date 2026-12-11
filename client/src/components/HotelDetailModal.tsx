import { useEffect, useRef } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  Minus,
  Navigation,
  Route,
  Star,
  Users,
  X,
} from 'lucide-react';
import { formatDecimal4, formatRupiah } from '@shared/moora.ts';
import { GUEST_OCCUPANCY_OPTIONS, resolveAllHotelRoomOptions } from '@shared/roomCatalog.ts';
import { FACILITY_CATALOG } from '@shared/rubric.ts';
import type { MooraHotelResult } from '@shared/types.ts';
import { buildHotelDossier } from '../lib/hotelDossier.ts';
import { getHotelVisualProfile } from '../lib/hotelVisuals.ts';
import { HotelRouteMap } from './HotelRouteMap.tsx';

interface HotelDetailModalProps {
  item: MooraHotelResult | null;
  allVisibleResults: MooraHotelResult[];
  onClose: () => void;
  onSelectHotelCode: (code: string) => void;
  onOpenAudit: () => void;
}

export function HotelDetailModal({
  item,
  allVisibleResults,
  onClose,
  onSelectHotelCode,
  onOpenAudit,
}: HotelDetailModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const isOpen = item !== null;

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [isOpen]);

  if (!item) return null;

  const visual = getHotelVisualProfile(item.hotel);
  const dossier = buildHotelDossier(item);
  const baseHotelForRooms = item.roomOption
    ? { ...item.hotel, roomRateIdr: item.roomOption.baseStandardRateIdr }
    : item.hotel;
  const roomOptions = resolveAllHotelRoomOptions(baseHotelForRooms);
  const activeGuestProfile = item.roomOption?.profile ?? 'couple_2';
  const activeRoomOption = roomOptions[activeGuestProfile];
  const facilitySet = new Set(item.hotel.facilities);
  const currentIndex = allVisibleResults.findIndex((r) => r.hotel.code === item.hotel.code);
  const prevItem = currentIndex > 0 ? allVisibleResults[currentIndex - 1] ?? null : null;
  const nextItem =
    currentIndex >= 0 && currentIndex < allVisibleResults.length - 1
      ? allVisibleResults[currentIndex + 1] ?? null
      : null;

  const maxComponentSum = Math.max(0.05, item.benefitSum, item.costSum);
  const benefitPct = Math.min(100, Math.round((item.benefitSum / maxComponentSum) * 100));
  const costPct = Math.min(100, Math.round((item.costSum / maxComponentSum) * 100));
  const rankLabel = String(item.rank).padStart(2, '0');
  const distText = item.hotel.tollDistanceKm.toFixed(1).replace('.', ',');
  const ratingText = item.hotel.reviewRating.toFixed(1).replace('.', ',');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F1A16]/60 p-0 sm:items-center sm:p-4 lg:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hotel-detail-modal-title"
        className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-xl border border-[var(--border-strong)] border-t-4 border-t-[var(--ink-primary)] bg-[var(--surface-paper)] shadow-2xl sm:max-h-[90dvh] sm:rounded-md"
      >
        {/* Sticky Modal Header */}
        <header className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-4 py-3.5 sm:px-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="num-tabular rounded bg-[var(--brand-pine)] px-2 py-0.5 text-xs font-bold text-white">
                #{rankLabel}
              </span>
              <span className="num-tabular rounded border border-[var(--border-strong)] bg-[var(--surface-paper)] px-1.5 py-0.5 text-xs font-bold text-[var(--ink-primary)]">
                {item.hotel.code}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-amber-ink)]">
                <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                Bintang {item.hotel.starClass}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-[var(--ink-secondary)]">
                <MapPin className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                {item.hotel.area}
              </span>
            </div>
            <h2
              id="hotel-detail-modal-title"
              className="font-display mt-1.5 text-xl font-bold leading-snug text-[var(--ink-primary)] sm:text-2xl"
            >
              {item.hotel.name}
            </h2>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup detail hotel"
            className="min-h-11 min-w-11 inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-muted)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Tutup</span>
          </button>
        </header>

        {/* Scrollable Two-Column Dossier Body */}
        <div className="editorial-scroll flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Photo, KPI Summary, Criteria Breakdown & Decision Factors */}
            <div className="min-w-0 space-y-5 lg:col-span-5">
              <figure>
                <img
                  src={visual.src}
                  alt={visual.alt}
                  className="aspect-[16/10] w-full rounded border border-[var(--border-hairline)] bg-[var(--surface-canvas)] object-cover object-center"
                />
                <figcaption className="mt-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                  {visual.label}
                </figcaption>
              </figure>

              {/* 2x2 Key Metrics */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3">
                  <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    Tarif Kamar (C1)
                  </div>
                  <div className="num-tabular mt-0.5 text-sm font-bold text-[var(--ink-primary)]">
                    {formatRupiah(item.hotel.roomRateIdr)}
                  </div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">per malam</div>
                </div>

                <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3">
                  <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    Akses Tol (C2)
                  </div>
                  <div className="num-tabular mt-0.5 text-sm font-bold text-[var(--ink-primary)]">
                    {distText} km
                  </div>
                  <div className="truncate text-[11px] text-[var(--ink-secondary)]">
                    {item.hotel.nearestTollGate}
                  </div>
                </div>

                <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3">
                  <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                    Rating Ulasan (C3)
                  </div>
                  <div className="num-tabular mt-0.5 text-sm font-bold text-[var(--accent-amber-ink)]">
                    {ratingText} / 5,0
                  </div>
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    {dossier.ratingCategory}
                  </div>
                </div>

                <div className="rounded-md border border-[var(--brand-pine-border)] bg-[var(--brand-pine-soft)]/55 p-3">
                  <div className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                    Nilai Optimasi Y<sub>i</sub>
                  </div>
                  <div
                    className={`num-tabular font-display mt-0.5 text-base font-bold ${
                      item.yi < 0 ? 'text-[var(--cost-terracotta)]' : 'text-[var(--brand-pine)]'
                    }`}
                  >
                    {item.yi > 0 ? '+' : ''}
                    {formatDecimal4(item.yi)}
                  </div>
                  <div className="num-tabular text-[11px] font-medium text-[var(--ink-secondary)]">
                    Peringkat #{item.rank} dari {allVisibleResults.length}
                  </div>
                </div>
              </div>

              {/* Rincian Kriteria & Skala Rubrik C1-C5 */}
              <section className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3.5">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
                    Rincian Kriteria &amp; Skala Rubrik (C1-C5)
                  </h3>
                  <span className="num-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
                    X: [{item.matrixX.join(', ')}]
                  </span>
                </div>

                <div className="divide-y divide-[var(--border-hairline)]/70">
                  {dossier.criteriaBreakdown.map((crit) => (
                    <div
                      key={crit.code}
                      className="flex items-start justify-between gap-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="num-tabular font-bold text-[var(--ink-primary)]">
                            {crit.code}
                          </span>
                          <span className="font-semibold text-[var(--ink-primary)]">
                            {crit.label}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              crit.attrType === 'cost'
                                ? 'bg-[var(--cost-terracotta-soft)] text-[var(--cost-terracotta)]'
                                : 'bg-[var(--brand-pine-soft)] text-[var(--brand-pine)]'
                            }`}
                          >
                            {crit.attrType === 'cost' ? 'Cost (-)' : 'Benefit (+)'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                          {crit.rawDisplay} &middot; {crit.categoryLabel} (Skala {crit.scaleValue}/5)
                        </p>
                      </div>

                      <div className="num-tabular shrink-0 text-right">
                        <div
                          className={`text-xs font-bold ${
                            crit.attrType === 'cost'
                              ? 'text-[var(--cost-terracotta)]'
                              : 'text-[var(--brand-pine)]'
                          }`}
                        >
                          {crit.attrType === 'cost' ? '-' : '+'}
                          {formatDecimal4(crit.weightedV)}
                        </div>
                        <div className="text-[10px] text-[var(--ink-muted)]">
                          r: {formatDecimal4(crit.normalizedX)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-2.5 space-y-1.5 border-t border-dashed border-[var(--border-strong)] pt-2.5 text-[11px]">
                  <div className="flex items-center gap-2">
                    <span className="w-20 shrink-0 font-semibold text-[var(--brand-pine)]">
                      Benefit (+):
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-xs bg-[var(--surface-inset)]">
                      <div
                        className="h-full bg-[var(--brand-pine)]"
                        style={{ width: `${benefitPct}%` }}
                      />
                    </div>
                    <span className="num-tabular w-16 text-right font-bold text-[var(--brand-pine)]">
                      +{formatDecimal4(item.benefitSum)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-20 shrink-0 font-semibold text-[var(--cost-terracotta)]">
                      Cost (-):
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-xs bg-[var(--surface-inset)]">
                      <div
                        className="h-full bg-[var(--cost-terracotta)]"
                        style={{ width: `${costPct}%` }}
                      />
                    </div>
                    <span className="num-tabular w-16 text-right font-bold text-[var(--cost-terracotta)]">
                      -{formatDecimal4(item.costSum)}
                    </span>
                  </div>
                </div>
              </section>

              {/* Faktor Pendukung Keputusan */}
              <section className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3.5 text-xs">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
                  Faktor Pendukung Keputusan
                </h3>
                <ul className="mt-2 space-y-2 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                  <li>
                    <strong className="text-[var(--brand-pine)]">Kontribusi Benefit Tertinggi:</strong>{' '}
                    {dossier.strongestBenefit.code} ({dossier.strongestBenefit.label}) menyumbang{' '}
                    <span className="num-tabular font-semibold text-[var(--ink-primary)]">
                      +{formatDecimal4(dossier.strongestBenefit.weightedV)}
                    </span>{' '}
                    ({dossier.strongestBenefit.categoryLabel}, Skala {dossier.strongestBenefit.scaleValue}/5).
                  </li>
                  <li>
                    <strong className="text-[var(--cost-terracotta)]">Beban Cost Terbesar:</strong>{' '}
                    {dossier.heaviestCost.code} ({dossier.heaviestCost.label}) menyumbang{' '}
                    <span className="num-tabular font-semibold text-[var(--ink-primary)]">
                      -{formatDecimal4(dossier.heaviestCost.weightedV)}
                    </span>{' '}
                    ({dossier.heaviestCost.categoryLabel}, Skala {dossier.heaviestCost.scaleValue}/5).
                  </li>
                  <li>
                    <strong className="text-[var(--ink-primary)]">Dukungan Fasilitas (C4):</strong>{' '}
                    {dossier.facilityStrengthNote}
                  </li>
                  <li className="border-t border-[var(--border-hairline)] pt-1.5 text-[var(--ink-muted)]">
                    Sumber data: Skor ulasan {ratingText}/5,0 dan atribut hotel dihimpun dari
                    observasi Google Maps serta OTA periode{' '}
                    <span className="num-tabular font-semibold">{item.hotel.dataObservedAt}</span>
                    {item.hotel.paperAlias ? ` (alias artikel: ${item.hotel.paperAlias})` : ''}.
                  </li>
                </ul>
              </section>
            </div>

            {/* Right Column: Route Map, Toll Access Justification & 8-Item Facility Grid */}
            <div className="min-w-0 space-y-5 lg:col-span-7">
              <section className="space-y-3">
                <HotelRouteMap item={item} route={dossier.route} />

                <div className="rounded-md border border-[var(--brand-pine-border)] bg-[var(--brand-pine-soft)]/45 p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-[var(--brand-pine)]">
                    <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Mengapa Akses Tol Hotel Ini Bernilai Skala {item.matrixX[1]}/5?</span>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-[var(--ink-primary)]">
                    {dossier.route.accessReason}
                  </p>
                  <p className="mt-1.5 text-[11px] text-[var(--ink-secondary)]">
                    <strong>Alamat lengkap:</strong> {item.hotel.address}
                  </p>
                </div>

                <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
                    <Route className="h-3.5 w-3.5 text-[var(--brand-pine)]" aria-hidden="true" />
                    <span>Tahapan Rute Koridor</span>
                  </div>
                  <ol className="mt-2.5 space-y-2.5">
                    {dossier.route.routeSteps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs">
                        <span className="num-tabular mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--brand-pine)] text-[11px] font-bold text-white">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--ink-primary)]">{step.label}</div>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                            {step.detail}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-2.5 border-t border-[var(--border-hairline)] pt-2 text-[11px] text-[var(--ink-muted)]">
                    Estimasi waktu tempuh ±{dossier.route.estimatedMinutes} menit dihitung dari
                    jarak {distText} km dengan asumsi kecepatan koridor rata-rata 22 km/jam.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href={dossier.route.directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-11 inline-flex items-center justify-center gap-2 rounded-md bg-[var(--brand-pine)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-pine-hover)]"
                  >
                    <span>Buka Garis Rute di Google Maps</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <a
                    href={dossier.route.placeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-11 inline-flex items-center justify-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-muted)]"
                  >
                    <span>Lihat Titik Lokasi</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </section>

              {/* Opsi Tipe Kamar, Kapasitas Tamu & Kebijakan Anak */}
              <section className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
                  <div className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-[var(--brand-pine)]" aria-hidden="true" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
                      Opsi Kapasitas Kamar &amp; Kebijakan Anak
                    </h3>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                      activeRoomOption.kidFriendly
                        ? 'bg-[var(--brand-pine-soft)] text-[var(--brand-pine)] border border-[var(--brand-pine-border)]'
                        : 'bg-[var(--cost-terracotta-soft)] text-[var(--cost-terracotta)] border border-[var(--cost-terracotta-border)]'
                    }`}
                  >
                    {activeRoomOption.kidFriendly ? 'Ramah Anak' : 'Compact / Tanpa Kolam Anak'}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  <strong className="text-[var(--ink-primary)]">Kebijakan &amp; catatan kamar:</strong>{' '}
                  {activeRoomOption.kidPolicyNote}
                </p>

                <div className="mt-3 divide-y divide-[var(--border-hairline)] rounded border border-[var(--border-hairline)] bg-[var(--surface-paper)]">
                  {GUEST_OCCUPANCY_OPTIONS.map((opt) => {
                    const rowOpt = roomOptions[opt.id];
                    const isSelected = activeGuestProfile === opt.id;
                    return (
                      <div
                        key={opt.id}
                        className={`flex flex-col gap-1 px-3 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between ${
                          isSelected ? 'bg-[var(--brand-pine-soft)]/55' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[var(--ink-primary)]">
                              {opt.shortLabel}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                rowOpt.unitsRequired === 1
                                  ? 'bg-[var(--surface-muted)] text-[var(--brand-pine)]'
                                  : 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber-ink)]'
                              }`}
                            >
                              {rowOpt.unitsRequired === 1 ? '1 Unit' : '2 Kamar'}
                            </span>
                            {isSelected && (
                              <span className="rounded bg-[var(--brand-pine)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                Aktif
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                            {rowOpt.roomTypeName} · {rowOpt.maxCapacityLabel}
                          </p>
                        </div>

                        <div className="num-tabular shrink-0 text-left sm:text-right">
                          <div className="font-bold text-[var(--ink-primary)]">
                            {formatRupiah(rowOpt.effectiveRateIdr)}
                          </div>
                          <div className="text-[10px] text-[var(--ink-muted)]">per malam</div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-2 text-[11px] text-[var(--ink-muted)]">
                  Referensi tipe kamar &amp; tarif acuan: {activeRoomOption.sourceLabel} (tarif riil
                  bersifat dinamis mengikuti tanggal menginap).
                </p>
              </section>

              {/* Detail 8 Indikator Fasilitas & Pendukung (C4) */}
              <section className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
                    Detail 8 Indikator Fasilitas &amp; Pendukung (C4)
                  </h3>
                  <span className="num-tabular text-xs font-bold text-[var(--brand-pine)]">
                    {item.hotel.facilities.length}/8 Tersedia &middot; Indeks {item.facilityIndex}/100
                    (Skala {item.matrixX[3]}/5)
                  </span>
                </div>

                <div
                  className="mt-2 h-2.5 w-full overflow-hidden rounded-xs bg-[var(--surface-inset)]"
                  role="progressbar"
                  aria-valuenow={item.facilityIndex}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Indeks kelengkapan fasilitas ${item.facilityIndex} dari 100`}
                >
                  <div
                    className="h-full bg-[var(--brand-pine)]"
                    style={{ width: `${Math.min(100, item.facilityIndex)}%` }}
                  />
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {FACILITY_CATALOG.map((fac) => {
                    const has = facilitySet.has(fac.key);
                    return (
                      <div
                        key={fac.key}
                        className={`rounded-md border p-2.5 text-xs ${
                          has
                            ? 'border-[var(--brand-pine-border)] bg-[var(--brand-pine-soft)]/55'
                            : 'border-[var(--border-hairline)] bg-[var(--surface-paper)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                              has ? 'text-[var(--brand-pine)]' : 'text-[var(--ink-secondary)]'
                            }`}
                          >
                            {has ? (
                              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            )}
                            {has ? 'Tersedia' : 'Tidak tersedia'}
                          </span>
                          <span className="num-tabular rounded bg-[var(--surface-paper)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--ink-primary)] border border-[var(--border-hairline)]">
                            +{fac.points} poin
                          </span>
                        </div>
                        <div className="mt-1 font-semibold text-[var(--ink-primary)]">
                          {fac.label}
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
                          {fac.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        </div>

        {/* Sticky Modal Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!prevItem}
              onClick={() => {
                if (prevItem) onSelectHotelCode(prevItem.hotel.code);
              }}
              className="min-h-11 inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Hotel Sebelumnya</span>
            </button>
            <button
              type="button"
              disabled={!nextItem}
              onClick={() => {
                if (nextItem) onSelectHotelCode(nextItem.hotel.code);
              }}
              className="min-h-11 inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span>Hotel Berikutnya</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAudit();
            }}
            className="min-h-11 rounded-md border border-[var(--brand-pine-border)] bg-[var(--surface-paper)] px-3.5 py-2 text-xs font-semibold text-[var(--brand-pine)] transition-colors hover:bg-[var(--brand-pine-soft)]"
          >
            Buka Audit MOORA
          </button>
        </footer>
      </div>
    </div>
  );
}
