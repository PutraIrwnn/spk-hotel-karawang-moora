import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Heart,
  Images,
  Instagram,
  Mail,
  MapPin,
  Maximize2,
  MessageCircle,
  Minus,
  Navigation,
  Phone,
  Route,
  Share2,
  Star,
  Users,
  X,
} from 'lucide-react';
import { formatDecimal4, formatRupiah } from '@shared/moora.ts';
import { GUEST_OCCUPANCY_OPTIONS, resolveAllHotelRoomOptions } from '@shared/roomCatalog.ts';
import { FACILITY_CATALOG } from '@shared/rubric.ts';
import type { MooraHotelResult } from '@shared/types.ts';
import {
  getGooglePhotosSearchUrl,
  getGoogleReviewsUrl,
  getHotelContactInfo,
} from '../lib/hotelContacts.ts';
import { buildHotelDossier } from '../lib/hotelDossier.ts';
import { computeMatchPercent } from '../lib/hotelMatch.ts';
import { getHotelTravelTips } from '../lib/hotelTravelInfo.ts';
import { getHotelGallery } from '../lib/hotelVisuals.ts';
import { HotelRouteMap } from './HotelRouteMap.tsx';

interface HotelDetailModalProps {
  item: MooraHotelResult | null;
  allVisibleResults: MooraHotelResult[];
  allGlobalResults?: readonly MooraHotelResult[];
  isSaved?: boolean;
  onToggleSave?: (code: string) => void;
  onShare?: (code: string) => void;
  onClose: () => void;
  onSelectHotelCode: (code: string) => void;
  onOpenAudit: (hotelCode?: string) => void;
}

export function HotelDetailModal({
  item,
  allVisibleResults,
  allGlobalResults,
  isSaved = false,
  onToggleSave,
  onShare,
  onClose,
  onSelectHotelCode,
  onOpenAudit,
}: HotelDetailModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [showTechBreakdown, setShowTechBreakdown] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const isOpen = item !== null;

  useEffect(() => {
    if (!isOpen) return;
    setShowTechBreakdown(false);
    setLightboxOpen(false);
    setSlideIdx(0);
    setCopiedKey(null);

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
        if (lightboxOpen) {
          setLightboxOpen(false);
        } else {
          onCloseRef.current();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [isOpen, item?.hotel.code, lightboxOpen]);

  if (!item) return null;

  const gallery = getHotelGallery(item.hotel);
  const activeSlide = gallery[slideIdx % gallery.length] ?? gallery[0]!;
  const hasMultipleSlides = gallery.length > 1;
  const dossier = buildHotelDossier(item);
  const contact = getHotelContactInfo(item.hotel);
  const travelTips = getHotelTravelTips(item.hotel);
  const googlePhotosUrl = getGooglePhotosSearchUrl(item.hotel);
  const googleReviewsUrl = getGoogleReviewsUrl(item.hotel);

  const matchPct = computeMatchPercent(item, allGlobalResults ?? allVisibleResults);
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

  const distText = item.hotel.tollDistanceKm.toFixed(1).replace('.', ',');
  const ratingText = item.hotel.reviewRating.toFixed(1).replace('.', ',');

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur));
      }, 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return createPortal(
    <>
      <div
        className="backdrop-enter fixed inset-0 z-50 flex items-end justify-center bg-[#0f172a]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 lg:p-6"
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
          className="modal-enter flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-floating)] sm:max-h-[90dvh] sm:rounded-2xl"
        >
          {/* Header */}
          <header className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-4 sm:px-6">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="num-tabular rounded-md bg-[var(--brand)] px-2 py-0.5 text-xs font-bold text-white">
                  #{item.rank}
                </span>
                <span className="num-tabular rounded-md bg-[var(--brand-soft)] px-2 py-0.5 text-xs font-bold text-[var(--brand-ink)]">
                  {matchPct}% Cocok
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--warm-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--warm-ink)]">
                  <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Bintang {item.hotel.starClass} · {ratingText}/5
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--ink-secondary)]">
                  <MapPin className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                  {item.hotel.area}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
                <h2
                  id="hotel-detail-modal-title"
                  className="text-xl font-bold leading-snug text-[var(--ink-primary)] sm:text-2xl"
                >
                  {item.hotel.name}
                </h2>
                {contact?.groupLabel && (
                  <span className="text-xs font-medium text-[var(--ink-muted)]">
                    · {contact.groupLabel}
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {onToggleSave && (
                <button
                  type="button"
                  onClick={() => onToggleSave(item.hotel.code)}
                  aria-label={isSaved ? 'Hapus dari simpanan' : 'Simpan untuk dibanding'}
                  aria-pressed={isSaved}
                  className={`min-h-10 min-w-10 inline-flex items-center justify-center rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    isSaved
                      ? 'border-[var(--cost-border)] bg-[var(--cost-soft)] text-[var(--cost)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
                </button>
              )}
              {onShare && (
                <button
                  type="button"
                  onClick={() => onShare(item.hotel.code)}
                  aria-label="Bagikan hotel ini"
                  className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Tutup detail hotel"
                className="min-h-10 min-w-10 inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Tutup</span>
              </button>
            </div>
          </header>

          {/* Body */}
          <div className="editorial-scroll flex-1 overflow-y-auto p-5 sm:p-6">
            {/* Hero Photo Carousel with Lightbox & Real Gallery Links */}
            <section className="mb-6 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
              <div className="relative aspect-[16/9] min-h-[220px] max-h-[380px] w-full overflow-hidden bg-[var(--bg-subtle)]">
                <img
                  key={activeSlide.src}
                  src={activeSlide.src}
                  alt={activeSlide.alt}
                  onClick={() => setLightboxOpen(true)}
                  className="backdrop-enter h-full w-full cursor-zoom-in object-cover object-center transition-transform duration-300 hover:scale-[1.02]"
                />
                <span className="absolute left-3 top-3 rounded-md bg-[#0f172a]/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                  {activeSlide.caption}
                  {hasMultipleSlides ? ` (${slideIdx + 1}/${gallery.length})` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-lg bg-[#0f172a]/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-[#0f172a]/90"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Perbesar Foto
                </button>

                {hasMultipleSlides && (
                  <>
                    <button
                      type="button"
                      onClick={() => setSlideIdx((i) => (i - 1 + gallery.length) % gallery.length)}
                      aria-label="Foto sebelumnya"
                      className="absolute left-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#0f172a]/65 text-white backdrop-blur-xs transition-colors hover:bg-[#0f172a]/90"
                    >
                      <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlideIdx((i) => (i + 1) % gallery.length)}
                      aria-label="Foto berikutnya"
                      className="absolute right-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#0f172a]/65 text-white backdrop-blur-xs transition-colors hover:bg-[#0f172a]/90"
                    >
                      <ChevronRight className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#0f172a]/55 px-2.5 py-1.5 backdrop-blur-xs">
                      {gallery.map((slide, idx) => (
                        <button
                          key={slide.src}
                          type="button"
                          onClick={() => setSlideIdx(idx)}
                          aria-label={`Lihat ${slide.caption}`}
                          className={`h-2 rounded-full transition-all ${
                            idx === slideIdx ? 'w-5 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <span className="text-[var(--ink-secondary)]">
                  Ingin lihat lebih banyak foto kamar, lobi, dan kolam renang asli?
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={googlePhotosUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--brand-border)] bg-[var(--brand-soft)] px-3 py-1.5 font-semibold text-[var(--brand-ink)] transition-colors hover:bg-[#bae6fd]"
                  >
                    <Images className="h-3.5 w-3.5" aria-hidden="true" />
                    Galeri Foto Asli
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <a
                    href={googleReviewsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1.5 font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
                  >
                    Ulasan &amp; Foto Tamu
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left Column: Price/Toll Summary, Reservation & Contacts, Facilities, Tech Accordion */}
              <div className="min-w-0 space-y-5 lg:col-span-5">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                    <div className="text-[11px] font-medium text-[var(--ink-muted)]">Tarif mulai</div>
                    <div className="num-tabular mt-0.5 text-base font-bold text-[var(--ink-primary)]">
                      {formatRupiah(item.hotel.roomRateIdr)}
                    </div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">per malam</div>
                  </div>

                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                    <div className="text-[11px] font-medium text-[var(--ink-muted)]">Akses tol</div>
                    <div className="num-tabular mt-0.5 text-base font-bold text-[var(--ink-primary)]">
                      {distText} km
                    </div>
                    <div className="truncate text-[11px] text-[var(--ink-secondary)]">
                      ±{dossier.route.estimatedMinutes} mnt · {item.hotel.nearestTollGate}
                    </div>
                  </div>
                </div>

                {/* Practical Check-in/out & Local Highlights */}
                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                      <Clock className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
                      Jadwal standar menginap
                    </span>
                    <span className="num-tabular text-[11px] font-semibold text-[var(--ink-secondary)]">
                      Check-in {travelTips.checkIn} · Out {travelTips.checkOut}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {travelTips.nearbyHighlights.map((hl) => (
                      <span
                        key={hl}
                        className="rounded-md bg-[var(--bg-card)] px-2 py-1 text-[11px] font-medium text-[var(--ink-secondary)] border border-[var(--border-hairline)]"
                      >
                        {hl}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2.5 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                    <strong className="text-[var(--ink-secondary)]">Tips akses:</strong>{' '}
                    {travelTips.tollTip}
                  </p>
                </section>

                {/* Official Reservation, Contact & Social Media */}
                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                      Reservasi &amp; Kontak Resmi
                    </h3>
                    {contact && (
                      <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Terverifikasi
                      </span>
                    )}
                  </div>

                  {contact ? (
                    <div className="mt-3 space-y-2">
                      {/* Primary quick actions: WhatsApp & Website */}
                      {(contact.whatsappHref || contact.websiteUrl) && (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {contact.whatsappHref && (
                            <a
                              href={contact.whatsappHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-10 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
                            >
                              <MessageCircle className="h-4 w-4" aria-hidden="true" />
                              Chat WhatsApp
                            </a>
                          )}
                          {contact.websiteUrl && (
                            <a
                              href={contact.websiteUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-10 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
                            >
                              <Globe className="h-4 w-4" aria-hidden="true" />
                              Situs Resmi
                            </a>
                          )}
                        </div>
                      )}

                      {/* Detailed contact rows with copy buttons */}
                      <div className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs">
                        {contact.whatsapp && (
                          <div className="flex items-center justify-between gap-2 px-3 py-2">
                            <div className="min-w-0">
                              <div className="text-[10px] font-medium text-[var(--ink-muted)]">
                                WhatsApp {contact.whatsappNote ? `(${contact.whatsappNote})` : 'Reservasi'}
                              </div>
                              <a
                                href={contact.whatsappHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="num-tabular font-semibold text-[var(--ink-primary)] hover:text-[var(--brand)]"
                              >
                                {contact.whatsapp}
                              </a>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleCopy('wa', contact.whatsapp!)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                            >
                              {copiedKey === 'wa' ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
                              {copiedKey === 'wa' ? 'Disalin' : 'Salin'}
                            </button>
                          </div>
                        )}

                        {contact.phone && (
                          <div className="flex items-center justify-between gap-2 px-3 py-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1 text-[10px] font-medium text-[var(--ink-muted)]">
                                <Phone className="h-3 w-3" aria-hidden="true" /> Telepon
                              </div>
                              <a
                                href={contact.phoneHref}
                                className="num-tabular font-semibold text-[var(--ink-primary)] hover:text-[var(--brand)]"
                              >
                                {contact.phone}
                              </a>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleCopy('phone', contact.phone!)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                            >
                              {copiedKey === 'phone' ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
                              {copiedKey === 'phone' ? 'Disalin' : 'Salin'}
                            </button>
                          </div>
                        )}

                        {contact.email && (
                          <div className="flex items-center justify-between gap-2 px-3 py-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1 text-[10px] font-medium text-[var(--ink-muted)]">
                                <Mail className="h-3 w-3" aria-hidden="true" /> Email
                              </div>
                              <a
                                href={`mailto:${contact.email}`}
                                className="block truncate font-semibold text-[var(--ink-primary)] hover:text-[var(--brand)]"
                              >
                                {contact.email}
                              </a>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleCopy('email', contact.email!)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                            >
                              {copiedKey === 'email' ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
                              {copiedKey === 'email' ? 'Disalin' : 'Salin'}
                            </button>
                          </div>
                        )}

                        {contact.instagramUrl && contact.instagramHandle && (
                          <div className="flex items-center justify-between gap-2 px-3 py-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1 text-[10px] font-medium text-[var(--ink-muted)]">
                                <Instagram className="h-3 w-3" aria-hidden="true" /> Instagram
                              </div>
                              <a
                                href={contact.instagramUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-[var(--brand)] hover:text-[var(--brand-hover)]"
                              >
                                {contact.instagramHandle}
                              </a>
                            </div>
                            <a
                              href={contact.instagramUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                            >
                              Buka
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          </div>
                        )}
                      </div>

                      <p className="text-[10.5px] leading-relaxed text-[var(--ink-muted)]">
                        Hubungi langsung untuk konfirmasi tarif terbaru, jam check-in/out, dan promo menginap.
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                      Kontak resmi hotel kustom ini belum dicatat. Gunakan tautan Google Maps untuk mencari nomor reservasi terbaru.
                    </p>
                  )}
                </section>

                {/* Facilities checklist */}
                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-[var(--ink-primary)]">
                      Fasilitas tersedia
                    </h3>
                    <span className="num-tabular text-xs font-bold text-[var(--brand)]">
                      {item.hotel.facilities.length}/8 item
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {FACILITY_CATALOG.map((fac) => {
                      const has = facilitySet.has(fac.key);
                      return (
                        <div
                          key={fac.key}
                          className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                            has
                              ? 'border-[var(--brand-border)] bg-[var(--brand-soft)]/50 font-semibold text-[var(--brand-deep)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--ink-muted)] line-through opacity-75'
                          }`}
                        >
                          {has ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[var(--brand)]" aria-hidden="true" />
                          ) : (
                            <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{fac.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Collapsible Technical MOORA Breakdown */}
                <section className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
                  <button
                    type="button"
                    onClick={() => setShowTechBreakdown((v) => !v)}
                    aria-expanded={showTechBreakdown}
                    className="min-h-11 flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-canvas)]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <BarChart3 className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
                      Rincian perhitungan MOORA ({item.hotel.code})
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${
                        showTechBreakdown ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  <div className="accordion-content" data-open={showTechBreakdown}>
                    <div className="accordion-inner">
                      <div className="space-y-2 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs">
                        <div className="num-tabular flex items-center justify-between">
                          <span className="text-[var(--ink-secondary)]">Nilai Optimasi Y<sub>i</sub></span>
                          <strong className={item.yi < 0 ? 'text-[var(--cost)]' : 'text-[var(--brand)]'}>
                            {item.yi > 0 ? '+' : ''}
                            {formatDecimal4(item.yi)}
                          </strong>
                        </div>
                        <div className="num-tabular flex items-center justify-between">
                          <span className="text-[var(--ink-secondary)]">Total Benefit (+) / Cost (−)</span>
                          <strong>
                            <span className="text-[var(--brand)]">+{formatDecimal4(item.benefitSum)}</span>
                            {' / '}
                            <span className="text-[var(--cost)]">-{formatDecimal4(item.costSum)}</span>
                          </strong>
                        </div>
                        <div className="num-tabular flex items-center justify-between">
                          <span className="text-[var(--ink-secondary)]">Skala X (C1–C5)</span>
                          <strong>[{item.matrixX.join(', ')}]</strong>
                        </div>
                        <p className="pt-1 text-[11px] text-[var(--ink-muted)]">
                          Indeks fasilitas C4: {item.facilityIndex}/100. Data observasi: {item.hotel.dataObservedAt}.
                        </p>
                      </div>
                    </div>
                  </div>
                </section>
              </div>

              {/* Right Column: Interactive Route Map, Address, Room Options */}
              <div className="min-w-0 space-y-5 lg:col-span-7">
                <section className="space-y-3">
                  <HotelRouteMap item={item} route={dossier.route} />

                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                      <Navigation className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
                      <span>Arah &amp; alamat</span>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-[var(--ink-secondary)]">
                      {item.hotel.address}
                    </p>
                    <ol className="mt-3 space-y-2 border-t border-[var(--border-hairline)] pt-3">
                      {dossier.route.routeSteps.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="num-tabular mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[11px] font-bold text-[var(--brand-ink)]">
                            {idx + 1}
                          </span>
                          <div>
                            <div className="font-semibold text-[var(--ink-primary)]">{step.label}</div>
                            <p className="text-[11px] text-[var(--ink-secondary)]">{step.detail}</p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <a
                      href={dossier.route.directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
                    >
                      <Route className="h-4 w-4" aria-hidden="true" />
                      Buka rute di Google Maps
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <a
                      href={dossier.route.placeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-11 inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
                    >
                      Lihat titik lokasi
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </section>

                {/* Room options */}
                <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Users className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
                      <h3 className="text-xs font-bold text-[var(--ink-primary)]">
                        Pilihan kapasitas kamar
                      </h3>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        activeRoomOption.kidFriendly
                          ? 'bg-[var(--brand-soft)] text-[var(--brand-ink)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {activeRoomOption.kidFriendly ? 'Ramah anak' : 'Tipe kamar ringkas'}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
                    {activeRoomOption.kidPolicyNote}
                  </p>

                  <div className="mt-3 divide-y divide-[var(--border-hairline)] overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)]">
                    {GUEST_OCCUPANCY_OPTIONS.map((opt) => {
                      const rowOpt = roomOptions[opt.id];
                      const isSelected = activeGuestProfile === opt.id;
                      return (
                        <div
                          key={opt.id}
                          className={`flex flex-col gap-1 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between ${
                            isSelected ? 'bg-[var(--brand-soft)]/50' : ''
                          }`}
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-[var(--ink-primary)]">
                                {opt.shortLabel}
                              </span>
                              <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                                {rowOpt.unitsRequired === 1 ? '1 unit' : '2 kamar'}
                              </span>
                              {isSelected && (
                                <span className="rounded bg-[var(--brand)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  Dipilih
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                              {rowOpt.roomTypeName} · {rowOpt.maxCapacityLabel}
                            </p>
                          </div>

                          <div className="num-tabular shrink-0 sm:text-right">
                            <div className="font-bold text-[var(--ink-primary)]">
                              {formatRupiah(rowOpt.effectiveRateIdr)}
                            </div>
                            <div className="text-[10px] text-[var(--ink-muted)]">per malam</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          </div>

          {/* Footer */}
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-3 sm:px-6">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!prevItem}
                onClick={() => prevItem && onSelectHotelCode(prevItem.hotel.code)}
                className="min-h-10 inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={!nextItem}
                onClick={() => nextItem && onSelectHotelCode(nextItem.hotel.code)}
                className="min-h-10 inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Berikutnya
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const code = item.hotel.code;
                onClose();
                onOpenAudit(code);
              }}
              className="min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-[var(--brand-border)] bg-[var(--brand-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--brand-ink)] transition-colors hover:bg-[#bae6fd]"
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              Lihat hitungan teknis hotel ini
            </button>
          </footer>
        </div>
      </div>

      {/* Fullscreen Photo Lightbox */}
      {lightboxOpen && (
        <div
          className="backdrop-enter fixed inset-0 z-[60] flex items-center justify-center bg-[#0f172a]/90 p-4 backdrop-blur-xs"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`Foto penuh ${item.hotel.name}`}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Tutup foto penuh"
            className="absolute right-4 top-4 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <figure
            className="modal-enter max-h-[88vh] max-w-4xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activeSlide.src}
              alt={activeSlide.alt}
              className="max-h-[80vh] w-auto rounded-xl object-contain shadow-2xl"
            />
            <figcaption className="mt-3 text-center text-xs text-slate-200">
              {item.hotel.name} — {activeSlide.caption}
            </figcaption>
          </figure>
        </div>
      )}
    </>,
    document.body,
  );
}
