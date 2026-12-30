# DESIGN.md: Rute Inap (SPK Rekomendasi Hotel Karawang — Metode MOORA)

**Design Direction:** Consumer-first travel & hotel finder (`Coastal Sky & Crisp White`) paired with a separated technical MOORA analysis laboratory (`/moora` & `/audit`) and a clean drawer-based catalog admin (`/admin`).

## Architecture (Separate Route + 1-Click Context Bridge)

1. **`/` — Cari Hotel (Traveler Surface):** Zero academic/MOORA jargon. Plain-language travel controls (purpose chips, guest capacity, max rate, nearest toll gate, and slide-over filter/priority drawer), clean hotel cards with honest relative `% Cocok` fit score derived from active $Y_i$, and a single sticky interactive toll-corridor map. The step-by-step assistant stays on-demand behind `"Bantu pilihkan"` rather than blocking first load.
2. **`/moora` & `/audit` — Analisis & Audit MOORA (Technical Surface):** Organized into 4 focused tabs (`Ringkasan & Grafik`, `Matriks X, R, V`, `Fluktuasi Bulanan`, `Ekspor & Cetak`). Reads `?source=...&weights=...&period=...&hotel=...&tab=...` so users jumping from `/` keep exact context. Print A4 landscape automatically includes all 4 matrices.
3. **`/admin` — Panel Admin:** 3 sub-tabs (`Katalog Hotel`, `Bobot Default`, `Periode & Revisi`) with a full-width hotel catalog table and a reusable `SlideOverDrawer` for Add/Edit hotel CRUD.

## Color Palette (Coastal Sky & Crisp White — WCAG AA Verified)

| Token | Hex | Role | Verified Contrast |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F8FAFC` | Crisp ice-slate page canvas | `#0F172A` `17.06:1` |
| `--bg-card` | `#FFFFFF` | Card, header, modal & drawer surfaces | `#0F172A` `17.85:1` |
| `--bg-subtle` | `#F1F5F9` | Chips, subtle fills, inactive hovers | `#475569` `6.86:1` |
| `--ink-primary` | `#0F172A` | Headings, hotel names, prices | `17.06:1` on canvas |
| `--ink-secondary` | `#475569` | Body copy, metadata, distances | `7.24:1` on canvas |
| `--ink-muted` | `#64748B` | Captions, subtle labels | `4.76:1` on white |
| `--brand` | `#0369A1` | Primary CTA, active selections, Benefit (`+`) | `5.93:1` w/ `#FFFFFF` |
| `--brand-hover` | `#075985` | Hover state & deep links | `7.56:1` w/ `#FFFFFF` |
| `--brand-deep` | `#0C4A6E` | Technical divisor summary banner | `9.34:1` w/ `#FFFFFF` |
| `--brand-bright` | `#0EA5E9` | Map selection rings, toll accents, focus ring | Decorative / `>= 3:1` |
| `--brand-soft` | `#E0F2FE` | Active tint bg (paired w/ `#075985` ink) | `6.59:1` |
| `--warm-bg` / `--warm-ink` | `#FFFBEB` / `#B45309` | Star rating badge & warm companion | `4.84:1` |
| `--cost` | `#BE123C` | Cost (`-`), negative $Y_i$, destructive guards | `5.72:1` on `#FFF1F2` |
| `--border-hairline` | `#E2E8F0` | Subtle card & row dividers | Quiet separation |
| `--border-strong` | `#94A3B8` | Control hover / focus emphasis | Structural guide |

## Typography & Spacing

- **Font:** `Plus Jakarta Sans` (locally bundled via `@fontsource/plus-jakarta-sans`, 400–700) across UI and headings; `font-variant-numeric: tabular-nums` for prices, distances, ratings, and 4-decimal MOORA values.
- **Radii:** Cards `12px`, inputs/buttons/chips `8px`, badges `6px`, search header `16px`.
- **Elevation:** Flat white surfaces with hairline borders and soft neutral shadows (`0 1px 2px rgba(15,23,42,0.04)`).
- **Motion:** Transitions limited to `color`, `background-color`, `border-color`, `opacity`, and `grid-template-rows` accordions using `cubic-bezier(0.22, 1, 0.36, 1)` with full `prefers-reduced-motion` support.
