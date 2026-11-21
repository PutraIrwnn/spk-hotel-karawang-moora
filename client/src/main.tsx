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
import { DivergingYiChart } from './components/DivergingYiChart.tsx';
import { KarawangCorridorMap } from './components/KarawangCorridorMap.tsx';
import { Layout } from './components/Layout.tsx';
import { AppStateProvider, useAppState } from './context/AppStateContext.tsx';

function AppShell() {
  const {
    route,
    loading,
    error,
    bootstrap,
    traveler,
    travelerEvaluation,
    setSelectedHotelCode,
    refreshBootstrap,
  } = useAppState();

  if (loading) {
    return (
      <div className="editorial-panel p-8 text-center text-sm text-[var(--ink-secondary)]">
        Memuat data hotel dan model perhitungan MOORA Karawang...
      </div>
    );
  }

  if (error || !bootstrap || !travelerEvaluation) {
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

  return (
    <div className="space-y-6">
      <div className="editorial-panel p-5">
        <h1 className="hero-title text-[var(--ink-primary)]">
          Rute aktif: {route === '/' ? 'Wisatawan' : route === '/audit' ? 'Audit MOORA' : 'Admin'}
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          Kerangka desain dan komponen peta/grafik offline siap untuk halaman lengkap.
        </p>
      </div>
      <KarawangCorridorMap
        results={travelerEvaluation.visibleResults}
        selectedCode={traveler.selectedHotelCode}
        onSelectHotel={(code) => setSelectedHotelCode(code)}
      />
      <DivergingYiChart
        results={travelerEvaluation.visibleResults}
        selectedCode={traveler.selectedHotelCode}
        onSelectHotel={(code) => setSelectedHotelCode(code)}
      />
    </div>
  );
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <AppStateProvider>
        <Layout>
          <AppShell />
        </Layout>
      </AppStateProvider>
    </StrictMode>,
  );
}
