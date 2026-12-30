import type { ReactNode } from 'react';
import { BarChart3, Search, Settings2 } from 'lucide-react';
import { useAppState, type AppRoute } from '../context/AppStateContext.tsx';
import { RuteInapMark } from './RuteInapMark.tsx';

interface NavTab {
  path: AppRoute;
  label: string;
  isActive: (route: AppRoute) => boolean;
  icon: typeof Search;
}

const NAV_TABS: readonly NavTab[] = [
  {
    path: '/',
    label: 'Cari Hotel',
    isActive: (r) => r === '/',
    icon: Search,
  },
  {
    path: '/moora',
    label: 'Analisis MOORA',
    isActive: (r) => r === '/moora' || r === '/audit',
    icon: BarChart3,
  },
  {
    path: '/admin',
    label: 'Admin',
    isActive: (r) => r === '/admin',
    icon: Settings2,
  },
];

export function Layout({ children }: { children: ReactNode }) {
  const { route, navigate, adminSession } = useAppState();
  const isFinderPage = route === '/';

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)]">
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-card)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="group min-h-11 inline-flex items-center gap-2.5 rounded-lg pr-2 text-left transition-opacity hover:opacity-90"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center text-[var(--brand)] transition-transform duration-200 group-hover:-translate-y-0.5">
              <RuteInapMark className="h-8 w-8" />
            </span>
            <span className="min-w-0">
              <span className="block text-[17px] font-extrabold leading-none tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[18px]">
                Rute<span className="font-medium text-[var(--brand)]">Inap</span>
              </span>
              <span className="mt-1 hidden text-[11px] font-medium leading-none text-[var(--ink-muted)] sm:block">
                {isFinderPage
                  ? 'Cari hotel terbaik Karawang'
                  : 'Panel Analisis & Katalog'}
              </span>
            </span>
          </button>

          <nav
            data-tour-id="main-nav"
            aria-label="Navigasi utama"
            className="flex items-center gap-1 sm:gap-1.5"
          >
            {NAV_TABS.map((tab) => {
              const active = tab.isActive(route);
              const Icon = tab.icon;
              return (
                <button
                  key={tab.path}
                  type="button"
                  onClick={() => navigate(tab.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-10 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors sm:px-3.5 sm:text-sm ${
                    active
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-ink)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className={tab.path === '/moora' ? 'hidden sm:inline' : ''}>
                    {tab.label}
                  </span>
                  {tab.path === '/moora' && <span className="sm:hidden">MOORA</span>}
                  {tab.path === '/admin' && adminSession.authenticated && (
                    <span
                      aria-label="Admin sedang login"
                      className="h-2 w-2 rounded-full bg-emerald-600"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>

      <footer className="no-print border-t border-[var(--border-hairline)] bg-[var(--bg-card)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            Rute Inap · Rekomendasi hotel Kabupaten Karawang (Kelompok 4 SI24A, UBP Karawang).
          </p>
          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <button
              type="button"
              onClick={() => navigate('/moora')}
              className="min-h-9 text-[var(--brand)] transition-colors hover:text-[var(--brand-hover)]"
            >
              Cara kerja &amp; analisis MOORA
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="min-h-9 text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
            >
              Kelola katalog
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
