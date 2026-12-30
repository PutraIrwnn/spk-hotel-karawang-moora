import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Route,
  WifiOff,
} from 'lucide-react';
import { formatDecimal4, formatRupiah } from '@shared/moora.ts';
import { TOLL_GATES } from '@shared/rubric.ts';
import type { MooraHotelResult } from '@shared/types.ts';
import { getGoogleMapsDirectionsUrl } from '../lib/hotelDossier.ts';
import {
  computeMatchPercent,
  estimateDriveMinutes,
  formatGateShort,
} from '../lib/hotelMatch.ts';
import { getHotelVisualProfile } from '../lib/hotelVisuals.ts';
import { buildMapBeaconHtml } from './RuteInapMark.tsx';

interface KarawangCorridorMapProps {
  results: MooraHotelResult[];
  allGlobalResults?: readonly MooraHotelResult[];
  selectedCode: string | null;
  hoveredCode?: string | null;
  onHoverHotel?: (code: string | null) => void;
  onSelectHotel: (code: string) => void;
  onOpenDetail?: (code: string) => void;
  compact?: boolean;
  showTechnicalScore?: boolean;
}

const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ESRI_STREET_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

function formatCompactPrice(rateIdr: number): string {
  if (rateIdr >= 1_000_000) {
    const jt = (rateIdr / 1_000_000).toFixed(rateIdr % 100_000 === 0 ? 1 : 2);
    return `${jt.replace('.', ',')}jt`;
  }
  return `${Math.round(rateIdr / 1000)}rb`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function KarawangCorridorMap({
  results,
  allGlobalResults,
  selectedCode,
  hoveredCode,
  onHoverHotel,
  onSelectHotel,
  onOpenDetail,
  compact = false,
  showTechnicalScore = false,
}: KarawangCorridorMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersByCodeRef = useRef<Map<string, L.Marker>>(new Map());
  const routeLineRef = useRef<L.Polyline | null>(null);
  const popupRef = useRef<L.Popup | null>(null);
  const tileErrorCountRef = useRef(0);
  const activeTileProviderRef = useRef<'osm' | 'esri'>('osm');
  const hasUserInteractedRef = useRef(false);
  const prevSelectedCodeRef = useRef<string | null>(selectedCode);

  const [tileOffline, setTileOffline] = useState(false);
  const [mapZoom, setMapZoom] = useState(13);

  const selectedItem =
    results.find((r) => r.hotel.code === selectedCode) ?? results[0] ?? null;

  const onSelectRef = useRef(onSelectHotel);
  onSelectRef.current = onSelectHotel;

  const onHoverRef = useRef(onHoverHotel);
  onHoverRef.current = onHoverHotel;

  const onOpenDetailRef = useRef(onOpenDetail);
  onOpenDetailRef.current = onOpenDetail;

  const buildPopupHtml = useCallback(
    (item: MooraHotelResult): string => {
      const visual = getHotelVisualProfile(item.hotel);
      const matchPct = computeMatchPercent(item, allGlobalResults ?? results);
      const driveMins = estimateDriveMinutes(item.hotel.tollDistanceKm);
      const distLabel = item.hotel.tollDistanceKm.toFixed(1).replace('.', ',');
      const ratingLabel = item.hotel.reviewRating.toFixed(1).replace('.', ',');
      const badge = showTechnicalScore
        ? `Yi ${formatDecimal4(item.yi)}`
        : `${matchPct}% Cocok`;

      return `
        <div style="background:#ffffff;">
          <div style="position:relative;height:96px;background:#f1f5f9;overflow:hidden;">
            <img src="${escapeHtml(visual.src)}" alt="${escapeHtml(item.hotel.name)}" style="width:100%;height:100%;object-fit:cover;display:block;" />
            <span style="position:absolute;left:8px;top:8px;background:#0369a1;color:#fff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:6px;">#${item.rank} · ${escapeHtml(badge)}</span>
          </div>
          <div style="padding:10px 12px;">
            <div style="font-size:13px;font-weight:700;color:#0f172a;line-height:1.25;">${escapeHtml(item.hotel.name)}</div>
            <div style="font-size:11px;color:#475569;margin-top:3px;">★${item.hotel.starClass} (${ratingLabel}) · ${distLabel} km (±${driveMins} mnt)</div>
            <div style="font-size:11px;color:#64748b;margin-top:1px;">${escapeHtml(formatGateShort(item.hotel.nearestTollGate))}</div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:9px;padding-top:8px;border-top:1px solid #f1f5f9;">
              <div>
                <div style="font-size:13.5px;font-weight:700;color:#0f172a;font-variant-numeric:tabular-nums;">${escapeHtml(formatRupiah(item.hotel.roomRateIdr))}</div>
                <div style="font-size:10px;color:#64748b;">per malam</div>
              </div>
              ${
                onOpenDetailRef.current
                  ? `<button type="button" data-open-hotel="${escapeHtml(item.hotel.code)}" style="background:#0369a1;color:#fff;border:0;border-radius:7px;padding:6px 10px;font-size:11px;font-weight:600;cursor:pointer;">Lihat Detail</button>`
                  : ''
              }
            </div>
          </div>
        </div>
      `;
    },
    [allGlobalResults, results, showTechnicalScore],
  );

  const openHotelPopup = useCallback(
    (item: MooraHotelResult, zoomIn: boolean) => {
      const map = mapInstanceRef.current;
      if (!map) return;

      const targetLatLng = L.latLng(item.hotel.latitude, item.hotel.longitude);

      if (zoomIn) {
        map.flyTo(targetLatLng, Math.max(map.getZoom(), 15), {
          duration: 0.65,
          easeLinearity: 0.25,
        });
      }

      if (!popupRef.current) {
        popupRef.current = L.popup({
          className: 'hotel-map-popup',
          offset: [0, -56],
          autoPan: true,
          autoPanPadding: [30, 30],
          closeButton: true,
        });
      }

      popupRef.current
        .setLatLng(targetLatLng)
        .setContent(buildPopupHtml(item))
        .openOn(map);
    },
    [buildPopupHtml],
  );

  const fitAllResults = useCallback(
    (animate = true) => {
      const map = mapInstanceRef.current;
      if (!map || results.length === 0) return;

      if (popupRef.current) {
        map.closePopup(popupRef.current);
      }

      const pts: L.LatLngExpression[] = results.map((r) => [
        r.hotel.latitude,
        r.hotel.longitude,
      ]);
      pts.push([
        TOLL_GATES['GT Karawang Barat'].latitude,
        TOLL_GATES['GT Karawang Barat'].longitude,
      ]);
      pts.push([
        TOLL_GATES['GT Karawang Timur'].latitude,
        TOLL_GATES['GT Karawang Timur'].longitude,
      ]);

      map.flyToBounds(L.latLngBounds(pts), {
        padding: [36, 36],
        maxZoom: 14,
        animate,
        duration: 0.65,
      });
    },
    [results],
  );

  // Initialize Leaflet map once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: [-6.332, 107.295],
      zoom: 13,
      zoomControl: false,
      scrollWheelZoom: true,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);
    map.on('zoomend', () => setMapZoom(map.getZoom()));

    // Wire clicks on popup CTA button cleanly
    map.on('popupopen', (e) => {
      const el = e.popup.getElement();
      if (!el) return;
      const btn = el.querySelector<HTMLButtonElement>('[data-open-hotel]');
      if (btn) {
        btn.onclick = () => {
          const code = btn.getAttribute('data-open-hotel');
          if (code && onOpenDetailRef.current) {
            onOpenDetailRef.current(code);
          }
        };
      }
    });

    const attachTiles = (provider: 'osm' | 'esri') => {
      activeTileProviderRef.current = provider;
      tileErrorCountRef.current = 0;

      const tileUrl = provider === 'osm' ? OSM_URL : ESRI_STREET_URL;
      const attribution =
        provider === 'osm'
          ? '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
          : 'Tiles &copy; Esri';

      const layer = L.tileLayer(tileUrl, {
        attribution,
        maxZoom: 19,
      });

      layer.on('tileload', () => setTileOffline(false));
      layer.on('tileerror', () => {
        tileErrorCountRef.current += 1;
        if (tileErrorCountRef.current >= 4) {
          if (activeTileProviderRef.current === 'osm') {
            map.removeLayer(layer);
            attachTiles('esri');
          } else {
            setTileOffline(true);
          }
        }
      });

      layer.addTo(map);
    };

    attachTiles('osm');

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
      routeLineRef.current = null;
      popupRef.current = null;
    };
  }, []);

  // Initial fit & refit when filtered hotel list size changes
  useEffect(() => {
    fitAllResults(false);
  }, [results.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Smooth zoom-in & open popup whenever selected hotel changes via card/pin click
  useEffect(() => {
    if (prevSelectedCodeRef.current === selectedCode) return;
    prevSelectedCodeRef.current = selectedCode;
    if (!hasUserInteractedRef.current && !selectedCode) return;
    if (selectedItem && hasUserInteractedRef.current) {
      openHotelPopup(selectedItem, true);
    }
    hasUserInteractedRef.current = true;
  }, [selectedCode, selectedItem, openHotelPopup]);

  // Sync markers, toll gates, and zoom-aware anti-overlap
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markersByCodeRef.current.clear();
    if (routeLineRef.current) {
      map.removeLayer(routeLineRef.current);
      routeLineRef.current = null;
    }

    const gates = [
      TOLL_GATES['GT Karawang Barat'],
      TOLL_GATES['GT Karawang Timur'],
    ];
    for (const gate of gates) {
      const shortName =
        gate.name === 'GT Karawang Barat' ? 'GT Krw Barat' : 'GT Krw Timur';
      const icon = L.divIcon({
        className: 'leaflet-hotel-marker',
        html: `<div class="toll-map-pin"><span class="toll-map-dot"></span><span>${escapeHtml(shortName)}</span></div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker([gate.latitude, gate.longitude], {
        icon,
        interactive: false,
        zIndexOffset: -50,
      }).addTo(group);
    }

    if (selectedItem) {
      const gate = TOLL_GATES[selectedItem.hotel.nearestTollGate];
      routeLineRef.current = L.polyline(
        [
          [gate.latitude, gate.longitude],
          [selectedItem.hotel.latitude, selectedItem.hotel.longitude],
        ],
        {
          color: '#0369A1',
          weight: 3,
          opacity: 0.85,
          dashArray: '7 7',
          className: 'map-route-flow',
        },
      ).addTo(map);
    }

    const showAllPills = mapZoom >= 14;

    const nodes = results.map((item) => {
      const pt = map.latLngToContainerPoint([
        item.hotel.latitude,
        item.hotel.longitude,
      ]);
      const isSelected = item.hotel.code === selectedItem?.hotel.code;
      const isTop1 = item.rank === 1;
      const asPill = showAllPills || isSelected || isTop1;
      const priceText = formatCompactPrice(item.hotel.roomRateIdr);
      const label = isTop1 ? `#1 · ${priceText}` : priceText;
      const w = asPill ? Math.max(54, label.length * 6.4 + 18) : 26;
      const h = 24;
      return {
        item,
        isSelected,
        isTop1,
        asPill,
        label,
        ax: pt.x,
        ay: pt.y,
        x: pt.x,
        y: pt.y,
        w,
        h,
      };
    });

    for (let iter = 0; iter < 30; iter++) {
      let moved = false;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i]!;
          const b = nodes[j]!;
          const reqW = (a.w + b.w) / 2 + 5;
          const reqH = (a.h + b.h) / 2 + 5;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const ox = reqW - Math.abs(dx);
          const oy = reqH - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            moved = true;
            if (oy <= ox) {
              const push = oy * 0.45;
              const s = dy === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dy);
              a.y -= s * push;
              b.y += s * push;
            } else {
              const push = ox * 0.45;
              const s = dx === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dx);
              a.x -= s * push;
              b.x += s * push;
            }
          }
        }
      }
      if (!moved) break;
    }

    for (const node of nodes) {
      const { item, isSelected, isTop1, asPill, label } = node;

      if (isSelected) {
        const beaconIcon = L.divIcon({
          className: 'leaflet-hotel-marker',
          html: buildMapBeaconHtml(label),
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const selectedMarker = L.marker(
          [item.hotel.latitude, item.hotel.longitude],
          {
            icon: beaconIcon,
            zIndexOffset: 1100,
          },
        );

        selectedMarker.on('click', () => {
          hasUserInteractedRef.current = true;
          onSelectRef.current(item.hotel.code);
          openHotelPopup(item, true);
        });
        selectedMarker.on('mouseover', () => onHoverRef.current?.(item.hotel.code));
        selectedMarker.on('mouseout', () => onHoverRef.current?.(null));

        selectedMarker.addTo(group);
        markersByCodeRef.current.set(item.hotel.code, selectedMarker);
        continue;
      }

      const shifted = Math.hypot(node.x - node.ax, node.y - node.ay) > 4;

      if (shifted) {
        L.circleMarker([item.hotel.latitude, item.hotel.longitude], {
          radius: 3.5,
          color: '#FFFFFF',
          weight: 1.5,
          fillColor: '#0369A1',
          fillOpacity: 1,
          interactive: false,
        }).addTo(group);
      }

      const displayLatLng = shifted
        ? map.containerPointToLatLng([node.x, node.y])
        : L.latLng(item.hotel.latitude, item.hotel.longitude);

      const html = asPill
        ? `<div class="${['hotel-map-pill', isTop1 ? 'is-top' : ''].filter(Boolean).join(' ')}">${escapeHtml(label)}</div>`
        : `<div class="${['hotel-map-dot', isTop1 ? 'is-top' : ''].filter(Boolean).join(' ')}">${item.rank}</div>`;

      const icon = L.divIcon({
        className: 'leaflet-hotel-marker',
        html,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker(displayLatLng, {
        icon,
        zIndexOffset: isTop1 ? 500 : asPill ? 200 : 100,
      });

      marker.on('click', () => {
        hasUserInteractedRef.current = true;
        onSelectRef.current(item.hotel.code);
        openHotelPopup(item, true);
      });
      marker.on('mouseover', () => onHoverRef.current?.(item.hotel.code));
      marker.on('mouseout', () => onHoverRef.current?.(null));

      marker.addTo(group);
      markersByCodeRef.current.set(item.hotel.code, marker);
    }
  }, [results, selectedItem, mapZoom, openHotelPopup]);

  // Lightweight flicker-free hover highlight sync from hotel cards -> map pins
  useEffect(() => {
    for (const [code, marker] of markersByCodeRef.current.entries()) {
      const el = marker.getElement();
      if (!el) continue;
      const target = el.querySelector('.hotel-map-pill, .hotel-map-dot');
      if (target) {
        target.classList.toggle('is-hovered', code === hoveredCode);
      }
    }
  }, [hoveredCode]);

  return (
    <section
      className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]"
      aria-label="Peta interaktif lokasi hotel Karawang"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
        <div>
          <h3 className="text-sm font-bold text-[var(--ink-primary)]">
            Peta Lokasi Hotel
          </h3>
          <p className="text-[11px] text-[var(--ink-muted)]">
            Klik titik hotel untuk zoom &amp; lihat detail langsung
          </p>
        </div>

        <button
          type="button"
          onClick={() => fitAllResults(true)}
          className="min-h-8 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-secondary)] transition-colors hover:border-[var(--brand-border)] hover:text-[var(--brand-ink)]"
        >
          <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
          Tampilkan semua
        </button>
      </div>

      <div className="relative h-[420px] w-full sm:h-[460px]">
        <div ref={mapContainerRef} className="h-full w-full" />

        {tileOffline && (
          <div className="pointer-events-none absolute left-3 top-3 z-[400] inline-flex items-center gap-1.5 rounded-lg border border-[var(--warm-border)] bg-[var(--warm-bg)]/95 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--warm-ink)] shadow-sm">
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Peta jalan butuh koneksi internet</span>
          </div>
        )}
      </div>

      {selectedItem && (() => {
        const selectedVisual = getHotelVisualProfile(selectedItem.hotel);
        const matchPct = computeMatchPercent(
          selectedItem,
          allGlobalResults ?? results,
        );
        const driveMins = estimateDriveMinutes(selectedItem.hotel.tollDistanceKm);
        return (
          <div
            className={`flex gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-3.5 ${
              compact ? 'flex-col items-stretch' : 'flex-col sm:flex-row sm:items-center sm:justify-between'
            }`}
          >
            <div className="flex items-center gap-3">
              <img
                src={selectedVisual.src}
                alt={selectedVisual.alt}
                className="h-14 w-20 shrink-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] object-cover"
              />
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="num-tabular inline-flex items-center rounded-md bg-[var(--brand-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--brand-ink)]">
                    #{selectedItem.rank} ·{' '}
                    {showTechnicalScore
                      ? `Yi ${formatDecimal4(selectedItem.yi)}`
                      : `${matchPct}% Cocok`}
                  </span>
                  <span className="num-tabular text-[11px] font-bold text-[var(--ink-primary)]">
                    {formatRupiah(selectedItem.hotel.roomRateIdr)}
                    <span className="font-normal text-[var(--ink-muted)]">/mlm</span>
                  </span>
                </div>
                <div className="truncate text-sm font-bold text-[var(--ink-primary)]">
                  {selectedItem.hotel.name}
                </div>
                <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-[var(--ink-muted)]" aria-hidden="true" />
                    {selectedItem.hotel.area}
                  </span>
                  <span className="num-tabular inline-flex items-center gap-1">
                    <Navigation className="h-3 w-3 text-[var(--ink-muted)]" aria-hidden="true" />
                    {selectedItem.hotel.tollDistanceKm.toFixed(1).replace('.', ',')} km (±{driveMins} mnt) ·{' '}
                    {formatGateShort(selectedItem.hotel.nearestTollGate)}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenDetail && (
                <button
                  type="button"
                  onClick={() => onOpenDetail(selectedItem.hotel.code)}
                  className="min-h-10 flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] sm:flex-initial"
                >
                  <Route className="h-3.5 w-3.5" aria-hidden="true" />
                  Detail &amp; Rute
                </button>
              )}
              <a
                href={getGoogleMapsDirectionsUrl(selectedItem.hotel)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-10 inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-border)] hover:bg-[var(--brand-soft)]/60 hover:text-[var(--brand-ink)]"
              >
                Google Maps
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        );
      })()}
    </section>
  );
}
