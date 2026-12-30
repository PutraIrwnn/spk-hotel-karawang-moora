import { RotateCcw } from 'lucide-react';
import { CRITERIA_DEFINITIONS, FACILITY_CATALOG } from '@shared/rubric.ts';
import type { FacilityKey } from '@shared/types.ts';
import { useAppState } from '../context/AppStateContext.tsx';
import { SlideOverDrawer } from './ui/SlideOverDrawer.tsx';

const STAR_OPTIONS: readonly { label: string; value: number }[] = [
  { label: 'Semua', value: 0 },
  { label: 'Bintang 3+', value: 3 },
  { label: 'Bintang 4+', value: 4 },
  { label: 'Bintang 5', value: 5 },
];

const PRIORITY_HINTS: Record<string, string> = {
  C1: 'Semakin penting, semakin mengutamakan harga lebih murah',
  C2: 'Semakin penting, semakin mengutamakan jarak lebih dekat ke tol',
  C3: 'Semakin penting, semakin mengutamakan ulasan tamu tinggi',
  C4: 'Semakin penting, semakin mengutamakan fasilitas lengkap',
  C5: 'Semakin penting, semakin mengutamakan kelas bintang tinggi',
};

interface TravelerFilterDrawerProps {
  open: boolean;
  onClose: () => void;
  totalMatches: number;
}

export function TravelerFilterDrawer({
  open,
  onClose,
  totalMatches,
}: TravelerFilterDrawerProps) {
  const {
    traveler,
    travelerEvaluation,
    setFilters,
    setPriorityAt,
    resetTravelerSession,
    openTechnicalAudit,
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
  const activeGuestProfile = traveler.filters.guestProfile ?? 'couple_2';

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      title="Filter & Prioritas"
      subtitle="Saring berdasarkan fasilitas, bintang, atau atur seberapa penting tiap aspek."
      footer={
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={resetTravelerSession}
            className="min-h-11 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-lg bg-[var(--brand)] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
          >
            Tampilkan {totalMatches} hotel
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Star Class */}
        <section>
          <h3 className="text-sm font-bold text-[var(--ink-primary)]">
            Minimal kelas bintang
          </h3>
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STAR_OPTIONS.map((opt) => {
              const active = traveler.filters.minStars === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({ ...prev, minStars: opt.value }))
                  }
                  className={`min-h-10 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-ink)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Family / Multi-guest extra options */}
        {activeGuestProfile !== 'couple_2' && (
          <section className="space-y-2 border-t border-[var(--border-hairline)] pt-5">
            <h3 className="text-sm font-bold text-[var(--ink-primary)]">
              Preferensi kamar
            </h3>
            <label className="min-h-11 flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs font-medium text-[var(--ink-primary)]">
              <input
                type="checkbox"
                checked={Boolean(traveler.filters.requireSingleUnit)}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    requireSingleUnit: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[var(--brand)]"
              />
              <span>Wajib 1 unit kamar besar (bukan 2 kamar terpisah)</span>
            </label>
            {activeGuestProfile === 'family_kids' && (
              <label className="min-h-11 flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs font-medium text-[var(--ink-primary)]">
                <input
                  type="checkbox"
                  checked={Boolean(traveler.filters.kidFriendlyOnly)}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      kidFriendlyOnly: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[var(--brand)]"
                />
                <span>Hanya hotel ramah anak (kolam / fasilitas keluarga)</span>
              </label>
            )}
          </section>
        )}

        {/* Facilities */}
        <section className="border-t border-[var(--border-hairline)] pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--ink-primary)]">
              Fasilitas wajib
            </h3>
            {traveler.filters.requiredFacilities.length > 0 && (
              <span className="text-xs font-semibold text-[var(--brand)]">
                {traveler.filters.requiredFacilities.length} dipilih
              </span>
            )}
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {FACILITY_CATALOG.map((item) => {
              const checked = traveler.filters.requiredFacilities.includes(item.key);
              return (
                <label
                  key={item.key}
                  className={`min-h-11 flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    checked
                      ? 'border-[var(--brand-border)] bg-[var(--brand-soft)] text-[var(--brand-ink)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleFacility(item.key)}
                    className="h-4 w-4 accent-[var(--brand)]"
                  />
                  <span>{item.label}</span>
                </label>
              );
            })}
          </div>
        </section>

        {/* Human-friendly Priority Sliders */}
        <section className="border-t border-[var(--border-hairline)] pt-5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--ink-primary)]">
              Atur prioritas pribadi
            </h3>
            <button
              type="button"
              onClick={() => {
                onClose();
                openTechnicalAudit();
              }}
              className="text-xs font-semibold text-[var(--brand)] hover:text-[var(--brand-hover)]"
            >
              Mode teknis MOORA →
            </button>
          </div>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Geser ke kanan untuk aspek yang paling penting buat kamu. Urutan hotel langsung menyesuaikan.
          </p>

          <div className="mt-4 space-y-4">
            {CRITERIA_DEFINITIONS.map((criterion, idx) => {
              const sliderIdx = idx as 0 | 1 | 2 | 3 | 4;
              const rawVal = traveler.rawPriorities[sliderIdx];
              const pct = integerPcts[sliderIdx];

              return (
                <div key={criterion.code}>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`drawer-slider-${criterion.code}`}
                      className="text-xs font-semibold text-[var(--ink-primary)]"
                    >
                      {criterion.travelerLabel}
                    </label>
                    <span className="num-tabular text-xs font-bold text-[var(--brand)]">
                      {pct}%
                    </span>
                  </div>
                  <input
                    id={`drawer-slider-${criterion.code}`}
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={rawVal}
                    onChange={(e) => setPriorityAt(sliderIdx, Number(e.target.value))}
                    className="sky-slider mt-1.5 h-2 w-full appearance-none rounded-full bg-[var(--bg-inset)]"
                  />
                  <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    {PRIORITY_HINTS[criterion.code]}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </SlideOverDrawer>
  );
}
