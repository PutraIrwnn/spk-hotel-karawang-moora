import { StrictMode, useCallback, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import 'leaflet/dist/leaflet.css';
import './index.css';
import { BrandIntroSplash } from './components/BrandIntroSplash.tsx';
import { HotelLoader } from './components/HotelLoader.tsx';
import { Layout } from './components/Layout.tsx';
import { ToastNotice } from './components/ToastNotice.tsx';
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
    return <HotelLoader />;
  }

  if (error || !bootstrap) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-[var(--cost-border)] bg-[var(--cost-soft)] p-6">
        <p className="text-lg font-bold text-[var(--cost)]">
          Gagal Memuat Data
        </p>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          {error ?? 'Data hotel sementara belum tersedia.'}
        </p>
        <button
          type="button"
          onClick={() => void refreshBootstrap()}
          className="mt-4 min-h-11 rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
        >
          Muat Ulang
        </button>
      </div>
    );
  }

  if (route === '/audit' || route === '/moora') {
    return (
      <div key="audit" className="route-enter">
        <AuditPage />
      </div>
    );
  }

  if (route === '/admin') {
    return (
      <div key="admin" className="route-enter">
        <AdminPage />
      </div>
    );
  }

  return (
    <div key="traveler" className="route-enter">
      <TravelerPage />
    </div>
  );
}

function AppShell() {
  const { loading, route } = useAppState();
  const [welcomeToast, setWelcomeToast] = useState<string | null>(null);

  const handleSplashFinish = useCallback(() => {
    if (route !== '/') return;
    setWelcomeToast('Rute Inap siap · Tekan Ctrl+K untuk cari cepat');
    window.setTimeout(() => setWelcomeToast(null), 2600);
  }, [route]);

  return (
    <>
      <BrandIntroSplash ready={!loading} onFinish={handleSplashFinish} />
      <Layout>
        <AppRoutes />
      </Layout>
      <ToastNotice message={welcomeToast} />
    </>
  );
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <AppStateProvider>
        <AppShell />
      </AppStateProvider>
    </StrictMode>,
  );
}
