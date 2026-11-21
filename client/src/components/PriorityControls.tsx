import { AlertTriangle, Check, Filter, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { formatRupiah } from '@shared/moora.ts';
import {
  CRITERIA_DEFINITIONS,
  FACILITY_CATALOG,
  TRAVELER_PRESETS,
} from '@shared/rubric.ts';
import type { FacilityKey, TollGateName } from '@shared/types.ts';
import { useAppState } from '../context/AppStateContext.tsx';

const RATE_OPTIONS: readonly { label: string; value: number | null }[] = [
  { label: 'Semua Tarif', value: null },
  { label: 'Maks. Rp 350.000', value: 350_000 },
  { label: 'Maks. Rp 500.000', value: 500_000 },
  { label: 'Maks. Rp 700.000', value: 700_000 },
  { label: 'Maks. Rp 900.000', value: 900_000 },
];

const STAR_OPTIONS: readonly { label: string; value: number }[] = [
  { label: 'Semua Bintang', value: 0 },
  { label: 'Minimal ★ 3', value: 3 },
  { label: 'Minimal ★ 4', value: 4 },
  { label: 'Hanya ★ 5', value: 5 },
];

export function PriorityControls() {
  const {
    traveler,
    travelerEvaluation,
    setPriorityAt,
    applyPreset,
    setFilters,
    setRequestedMode,
    resetTravelerSession,
  } = useAppState();

  const toggleFacility = (key: FacilityKey) => {
    setFilters((prev) => {
      const exists = prev.requiredFacilities.includes(key);
      return {
        ...prev,
        requiredFacilities: exists
          ? prev.requiredFacilities.filter((f) => f !== key)
          : [...prev.requiredFacilities, key],
      };
    });
  };

  const integerPcts = travelerEvaluation?.integerPcts ?? [25, 20, 15, 25, 15];
  const isAllZero = travelerEvaluation?.isAllZero ?? false;

  return (
    <aside className="space-y-5" aria-label="Panel preferensi dan filter wisatawan">
      {/* Section 1: Presets & Sliders */}
      <section className="editorial-panel p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[var(--brand-pine)]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
                Prioritas Kriteria Anda
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Sesuaikan tingkat kepentingan tiap kriteria secara bebas; bobot otomatis dinormalisasi menjadi tepat 100%.
            </p>
          </div>
          <button
            type="button"
            onClick={resetTravelerSession}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            title="Kembalikan slider dan filter ke standar aktif"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>

        {/* Presets */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs font-medium text-[var(--ink-muted)]">
            <span>Preset Profil Perjalanan</span>
            {traveler.activePresetId === 'kustom' && (
              <span className="rounded-full bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                Profil Kustom
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {TRAVELER_PRESETS.map((preset) => {
              const isActive = traveler.activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                    isActive
                      ? 'border-[var(--brand-pine)] bg-[var(--brand-pine-soft)] text-[var(--ink-primary)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-paper)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--ink-primary)]">
                      {preset.name}
                    </span>
                    {isActive && <Check className="h-3.5 w-3.5 text-[var(--brand-pine)]" aria-hidden="true" />}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[var(--ink-muted)]">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* All-zero slider warning */}
        {isAllZero && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-[var(--accent-amber-soft)] px-3.5 py-2.5 text-xs text-amber-950"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <p>
              Semua slider prioritas bernilai 0. Sistem otomatis menggunakan bobot standar aktif (
              <span className="num-tabular font-semibold">{integerPcts.join('% / ')}%</span>) agar perhitungan MOORA tetap valid.
            </p>
          </div>
        )}

        {/* 5 Sliders */}
        <div className="mt-5 space-y-3.5">
          {CRITERIA_DEFINITIONS.map((criterion, idx) => {
            const sliderIdx = idx as 0 | 1 | 2 | 3 | 4;
            const rawVal = traveler.rawPriorities[sliderIdx];
            const effectivePct = integerPcts[sliderIdx];
            const isCost = criterion.attrType === 'cost';

            return (
              <div key={criterion.code} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)]/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label
                      htmlFor={`priority-slider-${criterion.code}`}
                      className="text-xs font-semibold text-[var(--ink-primary)]"
                    >
                      {criterion.code} · {criterion.travelerLabel}
                    </label>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        isCost
                          ? 'bg-[var(--cost-terracotta-soft)] text-[var(--cost-terracotta)]'
                          : 'bg-[var(--brand-pine-soft)] text-[var(--brand-pine)]'
                      }`}
                    >
                      {isCost ? 'Cost' : 'Benefit'}
                    </span>
                  </div>
                  <div className="num-tabular flex items-center gap-2 text-xs">
                    <span className="text-[var(--ink-muted)]">Skor {rawVal}</span>
                    <span className="rounded-md bg-[var(--surface-paper)] px-2 py-0.5 font-bold text-[var(--brand-pine)] border border-[var(--border-hairline)]">
                      {effectivePct}%
                    </span>
                  </div>
                </div>

                <input
                  id={`priority-slider-${criterion.code}`}
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={rawVal}
                  onChange={(e) => setPriorityAt(sliderIdx, Number(e.target.value))}
                  className="pine-slider mt-2.5 h-2 w-full appearance-none rounded-lg bg-[var(--surface-inset)]"
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: Hard Filters */}
      <section className="editorial-panel p-5">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-[var(--brand-pine)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
            Filter Ketat Kebutuhan
          </h2>
        </div>

        <div className="mt-4 space-y-4">
          {/* Max room rate */}
          <div>
            <label
              htmlFor="filter-max-rate"
              className="block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              Batas Maksimum Tarif per Malam
            </label>
            <select
              id="filter-max-rate"
              value={traveler.filters.maxRateIdr === null ? '' : String(traveler.filters.maxRateIdr)}
              onChange={(e) => {
                const v = e.target.value;
                setFilters((prev) => ({
                  ...prev,
                  maxRateIdr: v === '' ? null : Number(v),
                }));
              }}
              className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            >
              {RATE_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.value === null ? '' : String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </select>
            {traveler.filters.maxRateIdr !== null && (
              <p className="num-tabular mt-1 text-[11px] text-[var(--ink-muted)]">
                Menampilkan hotel dengan tarif &le; {formatRupiah(traveler.filters.maxRateIdr)}
              </p>
            )}
          </div>

          {/* Toll gate + Stars */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="filter-toll-gate"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Gerbang Tol Terdekat
              </label>
              <select
                id="filter-toll-gate"
                value={traveler.filters.tollGate}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    tollGate: e.target.value as TollGateName | 'ALL',
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              >
                <option value="ALL">Semua Gerbang Tol</option>
                <option value="GT Karawang Barat">GT Karawang Barat (KM 47)</option>
                <option value="GT Karawang Timur">GT Karawang Timur (KM 54)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-min-stars"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Minimal Kelas Bintang
              </label>
              <select
                id="filter-min-stars"
                value={traveler.filters.minStars}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    minStars: Number(e.target.value),
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              >
                {STAR_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Facilities checkboxes */}
          <div>
            <span className="block text-xs font-semibold text-[var(--ink-secondary)]">
              Fasilitas Wajib Tersedia ({traveler.filters.requiredFacilities.length} dipilih)
            </span>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {FACILITY_CATALOG.map((item) => {
                const checked = traveler.filters.requiredFacilities.includes(item.key);
                return (
                  <label
                    key={item.key}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                      checked
                        ? 'border-[var(--brand-pine)] bg-[var(--brand-pine-soft)] font-medium text-[var(--ink-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)] hover:bg-[var(--surface-paper)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleFacility(item.key)}
                        className="h-3.5 w-3.5 accent-[var(--brand-pine)]"
                      />
                      <span>{item.label}</span>
                    </span>
                    <span className="num-tabular text-[10px] text-[var(--ink-muted)]">
                      +{item.points}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Normalization scope toggle */}
          <div className="border-t border-[var(--border-hairline)] pt-3.5">
            <span className="block text-xs font-semibold text-[var(--ink-secondary)]">
              Lingkup Normalisasi Vektor MOORA
            </span>
            <div className="mt-2 space-y-2">
              <label className="flex items-start gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-2.5 text-xs">
                <input
                  type="radio"
                  name="moora-scope"
                  value="global_mask"
                  checked={traveler.requestedMode === 'global_mask'}
                  onChange={() => setRequestedMode('global_mask')}
                  className="mt-0.5 accent-[var(--brand-pine)]"
                />
                <span>
                  <span className="block font-semibold text-[var(--ink-primary)]">
                    Pertahankan Konteks Semua Hotel (Disarankan)
                  </span>
                  <span className="mt-0.5 block text-[11px] text-[var(--ink-muted)]">
                    Skor Y<sub>i</sub> dihitung dari seluruh katalog aktif lalu hasil disaring, sehingga bebas dari anomali pembalikan peringkat.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-2.5 text-xs">
                <input
                  type="radio"
                  name="moora-scope"
                  value="subset_renormalize"
                  checked={traveler.requestedMode === 'subset_renormalize'}
                  onChange={() => setRequestedMode('subset_renormalize')}
                  className="mt-0.5 accent-[var(--brand-pine)]"
                />
                <span>
                  <span className="block font-semibold text-[var(--ink-primary)]">
                    Hitung Ulang Khusus Hasil Filter (Subset)
                  </span>
                  <span className="mt-0.5 block text-[11px] text-[var(--ink-muted)]">
                    Menghitung pembagi normalisasi ulang khusus untuk hotel yang lolos filter (minimal 2 hotel).
                  </span>
                </span>
              </label>
            </div>
          </div>
        </div>
      </section>
    </aside>
  );
}
