import type { ReactNode } from "react";
import { useAppState, type AppRoute } from "../context/AppStateContext.tsx";

interface NavTab {
  path: AppRoute;
  label: string;
}

const NAV_TABS: readonly NavTab[] = [
  { path: "/", label: "Wisatawan" },
  { path: "/audit", label: "Audit MOORA" },
  { path: "/admin", label: "Admin" },
];

export function Layout({ children }: { children: ReactNode }) {
  const { route, navigate, bootstrap, adminSession } = useAppState();

  const hotelCount = bootstrap?.hotels.length ?? 0;
  const revId = bootstrap?.latestRevision?.revId ?? null;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 py-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => navigate("/")}
                className="min-h-11 rounded-lg px-1 text-left"
              >
                <span className="flex flex-wrap items-baseline gap-2">
                  <span className="font-display text-lg font-semibold leading-tight tracking-tight text-[var(--ink-primary)] sm:text-xl">
                    SPK Hotel Karawang
                  </span>
                  <span className="num-tabular rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-[var(--ink-secondary)]">
                    SI24A · MOORA
                  </span>
                </span>
                <span className="block text-xs font-medium text-[var(--ink-muted)]">
                  Sistem Pendukung Keputusan Pemilihan Hotel
                </span>
              </button>

              {bootstrap && (
                <div className="flex items-center md:hidden">
                  <span className="num-tabular rounded-md border border-[var(--border-hairline)] bg-[var(--surface-paper)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-secondary)]">
                    {hotelCount} Hotel
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <nav
                aria-label="Navigasi utama"
                className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-paper)] p-1"
              >
                {NAV_TABS.map((tab) => {
                  const active = route === tab.path;
                  return (
                    <button
                      key={tab.path}
                      type="button"
                      onClick={() => navigate(tab.path)}
                      aria-current={active ? "page" : undefined}
                      className={`min-h-11 flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                        active
                          ? "bg-[var(--brand-pine)] text-white"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.path === "/admin" && adminSession.authenticated && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                            active
                              ? "bg-white/20 text-white"
                              : "bg-[var(--brand-pine-soft)] text-[var(--brand-pine)]"
                          }`}
                        >
                          Aktif
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              {bootstrap && (
                <div className="hidden items-center text-xs text-[var(--ink-secondary)] md:flex">
                  <span className="num-tabular rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-paper)] px-3 py-2 font-semibold">
                    {hotelCount} Hotel Aktif
                    {revId !== null && (
                      <span className="text-[var(--ink-muted)]">
                        {" "}
                        · Rev #{revId}
                      </span>
                    )}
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

      <footer className="no-print border-t border-[var(--border-hairline)] bg-[var(--surface-paper)]/80">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="max-w-2xl leading-relaxed">
            Berbasis riset Kelompok 4 SI24A (UBP Karawang) dengan penyempurnaan
            rubrik kontigu, indeks fasilitas 100 poin, serta audit matriks X, R,
            V, dan skor Y<sub>i</sub>.
          </p>
          <div className="flex flex-wrap items-center gap-3 font-semibold text-[var(--ink-secondary)]">
            <button
              type="button"
              onClick={() => navigate("/audit")}
              className="min-h-11 rounded-lg px-2.5 py-2 hover:bg-[var(--surface-muted)] hover:text-[var(--brand-pine)]"
            >
              Audit Matriks MOORA
            </button>
            <button
              type="button"
              onClick={() => navigate("/admin")}
              className="min-h-11 rounded-lg px-2.5 py-2 hover:bg-[var(--surface-muted)] hover:text-[var(--brand-pine)]"
            >
              Panel Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
