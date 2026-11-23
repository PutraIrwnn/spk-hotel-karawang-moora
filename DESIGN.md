# DESIGN.md: SPK Rekomendasi Hotel Karawang (Metode MOORA)

**Design Read:** Reading this as: Multi-criteria hotel decision support & academic MOORA audit ledger for Karawang travelers and university evaluators, in a Swiss Editorial Monograph & Hospitality Dossier style (Tablet Hotels x OECD Better Life Index), dial ENERGY 2 / RHYTHM 3 / MOTION 1.

**Dials:** `ENERGY 2 / RHYTHM 3 / MOTION 1`
- **ENERGY 2 (Balanced):** Open canvas linen ground contrasted cleanly with a single dark pine `#184D39` focal monolith per screen and `2px` architectural espresso rules (`#1F1A16`).
- **RHYTHM 3 (Asymmetric, mixed compositions):** Removes monotonous nested rounded cards. Publication masthead (`2-tier`), unboxed hero spread alongside a dark pine `#01` monolith, live equalizer slider rows (`divide-y`), interactive above-the-fold map/chart stage, and numbered (`01..10`) dossier rank ledger.
- **MOTION 1 (Minimal purposeful transitions):** Static grounded ledger; smooth transitions appear only on hover focus states and the `grid-template-rows` MOORA score breakdown drawer.

## Color Palette (2 Core + 1 Deliberate Accent + Tinted Neutrals)

| Token | Hex | Purpose | Verified Contrast |
| :--- | :--- | :--- | :--- |
| `--surface-canvas` | `#F8F4EC` | Open editorial linen canvas ground | Ink primary `15.72:1` |
| `--surface-paper` | `#FCFBF7` | Ledger sheet surface for structured tables and drawers | Ink primary `16.8:1` |
| `--surface-muted` | `#EDE6DA` | Secondary strip fills, inactive chips, and footer grounds | Secondary `7.27:1` / Muted `6.22:1` |
| `--ink-primary` | `#1F1A16` | Espresso charcoal headings, `2px` architectural top rules, active nav tabs | `16.66:1` w/ `#FCFBF7` |
| `--ink-secondary` | `#52473E` | Subheadings, table labels, and secondary metrics | `7.27:1` on muted |
| `--ink-muted` | `#5C5147` | Masthead metadata, captions, and unit labels | `6.22:1` on muted |
| `--brand-pine` | `#184D39` | Core 1: `#01` Podium Monolith, Audit Vector Divisor Monolith, Benefit (`+`) | `9.39:1` w/ `#FCFBF7`, `8.27:1` w/ `#F7ECCF` |
| `--cost-terracotta` | `#8C2D14` | Core 2: Cost (`-`) criteria, negative `Y_i` (`A7`), destructive guards | `8.40:1` w/ `#FFFFFF`, `6.97:1` on `#F9E6E0` |
| `--accent-amber` | `#E8B84B` / `#F7ECCF` / `#5E3B08` | Deliberate accent: active monolith button, toll gates, selection ring | `9.35:1` (`#1F1A16` on `#E8B84B`), `8.48:1` (`#5E3B08` on `#F7ECCF`) |
| `--border-hairline` | `#D5CBBA` | Horizontal ledger row dividers | Structural grid guide |
| `--border-strong` | `#786B5E` | Interactive inputs, selects, buttons (WCAG 1.4.11 >= 3:1) | `4.71:1` on canvas |

## Identity Motif & Visual Decisions (R-31 Reasons)

1. **Dark Forest Pine Monolith (Single Focal Point):** Grounding the Rank `#01` winner dossier on `/` and the Active Divisor Strip on `/audit` in `#184D39` breaks visual monotony and directs attention immediately to the MOORA outcome.
2. **Oversized `01..10` Serif Numerals + Inline `Benefit (+)` vs `Cost (-)` Meters:** Hotel rows drop bordered sub-boxes in favor of open newspaper ledger dividers where two-digit serif numbers and paired horizontal meters convey why each hotel ranks where it does.
3. **Typography (`Fraunces` + `Plus Jakarta Sans`):** Bundled locally via `@fontsource`; editorial `Fraunces` gives prominence to hotel titles and percentage readouts while `Plus Jakarta Sans` `tabular-nums` locks 4-decimal MOORA values.
4. **Sharp Architectural Radii (R-11):** Structural dossier sections use crisp `2px–4px` rules (`border-top: 2px solid #1F1A16`), controls use `6px` (`rounded-md`), and compact matrix codes use `3px`–`4px`.
5. **Minimum 44px Interactive Touch Targets (R-03):** Navigation buttons, selects, preset cells, facility checkboxes, accordion triggers, and SVG corridor pins (`r="22"`) enforce `>= 44px` hit sizes across phone, tablet, and desktop breakpoints.
6. **Cartographic Coordinate Graticule Map Above the Fold (R-07):** Placing the `KarawangCorridorMap` and `DivergingYiChart` stage above the dossier list lets slider adjustments visibly update corridor pins and $Y_i$ bars without scrolling away from controls.

7. **Editorial Architectural Plates & Preset Vignettes (R-22, R-38):** Offline bundled print-style illustrations (`corridor-hero.jpg`, `hotel-business.jpg`, `hotel-city.jpg`, `hotel-resort.svg`, `hotel-boutique.svg`) plus 4 SVG preset vignettes (`PresetVignette.tsx`) share the exact `#F8F4EC` / `#184D39` / `#8C2D14` / `#E8B84B` / `#1F1A16` palette, depict travelers, Karawang highway corridor, and 4 hotel typologies honestly via `Ilustrasi Tipologi` labels, and adapt automatically for Admin-added hotels.
