import type { ReactNode } from 'react';
import { BarChart3, Compass, Database, MapPinned, ShieldCheck } from 'lucide-react';
import { useAppState, type AppRoute } from '../context/AppStateContext.tsx';

interface NavTab {
  path: AppRoute;
  label: string;
  subtitle: string;
  icon: typeof MapPinned;
}

const NAV_TABS: readonly NavTab[] = [
  {
    path: '/',
    label: 'Wisatawan',
    subtitle: 'Cari & Bandingkan Hotel',
    icon: MapPinned,
  },
  {
    path: '/audit',
    label: 'Audit MOORA',
    subtitle: 'Matriks X, R, Y & Ekspor',
    icon: BarChart3,
  },
  {
    path: '/admin',
    label: 'Admin',
    subtitle: 'Kelola Hotel & Bobot',
    icon: ShieldCheck,
  },
];

export function Layout({ children }: { children: ReactNode }) {
  const { route, navigate, bootstrap, adminSession } = useAppState();

  const hotelCount = bootstrap?.hotels.length ?? 0;
  const revId = bootstrap?.latestRevision?.revId ?? null;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)]/92 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 py-3.5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="flex items-center gap-3 text-left group"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--brand-pine-border)] bg-[var(--brand-pine-soft)] text-[var(--brand-pine)] transition-transform duration-200 group-hover:scale-105">
                  <Compass className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-display text-lg font-semibold leading-tight tracking-tight text-[var(--ink-primary)]">
                    SPK Hotel Karawang
                  </span>
                  <span className="block text-xs font-medium text-[var(--ink-muted)]">
                    Sistem Pendukung Keputusan · Metode MOORA
                  </span>
                </span>
              </button>

              {bootstrap && (
                <div className="flex items-center gap-2 md:hidden">
                  <span className="num-tabular rounded-full border border-[var(--border-hairline)] bg-[var(--surface-paper)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)]">
                    {hotelCount} Hotel
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <nav aria-label="Navigasi utama" className="flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-paper)] p-1">
                {NAV_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = route === tab.path;
                  return (
                    <button
                      key={tab.path}
                      type="button"
                      onClick={() => navigate(tab.path)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[var(--brand-pine)] text-white shadow-xs'
                          : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{tab.label}</span>
                      {tab.path === '/admin' && adminSession.authenticated && (
                        <span
                          className={`h-2 w-2 rounded-full ${active ? 'bg-emerald-200' : 'bg-[var(--brand-pine)]'}`}
                          title={`Masuk sebagai ${adminSession.username ?? 'admin'}`}
                        />
                      )}
                    </button>
                  );
                })}
              </nav>

              {bootstrap && (
                <div className="hidden items-center gap-2 text-xs text-[var(--ink-secondary)] md:flex">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-paper)] px-3 py-1.5 font-medium num-tabular">
                    <Database className="h-3.5 w-3.5 text-[var(--brand-pine)]" aria-hidden="true" />
                    {hotelCount} Hotel Aktif
                    {revId !== null && <span className="text-[var(--ink-muted)]">· Rev #{revId}</span>}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>

      <footer className="no-print border-t border-[var(--border-hairline)] bg-[var(--surface-paper)]/70">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            Berbasis studi akademik Kelompok 4 SI24A (UBP Karawang) dengan penyempurnaan rubrik kontigu, indeks fasilitas 100 poin, serta penelusuran matriks X, R, V, dan skor Y<sub>i</sub>.
          </p>
          <div className="flex items-center gap-4 font-medium text-[var(--ink-secondary)]">
            <button type="button" onClick={() => navigate('/audit')} className="hover:text-[var(--brand-pine)] hover:underline">
              Audit Matriks MOORA
            </button>
            <button type="button" onClick={() => navigate('/admin')} className="hover:text-[var(--brand-pine)] hover:underline">
              Panel Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
