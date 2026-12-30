interface RuteInapMarkProps {
  className?: string;
}

/**
 * Rute Inap brand mark — Concept 4A "Pin-Bed Menyatu":
 * Monoline map pin whose mattress bar bridges directly into the pin walls.
 */
export function RuteInapMark({ className = 'h-7 w-7' }: RuteInapMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M32 56C32 56 11 40.2 11 26C11 14.7 20.4 6 32 6C43.6 6 53 14.7 53 26C53 40.2 32 56 32 56Z"
        stroke="currentColor"
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 32H51.5"
        stroke="currentColor"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M20 32V21.5"
        stroke="currentColor"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M27.5 27.5H39.5C41.8 27.5 43.5 29.3 43.5 31.5"
        stroke="currentColor"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <rect
        x="24.5"
        y="21.8"
        width="6.2"
        height="4.4"
        rx="2.2"
        fill="currentColor"
      />
    </svg>
  );
}

function escapeAttr(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * HTML template for Leaflet divIcon displaying an animated Rute Inap 4A pin
 * with expanding radar rings pointing straight at the exact hotel coordinate.
 */
export function buildMapBeaconHtml(label: string): string {
  return `
    <div class="map-beacon-wrap">
      <span class="map-beacon-ring" aria-hidden="true"></span>
      <span class="map-beacon-ring is-delay" aria-hidden="true"></span>
      <span class="map-beacon-core" aria-hidden="true"></span>
      <div class="map-pin-float">
        <span class="map-pin-label">${escapeAttr(label)}</span>
        <svg class="map-pin-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path class="map-pin-svg-halo" d="M32 56C32 56 11 40.2 11 26C11 14.7 20.4 6 32 6C43.6 6 53 14.7 53 26C53 40.2 32 56 32 56Z" />
          <path d="M32 56C32 56 11 40.2 11 26C11 14.7 20.4 6 32 6C43.6 6 53 14.7 53 26C53 40.2 32 56 32 56Z" stroke="currentColor" stroke-width="5" stroke-linejoin="round" />
          <path d="M12.5 32H51.5" stroke="currentColor" stroke-width="4.4" stroke-linecap="round" />
          <path d="M20 32V21.5" stroke="currentColor" stroke-width="4.4" stroke-linecap="round" />
          <path d="M27.5 27.5H39.5C41.8 27.5 43.5 29.3 43.5 31.5" stroke="currentColor" stroke-width="4.4" stroke-linecap="round" />
          <rect x="24.5" y="21.8" width="6.2" height="4.4" rx="2.2" fill="currentColor" />
        </svg>
      </div>
    </div>
  `;
}
