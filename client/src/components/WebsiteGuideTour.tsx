import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
    id: 'period',
    targetId: 'period-strip',
    badge: 'Fitur 1 · Data Multi-Periode',
    title: 'Pemilih Periode Evaluasi Bulanan',
    description:
      'Gunakan tombol bulan di strip ini (misalnya 2026-11, 2026-12, dan 2027-01) untuk membandingkan kondisi tarif kamar, rating ulasan, serta perubahan peringkat hotel antar bulan.',
    tip: 'Setiap ganti bulan, seluruh skor MOORA dan podium otomatis dihitung ulang.',
  },
  {
    id: 'winner',
    targetId: 'winner-monolith',
    badge: 'Fitur 2 · Podium Utama',
    title: 'Kartu Pemenang Peringkat #01',
    description:
      'Menampilkan hotel terbaik pilihan sistem beserta skor akhir Yi, nilai Benefit (+), nilai Cost (-), dan indeks fasilitas C4. Klik "Detail & Rute" untuk melihat foto hotel dan peta jalur ke Gerbang Tol.',
    tip: 'Semakin tinggi nilai Yi, semakin optimal keseimbangan antara manfaat dan biaya hotel tersebut.',
  },
  {
    id: 'weights',
    targetId: 'priority-weights',
    badge: 'Fitur 3 · Preferensi Bobot',
    title: 'Preset Profil & Slider Prioritas C1–C5',
    description:
      'Pilih salah satu preset cepat (Hemat Biaya, Bisnis, Kenyamanan) atau geser 5 slider kriteria secara bebas sesuai prioritas Anda. Total bobot otomatis dinormalisasi menjadi tepat 100%.',
    tip: 'Kriteria C1 & C2 bersifat Cost (lebih kecil lebih baik), sedangkan C3–C5 bersifat Benefit (lebih besar lebih baik).',
  },
  {
    id: 'filters',
    targetId: 'strict-filters',
    badge: 'Fitur 4 · Kapasitas, Filter & Mode MOORA',
    title: 'Kapasitas Tamu, Filter Ketat & Normalisasi',
    description:
      'Pilih kapasitas kamar (Ber-2, Bawa Anak, atau Isi 4 Orang) agar perhitungan tarif menyesuaikan tipe kamar nyata, lalu batasi harga, gerbang tol, bintang, fasilitas wajib, serta mode Global vs Subset.',
    tip: 'Mode Global Context disarankan agar urutan peringkat tetap stabil bebas dari Rank Reversal.',
  },
  {
    id: 'visuals',
    targetId: 'visual-stage',
    badge: 'Fitur 5 · Peta & Grafik Interaktif',
    title: 'Peta Koridor Tol & Grafik Analitik',
    description:
      'Beralih antar tab untuk melihat posisi hotel terhadap GT Karawang Barat (KM 47) & Timur (KM 54), grafik batang skor Yi, serta perbandingan kontribusi Benefit (+) vs Cost (-).',
    tip: 'Klik pin pada peta atau batang grafik untuk langsung menyorot hotel terkait.',
  },
  {
    id: 'ranking',
    targetId: 'rank-and-fluctuation',
    badge: 'Fitur 6 · Peringkat & Tren Bulanan',
    title: 'Daftar Peringkat Lengkap & Fluktuasi Antar-Bulan',
    description:
      'Lihat peringkat #01 hingga #10 lengkap dengan rincian hitungannya (klik salah satu baris untuk membuka rincian skor & modal detail). Di bawahnya tersedia grafik pergerakan peringkat antar bulan.',
    tip: 'Anda dapat beralih antara mode Peringkat (#1–#10) dan mode Skor Yi pada grafik fluktuasi.',
  },
  {
    id: 'nav',
    targetId: 'main-nav',
    badge: 'Fitur 7 · Navigasi Halaman',
    title: 'Halaman Audit Matematis & Panel Admin',
    description:
      'Menu "02 Audit MOORA" menampilkan pembuktian lengkap Matriks Keputusan (X), Normalisasi (R), Terbobot (V), hingga unduh CSV. Menu "03 Admin" dipakai pengelola untuk memperbarui data hotel & bobot.',
    tip: 'Kapan saja Anda butuh mengulang tanya-jawab atau panduan ini, klik tombol "Asisten Pilih Hotel" atau "Panduan Web".',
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
    const cardWidth = Math.min(430, viewport.w - 32);
    const spaceBelow = viewport.h - rect.bottom;
    const spaceAbove = rect.top;
    const clampedLeft = Math.max(
      16,
      Math.min(viewport.w - cardWidth - 16, rect.left),
    );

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
      cardStyle = {
        bottom: 20,
        right: 20,
        width: cardWidth,
      };
    }
  } else {
    cardStyle = {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: Math.min(430, viewport.w - 32),
    };
  }

  return (
    <div className="fixed inset-0 z-50 pointer-events-none">
      {/* 4 Light-Blurred Backdrop Panes around the highlighted element (NO dark backdrop) */}
      {rect ? (
        <>
          <div
            aria-hidden="true"
            className="fixed left-0 right-0 top-0 bg-[#F8F4EC]/55 backdrop-blur-[5px] pointer-events-auto transition-all duration-150"
            style={{ height: rect.top }}
          />
          <div
            aria-hidden="true"
            className="fixed bottom-0 left-0 right-0 bg-[#F8F4EC]/55 backdrop-blur-[5px] pointer-events-auto transition-all duration-150"
            style={{ top: rect.bottom }}
          />
          <div
            aria-hidden="true"
            className="fixed left-0 bg-[#F8F4EC]/55 backdrop-blur-[5px] pointer-events-auto transition-all duration-150"
            style={{
              top: rect.top,
              height: rect.height,
              width: rect.left,
            }}
          />
          <div
            aria-hidden="true"
            className="fixed right-0 bg-[#F8F4EC]/55 backdrop-blur-[5px] pointer-events-auto transition-all duration-150"
            style={{
              top: rect.top,
              height: rect.height,
              left: rect.right,
            }}
          />
          {/* Highlight Frame around active target */}
          <div
            aria-hidden="true"
            className="fixed rounded-md border-2 border-[var(--brand-pine)] shadow-[0_0_0_4px_rgba(232,184,75,0.5)] pointer-events-none transition-all duration-150"
            style={{
              top: rect.top,
              left: rect.left,
              width: rect.width,
              height: rect.height,
            }}
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-[#F8F4EC]/55 backdrop-blur-[5px] pointer-events-auto"
        />
      )}

      {/* Tutorial Callout Card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-tour-title"
        style={cardStyle}
        className="fixed z-10 pointer-events-auto max-h-[52vh] overflow-y-auto rounded-lg border-2 border-[var(--ink-primary)] bg-[var(--surface-paper)] p-4 shadow-[0_18px_45px_rgba(31,26,22,0.18)] sm:max-h-none sm:p-5 editorial-scroll"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--brand-pine)]">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              {currentStep.badge} · {stepIdx + 1}/{WEBSITE_GUIDE_STEPS.length}
            </span>
            <h3
              id="guide-tour-title"
              className="mt-1 font-display text-lg font-bold leading-snug text-[var(--ink-primary)]"
            >
              {currentStep.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan website"
            className="min-h-11 min-w-11 inline-flex shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {currentStep.description}
        </p>

        <div className="mt-3 rounded border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
          <strong className="text-[var(--ink-primary)]">Tips:</strong> {currentStep.tip}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
          <div className="flex items-center gap-1.5">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="min-h-11 inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Kembali
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-md border border-[var(--border-hairline)] bg-transparent px-3 py-2 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)]"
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
            className="min-h-11 inline-flex items-center gap-1.5 rounded-md bg-[var(--brand-pine)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--brand-pine-hover)]"
          >
            <Check className="h-3.5 w-3.5 text-[#F7ECCF]" aria-hidden="true" />
            {isLastStep ? 'Oke, Mengerti' : 'Oke, Lanjut'}
          </button>
        </div>
      </div>
    </div>
  );
}
