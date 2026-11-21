import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/fraunces/latin-400.css';
import '@fontsource/fraunces/latin-600.css';
import '@fontsource/fraunces/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import './index.css';
import { Layout } from './components/Layout.tsx';
import { AppStateProvider, useAppState } from './context/AppStateContext.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { AuditPage } from './pages/AuditPage.tsx';
import { TravelerPage } from './pages/TravelerPage.tsx';

function AppRoutes() {
  const {
    route,
    loading,
    error,
    bootstrap,
    refreshBootstrap,
  } = useAppState();

  if (loading) {
    return (
      <div className="editorial-panel p-8 text-center text-sm text-[var(--ink-secondary)]">
        Memuat data hotel Karawang dan mesin perhitungan MOORA...
      </div>
    );
  }

  if (error || !bootstrap) {
    return (
      <div className="editorial-panel border-[var(--cost-terracotta-border)] bg-[var(--cost-terracotta-soft)] p-6">
        <p className="font-display text-lg font-semibold text-[var(--cost-terracotta)]">
          Gagal Memuat Aplikasi
        </p>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          {error ?? 'Data bootstrap tidak tersedia.'}
        </p>
        <button
          type="button"
          onClick={() => void refreshBootstrap()}
          className="mt-4 rounded-lg bg-[var(--brand-pine)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-pine-hover)]"
        >
          Muat Ulang Data
        </button>
      </div>
    );
  }

  if (route === '/audit') {
    return <AuditPage />;
  }

  if (route === '/admin') {
    return <AdminPage />;
  }

  return <TravelerPage />;
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <AppStateProvider>
        <Layout>
          <AppRoutes />
        </Layout>
      </AppStateProvider>
    </StrictMode>,
  );
}
