import { RuteInapMark } from './RuteInapMark.tsx';

export function HotelLoader() {
  return (
    <div
      className="mx-auto max-w-7xl py-6"
      role="status"
      aria-live="polite"
      aria-label="Memuat rekomendasi hotel Karawang"
    >
      {/* Calm Hospitality Hero Shimmer Banner */}
      <div className="mb-6 flex flex-col items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-6 py-10 text-center shadow-[var(--shadow-card)]">
        <div className="relative flex flex-col items-center">
          <div className="pin-hop text-[var(--brand)]">
            <RuteInapMark className="h-12 w-12" />
          </div>
          <span
            aria-hidden="true"
            className="pin-shadow mt-0.5 h-1.5 w-7 rounded-[100%] bg-[var(--brand-deep)]"
          />
        </div>

        <p className="mt-4 text-sm font-bold text-[var(--ink-primary)]">
          Menyiapkan rekomendasi <span className="font-extrabold">Rute</span>
          <span className="font-medium text-[var(--brand)]">Inap</span>
        </p>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          Menyusun tarif, akses tol, rating, dan peta lokasi terbaik untuk Anda...
        </p>

        {/* Sleek key-bar progress shimmer */}
        <div className="mt-4 h-1 w-44 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          <div className="hotel-loader-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[var(--brand)] via-[var(--brand-bright)] to-[var(--brand)]" />
        </div>
      </div>

      {/* Skeleton Layout Preview (prevents layout shift when content arrives) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 sm:grid-cols-[136px_1fr_130px] sm:items-center"
            >
              <div className="skeleton-shimmer aspect-[4/3] w-full rounded-lg sm:h-[100px]" />
              <div className="space-y-2.5">
                <div className="skeleton-shimmer h-4 w-28 rounded-md" />
                <div className="skeleton-shimmer h-5 w-3/4 rounded-md" />
                <div className="skeleton-shimmer h-3.5 w-1/2 rounded-md" />
                <div className="flex gap-1.5 pt-1">
                  <div className="skeleton-shimmer h-5 w-20 rounded-md" />
                  <div className="skeleton-shimmer h-5 w-24 rounded-md" />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end">
                <div className="skeleton-shimmer h-5 w-20 rounded-md" />
                <div className="skeleton-shimmer h-6 w-24 rounded-md" />
                <div className="skeleton-shimmer h-9 w-24 rounded-lg sm:w-full" />
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
              <div className="skeleton-shimmer h-4 w-32 rounded-md" />
              <div className="skeleton-shimmer h-7 w-28 rounded-lg" />
            </div>
            <div className="skeleton-shimmer h-[420px] w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
