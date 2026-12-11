import { AlertTriangle, Check, RotateCcw, Users } from 'lucide-react';
import { formatRupiah } from '@shared/moora.ts';
import { GUEST_OCCUPANCY_OPTIONS } from '@shared/roomCatalog.ts';
import {
  CRITERIA_DEFINITIONS,
  FACILITY_CATALOG,
  TRAVELER_PRESETS,
} from '@shared/rubric.ts';
import type { FacilityKey, GuestOccupancyProfile, TollGateName } from '@shared/types.ts';
import { useAppState } from '../context/AppStateContext.tsx';
import { PresetVignette } from './PresetVignette.tsx';

const RATE_OPTIONS: readonly { label: string; value: number | null }[] = [
  { label: 'Semua Tarif', value: null },
  { label: 'Maks. Rp 350.000', value: 350_000 },
  { label: 'Maks. Rp 500.000', value: 500_000 },
  { label: 'Maks. Rp 700.000', value: 700_000 },
  { label: 'Maks. Rp 900.000', value: 900_000 },
  { label: 'Maks. Rp 1.250.000', value: 1_250_000 },
  { label: 'Maks. Rp 1.800.000', value: 1_800_000 },
];

const STAR_OPTIONS: readonly { label: string; value: number }[] = [
  { label: 'Semua Bintang', value: 0 },
  { label: 'Minimal Bintang 3', value: 3 },
  { label: 'Minimal Bintang 4', value: 4 },
  { label: 'Hanya Bintang 5', value: 5 },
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
  const activeGuestProfile: GuestOccupancyProfile = traveler.filters.guestProfile ?? 'couple_2';

  const handleSelectGuestProfile = (profile: GuestOccupancyProfile) => {
    setFilters((prev) => ({
      ...prev,
      guestProfile: profile,
      ...(profile === 'couple_2'
        ? { requireSingleUnit: false, kidFriendlyOnly: false }
        : {}),
    }));
  };

  return (
    <aside className="space-y-6" aria-label="Panel preferensi dan filter wisatawan">
      {/* Swiss Equalizer Ledger: unboxed divide-y rows */}
      <section data-tour-id="priority-weights" className="ledger-section p-5">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
              Bobot Prioritas Kriteria
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              Atur prioritas tiap kriteria; sistem otomatis menormalisasi total menjadi tepat 100%.
            </p>
          </div>
          <button
            type="button"
            onClick={resetTravelerSession}
            className="min-h-11 inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
            title="Kembalikan slider dan filter ke standar aktif"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>

        <div className="pt-4">
          <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            <span>Preset Profil Perjalanan</span>
            {traveler.activePresetId === 'kustom' && (
              <span className="rounded bg-[var(--accent-amber-soft)] px-2 py-0.5 font-bold normal-case tracking-normal text-[var(--accent-amber-ink)]">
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
                  className={`min-h-11 rounded-md border px-3 py-2.5 text-left transition-colors ${
                    isActive
                      ? 'border-[var(--brand-pine)] bg-[var(--brand-pine)] text-[var(--surface-paper)]'
                      : 'border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] hover:border-[var(--ink-primary)] hover:bg-[var(--surface-muted)]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <PresetVignette presetId={preset.id} active={isActive} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold leading-snug">
                          {preset.name}
                        </span>
                        {isActive && <Check className="h-3.5 w-3.5 shrink-0 text-[#F7ECCF]" aria-hidden="true" />}
                      </div>
                      <p
                        className={`mt-0.5 line-clamp-2 text-[11px] leading-snug ${
                          isActive ? 'text-[#E4F1EB]' : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {preset.description}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {isAllZero && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-md border border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] px-3.5 py-2.5 text-xs text-[var(--accent-amber-ink)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              Semua slider prioritas bernilai 0. Sistem otomatis menggunakan bobot standar aktif (
              <span className="num-tabular font-bold">{integerPcts.join('% / ')}%</span>) agar perhitungan MOORA tetap valid.
            </p>
          </div>
        )}

        <div className="mt-4 divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
          {CRITERIA_DEFINITIONS.map((criterion, idx) => {
            const sliderIdx = idx as 0 | 1 | 2 | 3 | 4;
            const rawVal = traveler.rawPriorities[sliderIdx];
            const effectivePct = integerPcts[sliderIdx];
            const isCost = criterion.attrType === 'cost';

            return (
              <div key={criterion.code} className="py-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor={`priority-slider-${criterion.code}`}
                      className="text-xs font-bold text-[var(--ink-primary)]"
                    >
                      <span className="num-tabular text-[var(--ink-muted)] mr-1">{criterion.code}</span>
                      {criterion.travelerLabel}
                    </label>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        isCost
                          ? 'bg-[var(--cost-terracotta-soft)] text-[var(--cost-terracotta)]'
                          : 'bg-[var(--brand-pine-soft)] text-[var(--brand-pine)]'
                      }`}
                    >
                      {isCost ? 'Cost -' : 'Benefit +'}
                    </span>
                  </div>
                  <div className="num-tabular flex items-baseline gap-2">
                    <span className="text-[11px] text-[var(--ink-muted)]">Skor {rawVal}</span>
                    <span
                      className={`font-display text-lg font-bold leading-none ${
                        isCost ? 'text-[var(--cost-terracotta)]' : 'text-[var(--brand-pine)]'
                      }`}
                    >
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
                  className="pine-slider mt-2.5 h-2 w-full appearance-none rounded-sm bg-[var(--surface-inset)]"
                />
              </div>
            );
          })}
        </div>
      </section>

      <section data-tour-id="strict-filters" className="ledger-section p-5">
        <h2 className="border-b border-[var(--border-hairline)] pb-3 font-display text-lg font-semibold text-[var(--ink-primary)]">
          Filter Ketat Kebutuhan
        </h2>

        <div className="mt-4 space-y-4">
          <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink-primary)]">
              <Users className="h-3.5 w-3.5 text-[var(--brand-pine)]" aria-hidden="true" />
              <span>Kapasitas Tamu &amp; Tipe Kamar</span>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {GUEST_OCCUPANCY_OPTIONS.map((opt) => {
                const active = activeGuestProfile === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectGuestProfile(opt.id)}
                    className={`min-h-11 rounded-md border px-2.5 py-1.5 text-center text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[var(--brand-pine)] bg-[var(--brand-pine)] text-white'
                        : 'border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>
            {activeGuestProfile !== 'couple_2' && (
              <div className="mt-2.5 space-y-2 border-t border-[var(--border-hairline)] pt-2.5">
                <label className="min-h-11 flex items-center gap-2 rounded border border-[var(--border-hairline)] bg-[var(--surface-paper)] px-2.5 py-2 text-xs text-[var(--ink-primary)]">
                  <input
                    type="checkbox"
                    checked={Boolean(traveler.filters.requireSingleUnit)}
                    onChange={(e) =>
                      setFilters((prev) => ({
                        ...prev,
                        requireSingleUnit: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[var(--brand-pine)]"
                  />
                  <span>Wajib 1 unit kamar (Family Suite / Residence / Apartemen)</span>
                </label>

                {activeGuestProfile === 'family_kids' && (
                  <label className="min-h-11 flex items-center gap-2 rounded border border-[var(--border-hairline)] bg-[var(--surface-paper)] px-2.5 py-2 text-xs text-[var(--ink-primary)]">
                    <input
                      type="checkbox"
                      checked={Boolean(traveler.filters.kidFriendlyOnly)}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          kidFriendlyOnly: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[var(--brand-pine)]"
                    />
                    <span>Hanya hotel ramah anak (kolam / fasilitas keluarga)</span>
                  </label>
                )}

                <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
                  Kriteria C1 (Tarif) otomatis mengevaluasi tarif efektif menginap untuk{' '}
                  {activeGuestProfile === 'family_kids' ? 'keluarga & anak' : '4 tamu'}.
                </p>
              </div>
            )}
          </div>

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
              className="min-h-11 mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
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
                className="min-h-11 mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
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
                className="min-h-11 mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              >
                {STAR_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[var(--ink-secondary)]">
              Fasilitas Wajib Tersedia ({traveler.filters.requiredFacilities.length} dipilih)
            </span>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {FACILITY_CATALOG.map((item) => {
                const checked = traveler.filters.requiredFacilities.includes(item.key);
                return (
                  <label
                    key={item.key}
                    className={`min-h-11 flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs transition-colors ${
                      checked
                        ? 'border-[var(--brand-pine)] bg-[var(--brand-pine-soft)] font-semibold text-[var(--ink-primary)]'
                        : 'border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleFacility(item.key)}
                        className="h-4 w-4 accent-[var(--brand-pine)]"
                      />
                      <span>{item.label}</span>
                    </span>
                    <span className="num-tabular text-[11px] text-[var(--ink-muted)]">
                      +{item.points}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-3.5">
            <span className="block text-xs font-semibold text-[var(--ink-secondary)]">
              Lingkup Normalisasi Vektor MOORA
            </span>
            <div className="mt-2 space-y-2">
              <label className="min-h-11 flex items-start gap-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-canvas)] p-3 text-xs">
                <input
                  type="radio"
                  name="moora-scope"
                  value="global_mask"
                  checked={traveler.requestedMode === 'global_mask'}
                  onChange={() => setRequestedMode('global_mask')}
                  className="mt-0.5 h-4 w-4 accent-[var(--brand-pine)]"
                />
                <span>
                  <span className="block font-semibold text-[var(--ink-primary)]">
                    Pertahankan Konteks Semua Hotel (Disarankan)
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--ink-muted)]">
                    Skor Y<sub>i</sub> dihitung dari seluruh katalog aktif lalu hasil disaring, sehingga bebas dari anomali pembalikan peringkat.
                  </span>
                </span>
              </label>

              <label className="min-h-11 flex items-start gap-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-canvas)] p-3 text-xs">
                <input
                  type="radio"
                  name="moora-scope"
                  value="subset_renormalize"
                  checked={traveler.requestedMode === 'subset_renormalize'}
                  onChange={() => setRequestedMode('subset_renormalize')}
                  className="mt-0.5 h-4 w-4 accent-[var(--brand-pine)]"
                />
                <span>
                  <span className="block font-semibold text-[var(--ink-primary)]">
                    Hitung Ulang Khusus Hasil Filter (Subset)
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--ink-muted)]">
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
