import type { ReactNode } from 'react';
import { useAppState, type AppRoute } from '../context/AppStateContext.tsx';

interface NavTab {
  path: AppRoute;
  code: string;
  label: string;
}

const NAV_TABS: readonly NavTab[] = [
  { path: '/', code: '01', label: 'Wisatawan' },
  { path: '/audit', code: '02', label: 'Audit MOORA' },
  { path: '/admin', code: '03', label: 'Admin' },
];

export function Layout({ children }: { children: ReactNode }) {
  const { route, navigate, bootstrap, adminSession } = useAppState();

  const hotelCount = bootstrap?.hotels.length ?? 0;
  const revId = bootstrap?.latestRevision?.revId ?? null;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="no-print border-b-2 border-[var(--ink-primary)] bg-[var(--surface-canvas)]">
        {/* Top Metadata Ledger Line */}
        <div className="border-b border-[var(--border-hairline)] bg-[var(--surface-muted)]/60">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-[11px] font-semibold tracking-wider text-[var(--ink-secondary)] uppercase sm:px-6 lg:px-8">
            <span>Kabupaten Karawang · Studi Kelompok 4 SI24A · Metode MOORA</span>
            {bootstrap && (
              <span className="num-tabular text-[var(--ink-primary)]">
                {hotelCount} Alternatif Aktif
                {revId !== null ? ` · Revisi #${revId}` : ''}
              </span>
            )}
          </div>
        </div>

        {/* Main Publication Masthead */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 py-4 md:flex-row md:items-end md:justify-between">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="min-h-11 rounded-md px-0.5 text-left"
            >
              <span className="block font-display text-2xl font-bold leading-none tracking-tight text-[var(--ink-primary)] sm:text-[1.75rem]">
                SPK Hotel Karawang
              </span>
              <span className="mt-1 block text-xs font-medium text-[var(--ink-secondary)]">
                Sistem Pendukung Keputusan &amp; Audit Matriks Normalisasi Vektor
              </span>
            </button>

            <nav
              data-tour-id="main-nav"
              aria-label="Navigasi utama"
              className="flex flex-wrap items-center gap-2"
            >
              {NAV_TABS.map((tab) => {
                const active = route === tab.path;
                return (
                  <button
                    key={tab.path}
                    type="button"
                    onClick={() => navigate(tab.path)}
                    aria-current={active ? 'page' : undefined}
                    className={`min-h-11 inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-sm font-semibold transition-colors ${
                      active
                        ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--surface-paper)]'
                        : 'border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--ink-primary)] hover:border-[var(--brand-pine)] hover:bg-[var(--brand-pine-soft)]'
                    }`}
                  >
                    <span
                      className={`num-tabular text-xs font-bold ${
                        active ? 'text-[#E8B84B]' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {tab.code}
                    </span>
                    <span>{tab.label}</span>
                    {tab.path === '/admin' && adminSession.authenticated && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          active
                            ? 'bg-[#E8B84B] text-[var(--ink-primary)]'
                            : 'bg-[var(--brand-pine)] text-white'
                        }`}
                      >
                        Aktif
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>

      <footer className="no-print border-t-2 border-[var(--ink-primary)] bg-[var(--surface-muted)]/45">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-xs text-[var(--ink-secondary)] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="max-w-2xl leading-relaxed">
            Berbasis riset Kelompok 4 SI24A (UBP Karawang) dengan penyempurnaan rubrik kontigu, indeks fasilitas 100 poin, serta audit matriks X, R, V, dan skor Y<sub>i</sub>.
          </p>
          <div className="flex flex-wrap items-center gap-2 font-semibold text-[var(--ink-primary)]">
            <button
              type="button"
              onClick={() => navigate('/audit')}
              className="min-h-11 rounded-md border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 hover:border-[var(--brand-pine)] hover:bg-[var(--brand-pine-soft)]"
            >
              Audit Matriks MOORA
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="min-h-11 rounded-md border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 hover:border-[var(--brand-pine)] hover:bg-[var(--brand-pine-soft)]"
            >
              Panel Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
