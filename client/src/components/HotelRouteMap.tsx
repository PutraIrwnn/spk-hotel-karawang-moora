import { useId } from 'react';
import type { MooraHotelResult } from '@shared/types.ts';
import type { HotelRouteProfile } from '../lib/hotelDossier.ts';

interface HotelRouteMapProps {
  item: MooraHotelResult;
  route: HotelRouteProfile;
}

interface SvgPoint {
  x: number;
  y: number;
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

function computeMidpointAndAngle(pts: SvgPoint[]): { x: number; y: number; angleDeg: number } {
  if (pts.length < 2) {
    const first = pts[0] ?? { x: 320, y: 150 };
    return { x: first.x, y: first.y, angleDeg: 0 };
  }

  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segLens.push(len);
    totalLen += len;
  }

  if (totalLen <= 0.1) {
    const first = pts[0]!;
    return { x: first.x, y: first.y, angleDeg: 0 };
  }

  const target = totalLen * 0.5;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const segLen = segLens[i]!;
    const a = pts[i]!;
    const b = pts[i + 1]!;
    if (acc + segLen >= target && segLen > 0) {
      const t = (target - acc) / segLen;
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        angleDeg: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      };
    }
    acc += segLen;
  }

  const lastA = pts[pts.length - 2]!;
  const lastB = pts[pts.length - 1]!;
  return {
    x: (lastA.x + lastB.x) / 2,
    y: (lastA.y + lastB.y) / 2,
    angleDeg: (Math.atan2(lastB.y - lastA.y, lastB.x - lastA.x) * 180) / Math.PI,
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function HotelRouteMap({ item, route }: HotelRouteMapProps) {
  const clipId = `route-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const lats = route.waypoints.map((w) => w[0]);
  const lngs = route.waypoints.map((w) => w[1]);
  const rawMinLat = Math.min(...lats);
  const rawMaxLat = Math.max(...lats);
  const rawMinLng = Math.min(...lngs);
  const rawMaxLng = Math.max(...lngs);

  const midLat = (rawMinLat + rawMaxLat) / 2;
  const midLng = (rawMinLng + rawMaxLng) / 2;

  const latSpan = Math.max(rawMaxLat - rawMinLat, 0.015);
  const lngSpan = Math.max(rawMaxLng - rawMinLng, 0.024);

  const halfLat = latSpan * 0.74;
  const halfLng = lngSpan * 0.74;

  const viewMinLat = midLat - halfLat;
  const viewMaxLat = midLat + halfLat;
  const viewMinLng = midLng - halfLng;
  const viewMaxLng = midLng + halfLng;

  const project = ([lat, lng]: readonly [number, number]): SvgPoint => ({
    x: 56 + ((lng - viewMinLng) / (viewMaxLng - viewMinLng)) * 528,
    y: 44 + ((viewMaxLat - lat) / (viewMaxLat - viewMinLat)) * 208,
  });

  const routePts = route.waypoints.map((wp) => project(wp));
  const routePointsAttr = routePts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const tollPointsAttr = TOLL_PATH_COORDS.map((c) => {
    const p = project(c);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(' ');
  const artBaratAttr = ARTERIAL_BARAT_COORDS.map((c) => {
    const p = project(c);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(' ');
  const artTimurAttr = ARTERIAL_TIMUR_COORDS.map((c) => {
    const p = project(c);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(' ');

  const gatePt = routePts[0] ?? project(route.gateCoord);
  const hotelPt = routePts[routePts.length - 1] ?? project(route.hotelCoord);
  const midInfo = computeMidpointAndAngle(routePts);

  const dirX = hotelPt.x - gatePt.x;
  const dirY = hotelPt.y - gatePt.y;
  const dirLen = Math.hypot(dirX, dirY) || 1;
  const ux = dirX / dirLen;
  const uy = dirY / dirLen;

  const distText = item.hotel.tollDistanceKm.toFixed(1).replace('.', ',');
  const pillLabel = `${distText} km · ±${route.estimatedMinutes} mnt`;
  const pillW = clamp(pillLabel.length * 6.5 + 22, 118, 176);
  const pillCenterX = clamp(midInfo.x - uy * 24, 42 + pillW / 2, 598 - pillW / 2);
  const pillCenterY = clamp(midInfo.y + ux * 20, 42, 256);

  const gateLabel = `${route.gateName} (${route.gateKmLabel})`;
  const gateBoxW = clamp(gateLabel.length * 6.0 + 18, 146, 214);
  const gateBoxX = clamp(gatePt.x - ux * 20 - gateBoxW / 2, 42, 598 - gateBoxW);
  const gatePreferredY = gatePt.y >= hotelPt.y ? gatePt.y + 15 : gatePt.y - 36;
  const gateBoxY = clamp(gatePreferredY, 32, 242);

  const rawHotelShort =
    item.hotel.name.length > 24 ? `${item.hotel.name.slice(0, 22)}...` : item.hotel.name;
  const hotelLabel = `${item.hotel.code} · ${rawHotelShort}`;
  const hotelBoxW = clamp(hotelLabel.length * 6.1 + 20, 142, 218);
  const hotelBoxX = clamp(hotelPt.x + ux * 16 - hotelBoxW / 2, 42, 598 - hotelBoxW);
  const hotelPreferredY = hotelPt.y < gatePt.y ? hotelPt.y - 38 : hotelPt.y + 17;
  const hotelBoxY = clamp(hotelPreferredY, 32, 242);

  const meridianFractions = [0.28, 0.72] as const;
  const parallelFractions = [0.3, 0.72] as const;

  return (
    <div className="overflow-hidden rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--surface-muted)]/60 px-3.5 py-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-primary)]">
          Peta Garis Rute Akses Tol
        </span>
        <span className="num-tabular text-[11px] font-semibold text-[var(--ink-secondary)]">
          {route.gateName} ({route.gateKmLabel}) &rarr; {item.hotel.code}
        </span>
      </div>

      <div className="bg-[#F7F3EB]">
        <svg
          viewBox="0 0 640 300"
          className="block h-auto w-full select-none"
          role="img"
          aria-label={`Peta garis rute dari ${route.gateName} menuju ${item.hotel.name} sejauh ${distText} kilometer`}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x="36" y="26" width="568" height="244" rx="6" />
            </clipPath>
          </defs>

          <rect x="0" y="0" width="640" height="300" fill="#F7F3EB" />
          <rect
            x="36"
            y="26"
            width="568"
            height="244"
            rx="6"
            fill="#FAF6EE"
            stroke="#C7BCA9"
            strokeWidth="1.2"
          />

          {meridianFractions.map((frac) => {
            const lng = viewMinLng + (viewMaxLng - viewMinLng) * frac;
            const x = project([midLat, lng]).x;
            return (
              <g key={frac}>
                <line
                  x1={x}
                  y1="26"
                  x2={x}
                  y2="270"
                  stroke="#E5DEC9"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <text
                  x={x}
                  y="19"
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="600"
                  fill="#5A4E40"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {lng.toFixed(3).replace('.', ',')}°BT
                </text>
              </g>
            );
          })}

          {parallelFractions.map((frac) => {
            const lat = viewMaxLat - (viewMaxLat - viewMinLat) * frac;
            const y = project([lat, midLng]).y;
            return (
              <g key={frac}>
                <line
                  x1="36"
                  y1={y}
                  x2="604"
                  y2={y}
                  stroke="#E5DEC9"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <text
                  x="598"
                  y={y - 4}
                  textAnchor="end"
                  fontSize="9"
                  fontWeight="600"
                  fill="#5A4E40"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {Math.abs(lat).toFixed(3).replace('.', ',')}°LS
                </text>
              </g>
            );
          })}

          <g clipPath={`url(#${clipId})`}>
            <polyline
              points={artBaratAttr}
              fill="none"
              stroke="#DDD3C2"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points={artTimurAttr}
              fill="none"
              stroke="#DDD3C2"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points={tollPointsAttr}
              fill="none"
              stroke="#8B5E2E"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points={tollPointsAttr}
              fill="none"
              stroke="#F5EDE0"
              strokeWidth="1.5"
              strokeDasharray="7 5"
              strokeLinecap="round"
            />

            {/* Route casing + main Forest Pine line + directional dashed center */}
            <polyline
              points={routePointsAttr}
              fill="none"
              stroke="#FCFBF7"
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points={routePointsAttr}
              fill="none"
              stroke="#184D39"
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points={routePointsAttr}
              fill="none"
              stroke="#E4F1EB"
              strokeWidth="1.6"
              strokeDasharray="6 8"
              strokeLinecap="round"
            />

            {routePts.slice(1, -1).map((pt, idx) => (
              <circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r="3.2"
                fill="#FCFBF7"
                stroke="#184D39"
                strokeWidth="1.8"
              />
            ))}

            <g transform={`translate(${midInfo.x}, ${midInfo.y}) rotate(${midInfo.angleDeg})`}>
              <polygon
                points="7,0 -5,-5.5 -2.5,0 -5,5.5"
                fill="#FCFBF7"
                stroke="#184D39"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </g>
          </g>

          {/* Distance & ETA pill */}
          <g transform={`translate(${pillCenterX - pillW / 2}, ${pillCenterY - 11})`}>
            <rect width={pillW} height="22" rx="5" fill="#1F1A16" />
            <text
              x={pillW / 2}
              y="14.5"
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#FCFBF7"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {pillLabel}
            </text>
          </g>

          {/* Origin: Toll Gate */}
          <g transform={`translate(${gatePt.x}, ${gatePt.y})`}>
            <polygon
              points="0,-9.5 9.5,0 0,9.5 -9.5,0"
              fill="#E8B84B"
              stroke="#5E3B08"
              strokeWidth="1.8"
            />
            <text
              x="0"
              y="3"
              textAnchor="middle"
              fontSize="7"
              fontWeight="800"
              fill="#1F1A16"
            >
              GT
            </text>
          </g>
          <g transform={`translate(${gateBoxX}, ${gateBoxY})`}>
            <rect
              width={gateBoxW}
              height="21"
              rx="4"
              fill="#FCFBF7"
              stroke="#8B6F43"
              strokeWidth="1.1"
            />
            <text
              x={gateBoxW / 2}
              y="14"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fill="#5E3B08"
            >
              {gateLabel}
            </text>
          </g>

          {/* Destination: Hotel */}
          <g transform={`translate(${hotelPt.x}, ${hotelPt.y})`}>
            <circle r="15" fill="none" stroke="#C9882F" strokeWidth="2.2" />
            <circle r="11.5" fill="#184D39" stroke="#123B2B" strokeWidth="1.6" />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fill="#FFFFFF"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              #{item.rank}
            </text>
          </g>
          <g transform={`translate(${hotelBoxX}, ${hotelBoxY})`}>
            <rect width={hotelBoxW} height="22" rx="4" fill="#184D39" />
            <text
              x={hotelBoxW / 2}
              y="14.5"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fill="#FCFBF7"
            >
              {hotelLabel}
            </text>
          </g>
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--surface-paper)] px-3.5 py-2 text-[11px] text-[var(--ink-secondary)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rotate-45 border border-[#5E3B08] bg-[#E8B84B]" />
            Asal: {route.gateName}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-1 w-4 rounded-full bg-[var(--brand-pine)]" />
            Garis Rute Koridor
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--brand-pine)] ring-2 ring-[#C9882F]" />
            Tujuan: {item.hotel.code}
          </span>
        </div>
        <span className="num-tabular text-[11px] text-[var(--ink-muted)]">
          Koordinat: {item.hotel.latitude.toFixed(4)}, {item.hotel.longitude.toFixed(4)}
        </span>
      </div>
    </div>
  );
}
