import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { WifiOff } from 'lucide-react';
import type { MooraHotelResult } from '@shared/types.ts';
import type { HotelRouteProfile } from '../lib/hotelDossier.ts';
import { buildMapBeaconHtml } from './RuteInapMark.tsx';

interface HotelRouteMapProps {
  item: MooraHotelResult;
  route: HotelRouteProfile;
}

const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ESRI_STREET_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function HotelRouteMap({ item, route }: HotelRouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayRef = useRef<L.LayerGroup | null>(null);
  const tileErrorsRef = useRef(0);
  const providerRef = useRef<'osm' | 'esri'>('osm');
  const [tileOffline, setTileOffline] = useState(false);

  const distText = item.hotel.tollDistanceKm.toFixed(1).replace('.', ',');

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: route.hotelCoord,
      zoom: 14,
      zoomControl: false,
      scrollWheelZoom: true,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    const attachTiles = (provider: 'osm' | 'esri') => {
      providerRef.current = provider;
      tileErrorsRef.current = 0;

      const url = provider === 'osm' ? OSM_URL : ESRI_STREET_URL;
      const layer = L.tileLayer(url, {
        attribution:
          provider === 'osm'
            ? '&copy; OpenStreetMap'
            : 'Tiles &copy; Esri',
        maxZoom: 19,
      });

      layer.on('tileload', () => setTileOffline(false));
      layer.on('tileerror', () => {
        tileErrorsRef.current += 1;
        if (tileErrorsRef.current >= 4) {
          if (providerRef.current === 'osm') {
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
    mapRef.current = map;
    overlayRef.current = group;

    const t = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = overlayRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const polyline = L.polyline([route.gateCoord, route.hotelCoord], {
      color: '#0369A1',
      weight: 4,
      opacity: 0.9,
      dashArray: '7 7',
      className: 'map-route-flow',
    }).addTo(group);

    const gateIcon = L.divIcon({
      className: 'leaflet-hotel-marker',
      html: `<div class="toll-map-pin"><span class="toll-map-dot"></span><span>${escapeHtml(route.gateName)}</span></div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    L.marker(route.gateCoord, { icon: gateIcon, interactive: false }).addTo(group);

    const hotelShort =
      item.hotel.name.length > 24 ? `${item.hotel.name.slice(0, 22)}...` : item.hotel.name;
    const hotelIcon = L.divIcon({
      className: 'leaflet-hotel-marker',
      html: buildMapBeaconHtml(`#${item.rank} · ${hotelShort}`),
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    L.marker(route.hotelCoord, { icon: hotelIcon, zIndexOffset: 500 }).addTo(group);

    const bounds = polyline.getBounds();
    map.fitBounds(bounds, { padding: [52, 52], maxZoom: 15, animate: false });
    window.setTimeout(() => map.invalidateSize(), 100);
  }, [item.hotel.code, item.hotel.name, item.rank, route]);

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3.5 py-2.5">
        <span className="text-xs font-bold text-[var(--ink-primary)]">
          Peta Rute dari Pintu Tol
        </span>
        <span className="num-tabular text-[11px] font-semibold text-[var(--ink-secondary)]">
          {route.gateName} · {distText} km (±{route.estimatedMinutes} mnt)
        </span>
      </div>

      <div className="relative h-[260px] w-full sm:h-[290px]">
        <div ref={containerRef} className="h-full w-full" />
        {tileOffline && (
          <div className="pointer-events-none absolute left-3 top-3 z-[400] inline-flex items-center gap-1.5 rounded-lg border border-[var(--warm-border)] bg-[var(--warm-bg)]/95 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--warm-ink)] shadow-sm">
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Peta jalan butuh koneksi internet</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 py-2 text-[11px] text-[var(--ink-secondary)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rotate-45 border border-[#B45309] bg-[#F59E0B]" />
            Asal: {route.gateName}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-1 w-4 rounded-full bg-[var(--brand)]" />
            Rute ke Hotel
          </span>
        </div>
        <span className="num-tabular text-[11px] text-[var(--ink-muted)]">
          {item.hotel.latitude.toFixed(4)}, {item.hotel.longitude.toFixed(4)}
        </span>
      </div>
    </div>
  );
}
