# DESIGN.md: SPK Rekomendasi Hotel Karawang (Metode MOORA)

**Design Read:** Reading this as: Multi-criteria hotel decision support & academic MOORA audit ledger for Karawang travelers and university evaluators, in a Warm Editorial Hospitality & Swiss Data-Ledger style, dial ENERGY 2 / RHYTHM 2 / MOTION 1.

**Dials:** `ENERGY 2 / RHYTHM 2 / MOTION 1`
- **ENERGY 2 (Balanced):** Authoritative serif headlines paired with disciplined warm vellum surfaces and tabular data, stronger contrast than plain utility forms without flashy agency chrome.
- **RHYTHM 2 (Consistent with purposeful breaks):** The Rank #1 recommendation earns a fuller editorial flagship layout while ranks #2..#N stack compactly; sticky preference rail on desktop transitions cleanly to vertical decision-first stacking on narrow screens.
- **MOTION 1 (Minimal purposeful state transitions):** Calm UI without idle loops; transitions appear only on hover focus states and the `grid-template-rows` MOORA score breakdown accordion.

## Color Palette (2 Core + 1 Deliberate Accent + Tinted Neutrals)

| Token | Hex | Purpose | Verified Contrast |
| :--- | :--- | :--- | :--- |
| `--surface-canvas` | `#F8F4EC` | Warm linen page base separating editorial panels from screen glare | Ink primary `15.72:1` |
| `--surface-paper` | `#FCFBF7` | Archival vellum surface for cards and audit matrix tables | Ink primary `16.8:1` |
| `--surface-muted` | `#EDE6DA` | Secondary bands, table footers, and inactive tag fills | Secondary `7.27:1` / Muted `6.22:1` |
| `--ink-primary` | `#1F1A16` | Espresso charcoal headings, hotel names, and primary values | `15.72:1` on canvas |
| `--ink-secondary` | `#52473E` | Subheadings, table labels, and secondary metrics | `7.27:1` on muted |
| `--ink-muted` | `#5C5147` | Captions, metadata timestamps, and unit labels | `6.22:1` on muted |
| `--brand-pine` | `#184D39` | Core 1: primary CTAs, active tabs, positive `Y_i`, Benefit (`+`) bar | `9.72:1` w/ `#FFFFFF`, `8.37:1` on `#E4F1EB` |
| `--cost-terracotta` | `#8C2D14` | Core 2: Cost (`-`) criteria, negative `Y_i` (`A7`), destructive guards | `8.40:1` w/ `#FFFFFF`, `6.97:1` on `#F9E6E0` |
| `--accent-amber` | `#C9882F` / `#5E3B08` | Deliberate accent: Rank #1 selection ring, toll gate markers, fallback notice | `8.48:1` (`#5E3B08` on `#F7ECCF`) |
| `--border-hairline` | `#D5CBBA` | Non-interactive structural card & table cell dividers | Subtle structural separation |
| `--border-strong` | `#786B5E` | Interactive button, input, and `<select>` borders (WCAG 1.4.11 >= 3:1) | `4.17:1` against `#EDE6DA` |

## Identity Motif & Visual Hierarchy Decisions (R-31 Reasons)

1. **Identity Motif (`Benefit (+) vs Cost (-) Contribution Bar` + `100% Weight Strip`):** Each hotel row carries a paired emerald-pine (`Benefit`) vs terracotta (`Cost`) proportion bar derived from its real MOORA `benefitSum` and `costSum`, complemented by a live 100% segmented criterion strip in the Traveler header so the math behind the ranking is visible at a glance.
2. **Typography (`Fraunces` + `Plus Jakarta Sans`):** Bundled locally via `@fontsource`; `Fraunces` anchors hotel names and academic headers with editorial hospitality warmth, while `Plus Jakarta Sans` with `font-variant-numeric: tabular-nums` aligns currency, vector divisors, and 4-decimal `Y_i` columns cleanly.
3. **Typography Logo Over Assumed Emblem (R-23):** The masthead renders crisp `Fraunces` wordmark typography plus the real dataset identifier (`SI24A · MOORA`) rather than an assumed app icon.
4. **Border Radius Scale (R-11):** `12px` for structural panels/cards, `8px` for inputs and interactive action buttons, and `4px` for compact matrix codes (`A3`, `C1`) so controls never collapse into uniform pill chrome.
5. **Elevation & Focus (R-12, R-32):** Panels remain grounded on warm paper with hairline borders and zero drop-shadow glow; focus visibility uses high-contrast `2px` `--brand-pine` outlines across all keyboard-reachable controls.
6. **Minimum 44px Interactive Touch Targets (R-03):** All buttons, navigation tabs, inputs, `<select>` dropdowns, checkbox labels, and SVG map hotel pins provide >= `44px` hit dimensions across breakpoints.
7. **Cartographic Coordinate Graticule Map (R-07):** The Karawang Toll Corridor SVG replaces stock square grids with real projected latitude/longitude graticule markings (`6,31°LS`..`6,35°LS`, `107,28°BT`..`107,40°BT`) computed directly from `projectKarawangCoordToSvg`.
