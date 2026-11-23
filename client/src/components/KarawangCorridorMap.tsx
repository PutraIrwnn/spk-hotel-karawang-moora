import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { formatDecimal4, formatRupiah } from '@shared/moora.ts';
import { projectKarawangCoordToSvg, TOLL_GATES } from '@shared/rubric.ts';
import type { MooraHotelResult } from '@shared/types.ts';
import { getHotelVisualProfile } from '../lib/hotelVisuals.ts';

interface KarawangCorridorMapProps {
  results: MooraHotelResult[];
  selectedCode: string | null;
  onSelectHotel: (code: string) => void;
}

const TOLL_PATH_COORDS: readonly [number, number][] = [
  [-6.344, 107.26],
  [-6.349, 107.2775],
  [-6.354, 107.322],
  [-6.3575, 107.3675],
  [-6.361, 107.42],
];

const ARTERIAL_BARAT_COORDS: readonly [number, number][] = [
  [-6.349, 107.2775],
  [-6.332, 107.284],
  [-6.318, 107.291],
  [-6.304, 107.302],
  [-6.298, 107.319],
];

const ARTERIAL_TIMUR_COORDS: readonly [number, number][] = [
  [-6.3575, 107.3675],
  [-6.348, 107.371],
  [-6.356, 107.392],
  [-6.367, 107.416],
];

const CITARUM_COORDS: readonly [number, number][] = [
  [-6.296, 107.276],
  [-6.314, 107.274],
  [-6.332, 107.268],
  [-6.352, 107.263],
  [-6.369, 107.269],
];

const MERIDIAN_LNGS = [107.28, 107.32, 107.36, 107.4] as const;
const PARALLEL_LATS = [-6.31, -6.33, -6.35] as const;

function coordsToSvgPoints(coords: readonly [number, number][]): string {
  return coords
    .map(([lat, lng]) => {
      const pt = projectKarawangCoordToSvg(lat, lng);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');
}

export function KarawangCorridorMap({
  results,
  selectedCode,
  onSelectHotel,
}: KarawangCorridorMapProps) {
  const selectedItem =
    results.find((r) => r.hotel.code === selectedCode) ?? results[0] ?? null;

  const tollBarat = projectKarawangCoordToSvg(
    TOLL_GATES['GT Karawang Barat'].latitude,
    TOLL_GATES['GT Karawang Barat'].longitude,
  );
  const tollTimur = projectKarawangCoordToSvg(
    TOLL_GATES['GT Karawang Timur'].latitude,
    TOLL_GATES['GT Karawang Timur'].longitude,
  );

  const selectedProjection = selectedItem
    ? projectKarawangCoordToSvg(selectedItem.hotel.latitude, selectedItem.hotel.longitude)
    : null;

  const hasOutOfCorridor = results.some(
    (r) => projectKarawangCoordToSvg(r.hotel.latitude, r.hotel.longitude).isOutOfCorridor,
  );

  return (
    <section className="ledger-section overflow-hidden" aria-label="Peta skematik koridor hotel Karawang">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--surface-muted)]/60 px-4 py-3">
        <h3 className="font-display text-base font-semibold text-[var(--ink-primary)]">
          Peta Koridor Tol Jakarta–Cikampek &amp; Sebaran Hotel
        </h3>
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--brand-pine)]" />
            Peringkat Terpilih / Top 3
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rotate-45 border border-[#5E3B08] bg-[#E8B84B]" />
            Gerbang Tol (KM 47 &amp; KM 54)
          </span>
          {hasOutOfCorridor && (
            <span className="inline-flex items-center gap-1.5 text-[var(--cost-terracotta)]">
              <span className="inline-block h-2.5 w-2.5 rounded-full border border-dashed border-[var(--cost-terracotta)] bg-[var(--cost-terracotta-soft)]" />
              Luar Koridor Peta Utama
            </span>
          )}
        </div>
      </div>

      <div className="relative bg-[#F7F3EB]">
        <svg
          viewBox="0 0 800 440"
          className="block h-auto w-full select-none"
          role="img"
          aria-label="Peta skematik posisi hotel relatif terhadap Gerbang Tol Karawang Barat KM 47 dan Karawang Timur KM 54"
        >
          <rect x="0" y="0" width="800" height="440" fill="#F7F3EB" />
          <rect x="32" y="32" width="736" height="376" rx="8" fill="#FAF6EE" stroke="#C7BCA9" strokeWidth="1.2" />

          {MERIDIAN_LNGS.map((lng) => {
            const x = projectKarawangCoordToSvg(-6.33, lng).x;
            return (
              <g key={lng}>
                <line x1={x} y1="32" x2={x} y2="408" stroke="#E5DEC9" strokeWidth="1" strokeDasharray="3 4" />
                <text
                  x={x}
                  y="24"
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="600"
                  fill="#5A4E40"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {lng.toFixed(2).replace('.', ',')}°BT
                </text>
              </g>
            );
          })}

          {PARALLEL_LATS.map((lat) => {
            const y = projectKarawangCoordToSvg(lat, 107.3).y;
            return (
              <g key={lat}>
                <line x1="32" y1={y} x2="768" y2={y} stroke="#E5DEC9" strokeWidth="1" strokeDasharray="3 4" />
                <text
                  x="38"
                  y={y - 4}
                  fontSize="9.5"
                  fontWeight="600"
                  fill="#5A4E40"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {Math.abs(lat).toFixed(2).replace('.', ',')}°LS
                </text>
              </g>
            );
          })}

          <polyline
            points={coordsToSvgPoints(CITARUM_COORDS)}
            fill="none"
            stroke="#C2DCE3"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text x="58" y="132" fontSize="10" fill="#3E5860" fontWeight="700" transform="rotate(-76 58 132)">
            Sungai Citarum
          </text>

          <text x="275" y="64" fontSize="11" fill="#5A4E40" fontWeight="700" letterSpacing="0.05em">
            PUSAT KOTA KARAWANG / TUPAREV
          </text>
          <text x="115" y="195" fontSize="11" fill="#5A4E40" fontWeight="700" letterSpacing="0.04em">
            GALUH MAS · TELUKJAMBE BARAT
          </text>
          <text x="315" y="252" fontSize="11" fill="#5A4E40" fontWeight="700" letterSpacing="0.04em">
            TELUKJAMBE TIMUR
          </text>
          <text x="530" y="388" fontSize="11" fill="#5A4E40" fontWeight="700" letterSpacing="0.04em">
            KLARI · KOSAMBI / SURYACIPTA
          </text>
          <text x="56" y="388" fontSize="11" fill="#5A4E40" fontWeight="700" letterSpacing="0.04em">
            KORIDOR KIIC · BARAT
          </text>

          <polyline
            points={coordsToSvgPoints(ARTERIAL_BARAT_COORDS)}
            fill="none"
            stroke="#D6CAB5"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={coordsToSvgPoints(ARTERIAL_TIMUR_COORDS)}
            fill="none"
            stroke="#D6CAB5"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <polyline
            points={coordsToSvgPoints(TOLL_PATH_COORDS)}
            fill="none"
            stroke="#8B5E2E"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={coordsToSvgPoints(TOLL_PATH_COORDS)}
            fill="none"
            stroke="#F5EDE0"
            strokeWidth="1.6"
            strokeDasharray="8 6"
            strokeLinecap="round"
          />
          <text x="358" y="330" fontSize="10.5" fill="#5E3B08" fontWeight="700" textAnchor="middle">
            Jalan Tol Jakarta–Cikampek (Arah Timur / Cikampek)
          </text>

          <g transform={`translate(${tollBarat.x}, ${tollBarat.y})`}>
            <polygon points="0,-10 10,0 0,10 -10,0" fill="#E8B84B" stroke="#5E3B08" strokeWidth="1.8" />
            <rect x="-58" y="13" width="116" height="20" rx="4" fill="#FCFBF7" stroke="#8B6F43" strokeWidth="1" />
            <text x="0" y="26.5" fontSize="9.5" fill="#5E3B08" fontWeight="700" textAnchor="middle">
              GT Karawang Barat · KM 47
            </text>
          </g>

          <g transform={`translate(${tollTimur.x}, ${tollTimur.y})`}>
            <polygon points="0,-10 10,0 0,10 -10,0" fill="#E8B84B" stroke="#5E3B08" strokeWidth="1.8" />
            <rect x="-58" y="-34" width="116" height="20" rx="4" fill="#FCFBF7" stroke="#8B6F43" strokeWidth="1" />
            <text x="0" y="-20.5" fontSize="9.5" fill="#5E3B08" fontWeight="700" textAnchor="middle">
              GT Karawang Timur · KM 54
            </text>
          </g>

          {selectedItem && selectedProjection && (
            (() => {
              const gate = TOLL_GATES[selectedItem.hotel.nearestTollGate];
              const gatePt = projectKarawangCoordToSvg(gate.latitude, gate.longitude);
              return (
                <line
                  x1={selectedProjection.x}
                  y1={selectedProjection.y}
                  x2={gatePt.x}
                  y2={gatePt.y}
                  stroke="#184D39"
                  strokeWidth="1.8"
                  strokeDasharray="4 4"
                  opacity="0.8"
                />
              );
            })()
          )}

          {/* Render descending ranks first so higher priority markers layer cleanly on top. */}
          {[...results].reverse().map((item) => {
            const pt = projectKarawangCoordToSvg(item.hotel.latitude, item.hotel.longitude);
            const isSelected = selectedItem?.hotel.code === item.hotel.code;
            const isTop3 = item.rank <= 3;

            const fill = isSelected
              ? '#123B2B'
              : pt.isOutOfCorridor
                ? '#F9E6E0'
                : isTop3
                  ? '#184D39'
                  : '#FCFBF7';
            const stroke = isSelected
              ? '#C9882F'
              : pt.isOutOfCorridor
                ? '#8C2D14'
                : isTop3
                  ? '#123B2B'
                  : '#52473E';
            const textFill = isSelected || (isTop3 && !pt.isOutOfCorridor)
              ? '#FFFFFF'
              : pt.isOutOfCorridor
                ? '#8C2D14'
                : '#1F1A16';

            return (
              <g
                key={item.hotel.code}
                transform={`translate(${pt.x}, ${pt.y})`}
                onClick={() => onSelectHotel(item.hotel.code)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectHotel(item.hotel.code);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={`Peringkat ${item.rank}: ${item.hotel.name}, skor Y ${formatDecimal4(item.yi)}`}
                style={{ cursor: 'pointer' }}
              >
                <circle r="22" fill="transparent" />
                {isSelected && (
                  <circle
                    r="21"
                    fill="none"
                    stroke="#C9882F"
                    strokeWidth="2.4"
                    opacity="0.85"
                  />
                )}
                {pt.isOutOfCorridor && (
                  <circle
                    r="17"
                    fill="none"
                    stroke="#8C2D14"
                    strokeWidth="1.4"
                    strokeDasharray="3 2.5"
                  />
                )}
                <circle
                  r={isSelected ? 15 : 13}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? 2.6 : 1.7}
                />
                <text
                  x="0"
                  y="3.8"
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="700"
                  fill={textFill}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  #{item.rank}
                </text>
              </g>
            );
          })}

          {selectedItem && selectedProjection && (
            (() => {
              const label = `#${selectedItem.rank} ${selectedItem.hotel.code} · ${selectedItem.hotel.name}`;
              const width = Math.min(276, Math.max(154, label.length * 6.4 + 22));
              const boxX = Math.min(764 - width, Math.max(36, selectedProjection.x - width / 2));
              const aboveY = selectedProjection.y - 46;
              const boxY = aboveY >= 36 ? aboveY : Math.min(372, selectedProjection.y + 22);
              return (
                <g transform={`translate(${boxX}, ${boxY})`} pointerEvents="none">
                  <rect width={width} height="24" rx="6" fill="#1F1A16" opacity="0.95" />
                  <text
                    x={width / 2}
                    y="15.5"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="#FCFBF7"
                  >
                    {label.length > 38 ? `${label.slice(0, 35)}...` : label}
                  </text>
                </g>
              );
            })()
          )}
        </svg>
      </div>

      {selectedItem && (
        (() => {
          const selectedVisual = getHotelVisualProfile(selectedItem.hotel);
          return (
            <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] bg-[var(--surface-paper)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={selectedVisual.src}
                  alt={selectedVisual.alt}
                  className="h-14 w-20 shrink-0 rounded border border-[var(--border-hairline)] bg-[var(--surface-canvas)] object-cover"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="num-tabular inline-flex items-center rounded bg-[var(--brand-pine)] px-2 py-0.5 text-xs font-bold text-white">
                      #{selectedItem.rank} · {selectedItem.hotel.code}
                    </span>
                    <span className="font-display text-base font-semibold text-[var(--ink-primary)]">
                      {selectedItem.hotel.name}
                    </span>
                    {selectedProjection?.isOutOfCorridor && (
                      <span className="rounded border border-[var(--cost-terracotta-border)] bg-[var(--cost-terracotta-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--cost-terracotta)]">
                        Luar Koridor Peta Utama
                      </span>
                    )}
                  </div>
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                      {selectedItem.hotel.area}
                    </span>
                    <span className="num-tabular inline-flex items-center gap-1">
                      <Navigation className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                      {selectedItem.hotel.tollDistanceKm.toFixed(1).replace('.', ',')} km ke {selectedItem.hotel.nearestTollGate}
                    </span>
                    <span className="num-tabular font-semibold text-[var(--ink-primary)]">
                      {formatRupiah(selectedItem.hotel.roomRateIdr)} / malam
                    </span>
                    <span className="num-tabular font-bold text-[var(--brand-pine)]">
                      Skor Y<sub>i</sub>: {formatDecimal4(selectedItem.yi)}
                    </span>
                  </p>
                </div>
              </div>

              <a
                href={`https://www.google.com/maps/search/?api=1&query=${selectedItem.hotel.latitude},${selectedItem.hotel.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-11 inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-pine)] hover:bg-[var(--brand-pine-soft)] hover:text-[var(--brand-pine)]"
              >
                Buka di Google Maps
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          );
        })()
      )}
    </section>
  );
}
