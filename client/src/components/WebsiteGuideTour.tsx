import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Check, Compass, X } from 'lucide-react';

export interface GuideTourStep {
  id: string;
  targetId: string;
  badge: string;
  title: string;
  description: string;
  tip: string;
}

export const WEBSITE_GUIDE_STEPS: readonly GuideTourStep[] = [
  {
    id: 'weights',
    targetId: 'priority-weights',
    badge: 'Fitur 1 · Gaya Perjalanan',
    title: 'Pilih Gaya Perjalanan Anda',
    description:
      'Klik salah satu tombol (Seimbang, Hemat Biaya, Bisnis & Tol, atau Keluarga & Nyaman) untuk langsung mengurutkan ulang rekomendasi sesuai prioritas menginap.',
    tip: 'Urutan hotel di bawah dan pin di peta otomatis berubah mengikuti pilihan Anda.',
  },
  {
    id: 'filters',
    targetId: 'strict-filters',
    badge: 'Fitur 2 · Pencarian Cepat',
    title: 'Saring Tamu, Tarif, Pintu Tol & Fasilitas',
    description:
      'Pilih kapasitas kamar, batas harga maksimum, dan pintu tol terdekat langsung di sini. Klik tombol "Filter" untuk memilih kelas bintang, fasilitas wajib, atau mengatur prioritas pribadi.',
    tip: 'Semua filter aktif bisa dihapus satu per satu lewat chip di bawah kotak pencarian.',
  },
  {
    id: 'ranking',
    targetId: 'rank-and-fluctuation',
    badge: 'Fitur 3 · Daftar Rekomendasi',
    title: 'Bandingkan Kartu Hotel & Kecocokan',
    description:
      'Setiap kartu menampilkan rating, jarak dan estimasi waktu ke pintu tol, alasan keunggulan, persentase kecocokan, dan harga per malam. Klik "Lihat Detail" untuk melihat foto, rute, dan fasilitas lengkap.',
    tip: 'Klik kartu mana saja untuk langsung menyorot posisinya pada peta di sebelah kanan.',
  },
  {
    id: 'visuals',
    targetId: 'visual-stage',
    badge: 'Fitur 4 · Peta Interaktif',
    title: 'Peta Koridor Tol Jakarta–Cikampek',
    description:
      'Lihat posisi seluruh hotel relatif terhadap GT Karawang Barat (KM 47) dan GT Karawang Timur (KM 54). Dari kartu di bawah peta Anda bisa langsung membuka rute Google Maps.',
    tip: 'Klik pin bernomor pada peta untuk berganti hotel terpilih.',
  },
  {
    id: 'nav',
    targetId: 'main-nav',
    badge: 'Fitur 5 · Navigasi',
    title: 'Analisis MOORA & Panel Admin',
    description:
      'Buka "Analisis MOORA" untuk melihat perhitungan lengkap (Matriks X, R, V, skor Yi, tren bulanan, dan ekspor CSV/A4). Menu "Admin" digunakan untuk memperbarui katalog hotel dan bobot default.',
    tip: 'Perlu dibantu memilih ulang? Klik tombol "Bantu pilihkan" kapan saja.',
  },
] as const;

interface WebsiteGuideTourProps {
  open: boolean;
  onClose: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

export function WebsiteGuideTour({ open, onClose }: WebsiteGuideTourProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  });

  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const currentStep = WEBSITE_GUIDE_STEPS[stepIdx] ?? WEBSITE_GUIDE_STEPS[0]!;
  const isLastStep = stepIdx === WEBSITE_GUIDE_STEPS.length - 1;

  const measureTarget = useCallback(() => {
    if (!open) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ w: vw, h: vh });

    const el = document.querySelector<HTMLElement>(
      `[data-tour-id="${currentStep.targetId}"]`,
    );
    if (!el) {
      setRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    const pad = 8;
    const top = Math.max(4, Math.min(vh - 40, r.top - pad));
    const left = Math.max(4, Math.min(vw - 40, r.left - pad));
    const bottom = Math.max(top + 32, Math.min(vh - 4, r.bottom + pad));
    const right = Math.max(left + 32, Math.min(vw - 4, r.right + pad));

    setRect({
      top,
      left,
      bottom,
      right,
      width: right - left,
      height: bottom - top,
    });
  }, [open, currentStep.targetId]);

  useEffect(() => {
    if (open) {
      setStepIdx(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusTimer = window.setTimeout(() => {
      nextBtnRef.current?.focus();
    }, 60);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKey);
      previousFocusRef.current?.focus();
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const el = document.querySelector<HTMLElement>(
      `[data-tour-id="${currentStep.targetId}"]`,
    );
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
    measureTarget();

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      measureTarget();
      if (now - start < 520) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    window.addEventListener('scroll', measureTarget, true);
    window.addEventListener('resize', measureTarget);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', measureTarget, true);
      window.removeEventListener('resize', measureTarget);
    };
  }, [open, currentStep.targetId, measureTarget]);

  if (!open) return null;

  const isMobile = viewport.w < 640;

  let cardStyle: React.CSSProperties = {};
  if (isMobile) {
    const targetInBottomHalf = rect ? rect.top > viewport.h * 0.5 : false;
    cardStyle = targetInBottomHalf
      ? { top: 12, left: 12, right: 12 }
      : { bottom: 12, left: 12, right: 12 };
  } else if (rect) {
    const cardWidth = Math.min(420, viewport.w - 32);
    const spaceBelow = viewport.h - rect.bottom;
    const spaceAbove = rect.top;
    const clampedLeft = Math.max(16, Math.min(viewport.w - cardWidth - 16, rect.left));

    if (spaceBelow >= 235) {
      cardStyle = {
        top: Math.min(viewport.h - 245, rect.bottom + 14),
        left: clampedLeft,
        width: cardWidth,
      };
    } else if (spaceAbove >= 235) {
      cardStyle = {
        bottom: viewport.h - rect.top + 14,
        left: clampedLeft,
        width: cardWidth,
      };
    } else {
      cardStyle = { bottom: 20, right: 20, width: cardWidth };
    }
  } else {
    cardStyle = {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: Math.min(420, viewport.w - 32),
    };
  }

  return createPortal(
    <div className="fixed inset-0 z-50 pointer-events-none">
      {rect ? (
        <>
          <div
            aria-hidden="true"
            className="fixed left-0 right-0 top-0 bg-[#0f172a]/35 backdrop-blur-[3px] pointer-events-auto"
            style={{ height: rect.top }}
          />
          <div
            aria-hidden="true"
            className="fixed bottom-0 left-0 right-0 bg-[#0f172a]/35 backdrop-blur-[3px] pointer-events-auto"
            style={{ top: rect.bottom }}
          />
          <div
            aria-hidden="true"
            className="fixed left-0 bg-[#0f172a]/35 backdrop-blur-[3px] pointer-events-auto"
            style={{ top: rect.top, height: rect.height, width: rect.left }}
          />
          <div
            aria-hidden="true"
            className="fixed right-0 bg-[#0f172a]/35 backdrop-blur-[3px] pointer-events-auto"
            style={{ top: rect.top, height: rect.height, left: rect.right }}
          />
          <div
            aria-hidden="true"
            className="fixed rounded-xl border-2 border-[var(--brand-bright)] shadow-[0_0_0_4px_rgba(14,165,233,0.3)] pointer-events-none"
            style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-[#0f172a]/35 backdrop-blur-[3px] pointer-events-auto"
        />
      )}

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-tour-title"
        style={cardStyle}
        className="fixed z-10 pointer-events-auto max-h-[52vh] overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-floating)] sm:max-h-none editorial-scroll"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--brand)]">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              {currentStep.badge} · {stepIdx + 1}/{WEBSITE_GUIDE_STEPS.length}
            </span>
            <h3
              id="guide-tour-title"
              className="mt-1 text-base font-bold leading-snug text-[var(--ink-primary)]"
            >
              {currentStep.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="min-h-9 min-w-9 inline-flex shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {currentStep.description}
        </p>

        <div className="mt-3 rounded-lg bg-[var(--brand-soft)]/60 px-3 py-2 text-[11px] leading-relaxed text-[var(--brand-deep)]">
          <strong>Tips:</strong> {currentStep.tip}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
          <div className="flex items-center gap-1.5">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="min-h-10 inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Kembali
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-lg px-3 py-2 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
            >
              Lewati
            </button>
          </div>

          <button
            ref={nextBtnRef}
            type="button"
            onClick={() => {
              if (isLastStep) {
                onClose();
              } else {
                setStepIdx((i) => Math.min(WEBSITE_GUIDE_STEPS.length - 1, i + 1));
              }
            }}
            className="min-h-10 inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-hover)]"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {isLastStep ? 'Selesai' : 'Lanjut'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
