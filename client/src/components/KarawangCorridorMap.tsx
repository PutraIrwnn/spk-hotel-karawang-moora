import { ExternalLink, MapPin, Navigation, Route } from 'lucide-react';
import { formatDecimal4, formatRupiah } from '@shared/moora.ts';
import { projectKarawangCoordToSvg, TOLL_GATES } from '@shared/rubric.ts';
import type { MooraHotelResult } from '@shared/types.ts';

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
    <section className="editorial-panel overflow-hidden" aria-label="Peta skematik koridor hotel Karawang">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--surface-muted)]/55 px-4 py-3">
        <div className="flex items-center gap-2">
          <Route className="h-4 w-4 text-[var(--brand-pine)]" aria-hidden="true" />
          <h3 className="font-display text-base font-semibold text-[var(--ink-primary)]">
            Peta Koridor Tol Jakarta–Cikampek &amp; Hotel Karawang
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--brand-pine)]" />
            Peringkat Terpilih / Top 3
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rotate-45 border border-amber-700 bg-amber-300" />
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

      <div className="relative bg-[#f7f3eb]">
        <svg
          viewBox="0 0 800 440"
          className="block h-auto w-full select-none"
          role="img"
          aria-label="Peta skematik posisi hotel relatif terhadap Gerbang Tol Karawang Barat KM 47 dan Karawang Timur KM 54"
        >
          <defs>
            <pattern id="corridorGrid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="#e5ded0"
                strokeWidth="0.75"
              />
            </pattern>
          </defs>

          <rect x="0" y="0" width="800" height="440" fill="#f7f3eb" />
          <rect x="32" y="32" width="736" height="376" rx="8" fill="url(#corridorGrid)" stroke="#dfd6c5" strokeWidth="1" />

          {/* Sungai Citarum hint */}
          <polyline
            points={coordsToSvgPoints(CITARUM_COORDS)}
            fill="none"
            stroke="#c5dce2"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text x="58" y="132" fontSize="10" fill="#5b7f88" fontWeight="600" transform="rotate(-76 58 132)">
            Sungai Citarum
          </text>

          {/* Kawasan / District Labels */}
          <text x="275" y="64" fontSize="11" fill="#8b7e6d" fontWeight="600" letterSpacing="0.06em">
            PUSAT KOTA KARAWANG / TUPAREV
          </text>
          <text x="115" y="195" fontSize="11" fill="#8b7e6d" fontWeight="600" letterSpacing="0.05em">
            GALUH MAS · TELUKJAMBE BARAT
          </text>
          <text x="315" y="252" fontSize="11" fill="#8b7e6d" fontWeight="600" letterSpacing="0.05em">
            TELUKJAMBE TIMUR
          </text>
          <text x="530" y="388" fontSize="11" fill="#8b7e6d" fontWeight="600" letterSpacing="0.05em">
            KLARI · KOSAMBI / SURYACIPTA
          </text>
          <text x="56" y="388" fontSize="11" fill="#8b7e6d" fontWeight="600" letterSpacing="0.05em">
            KORIDOR KIIC · BARAT
          </text>

          {/* Arterial roads */}
          <polyline
            points={coordsToSvgPoints(ARTERIAL_BARAT_COORDS)}
            fill="none"
            stroke="#d8cdb9"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={coordsToSvgPoints(ARTERIAL_TIMUR_COORDS)}
            fill="none"
            stroke="#d8cdb9"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Tol Jakarta - Cikampek */}
          <polyline
            points={coordsToSvgPoints(TOLL_PATH_COORDS)}
            fill="none"
            stroke="#9a6b3b"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={coordsToSvgPoints(TOLL_PATH_COORDS)}
            fill="none"
            stroke="#efe4d2"
            strokeWidth="1.6"
            strokeDasharray="8 6"
            strokeLinecap="round"
          />
          <text x="358" y="330" fontSize="10.5" fill="#704a24" fontWeight="700" textAnchor="middle">
            Jalan Tol Jakarta–Cikampek (Arah Timur &rarr;)
          </text>

          {/* Gate 1: GT Karawang Barat */}
          <g transform={`translate(${tollBarat.x}, ${tollBarat.y})`}>
            <polygon points="0,-10 10,0 0,10 -10,0" fill="#e8b84b" stroke="#6f4818" strokeWidth="1.8" />
            <rect x="-56" y="13" width="112" height="19" rx="4" fill="#fffaf0" stroke="#cbb282" strokeWidth="1" />
            <text x="0" y="26" fontSize="9.5" fill="#5e3d14" fontWeight="700" textAnchor="middle">
              GT Karawang Barat · KM 47
            </text>
          </g>

          {/* Gate 2: GT Karawang Timur */}
          <g transform={`translate(${tollTimur.x}, ${tollTimur.y})`}>
            <polygon points="0,-10 10,0 0,10 -10,0" fill="#e8b84b" stroke="#6f4818" strokeWidth="1.8" />
            <rect x="-56" y="-33" width="112" height="19" rx="4" fill="#fffaf0" stroke="#cbb282" strokeWidth="1" />
            <text x="0" y="-20" fontSize="9.5" fill="#5e3d14" fontWeight="700" textAnchor="middle">
              GT Karawang Timur · KM 54
            </text>
          </g>

          {/* Active connecting line between selected hotel and nearest toll gate */}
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
                  stroke="#1f5e47"
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                  opacity="0.7"
                />
              );
            })()
          )}

          {/* Hotel pins sorted reverse so Rank #1 paints cleanly on top */}
          {[...results].reverse().map((item) => {
            const pt = projectKarawangCoordToSvg(item.hotel.latitude, item.hotel.longitude);
            const isSelected = selectedItem?.hotel.code === item.hotel.code;
            const isTop3 = item.rank <= 3;

            const fill = isSelected
              ? '#1b4f3b'
              : pt.isOutOfCorridor
                ? '#fff2ed'
                : isTop3
                  ? '#2a6f54'
                  : '#fffdf9';
            const stroke = isSelected
              ? '#c9882f'
              : pt.isOutOfCorridor
                ? '#b34625'
                : isTop3
                  ? '#184433'
                  : '#5a5046';
            const textFill = isSelected || (isTop3 && !pt.isOutOfCorridor)
              ? '#ffffff'
              : pt.isOutOfCorridor
                ? '#983519'
                : '#2d2620';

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
                {isSelected && (
                  <circle
                    r="21"
                    fill="none"
                    stroke="#c9882f"
                    strokeWidth="2.4"
                    opacity="0.75"
                  />
                )}
                {pt.isOutOfCorridor && (
                  <circle
                    r="17"
                    fill="none"
                    stroke="#b34625"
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

          {/* Selected callout box clamped inside SVG viewport */}
          {selectedItem && selectedProjection && (
            (() => {
              const label = `#${selectedItem.rank} ${selectedItem.hotel.code} · ${selectedItem.hotel.name}`;
              const width = Math.min(270, Math.max(150, label.length * 6.4 + 22));
              const boxX = Math.min(764 - width, Math.max(36, selectedProjection.x - width / 2));
              const aboveY = selectedProjection.y - 46;
              const boxY = aboveY >= 36 ? aboveY : Math.min(372, selectedProjection.y + 22);
              return (
                <g transform={`translate(${boxX}, ${boxY})`} pointerEvents="none">
                  <rect
                    width={width}
                    height="24"
                    rx="6"
                    fill="#1f1b17"
                    opacity="0.93"
                  />
                  <text
                    x={width / 2}
                    y="15.5"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="#faf6ef"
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
        <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] bg-[var(--surface-paper)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="num-tabular inline-flex items-center rounded-md bg-[var(--brand-pine)] px-2 py-0.5 text-xs font-bold text-white">
                #{selectedItem.rank} · {selectedItem.hotel.code}
              </span>
              <span className="font-display text-base font-semibold text-[var(--ink-primary)]">
                {selectedItem.hotel.name}
              </span>
              {selectedProjection?.isOutOfCorridor && (
                <span className="rounded-md border border-[var(--cost-terracotta-border)] bg-[var(--cost-terracotta-soft)] px-2 py-0.5 text-xs font-medium text-[var(--cost-terracotta)]">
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
              <span className="num-tabular font-semibold text-[var(--brand-pine)]">
                Skor Y<sub>i</sub>: {formatDecimal4(selectedItem.yi)}
              </span>
            </p>
          </div>

          <a
            href={`https://www.google.com/maps/search/?api=1&query=${selectedItem.hotel.latitude},${selectedItem.hotel.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-pine)] hover:bg-[var(--brand-pine-soft)] hover:text-[var(--brand-pine)]"
          >
            Buka di Google Maps
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      )}
    </section>
  );
}
