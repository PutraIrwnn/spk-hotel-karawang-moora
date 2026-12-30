import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { RuteInapMark } from './RuteInapMark.tsx';

interface BrandIntroSplashProps {
  /** True when app bootstrap data has finished loading (or errored). */
  ready: boolean;
  /** Minimum display duration in ms so the hop animation reads smoothly. */
  minDurationMs?: number;
  /** Optional callback fired once the splash exit completes. */
  onFinish?: () => void;
}

/**
 * Full-viewport brand entrance splash featuring the bouncing Rute Inap pin-bed mark.
 * Plays smoothly on page load, stays synced with actual data loading, and unmounts cleanly.
 */
export function BrandIntroSplash({ ready, minDurationMs = 1350, onFinish }: BrandIntroSplashProps) {
  const [minElapsed, setMinElapsed] = useState(false);
  const [phase, setPhase] = useState<'active' | 'exiting' | 'done'>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return 'done';
    }
    return 'active';
  });

  useEffect(() => {
    if (phase === 'done') return;
    const timer = window.setTimeout(() => setMinElapsed(true), minDurationMs);
    return () => window.clearTimeout(timer);
  }, [minDurationMs, phase]);

  useEffect(() => {
    if (phase !== 'active' || !ready || !minElapsed) return;
    setPhase('exiting');
  }, [phase, ready, minElapsed]);

  useEffect(() => {
    if (phase !== 'exiting') return;
    const timer = window.setTimeout(() => {
      setPhase('done');
      onFinish?.();
    }, 440);
    return () => window.clearTimeout(timer);
  }, [phase, onFinish]);

  if (phase === 'done') return null;

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      aria-label="Membuka Rute Inap"
      className={`fixed inset-0 z-[80] flex flex-col items-center justify-center bg-[var(--bg-canvas)] px-6 text-center ${
        phase === 'exiting' ? 'intro-exit' : ''
      }`}
    >
      {/* Subtle radial Coastal Sky halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(14,165,233,0.12)_0%,rgba(248,250,252,0)_70%)]"
      />

      {/* Bouncing Rute Inap Pin-Bed Mark + synced ground shadow + ripple */}
      <div className="relative flex flex-col items-center">
        <div className="pin-hop relative z-10 text-[var(--brand)]">
          <RuteInapMark className="h-20 w-20 sm:h-24 sm:w-24" />
        </div>

        <div className="relative -mt-1 flex h-5 w-20 items-center justify-center">
          <span
            aria-hidden="true"
            className="pin-ripple absolute h-4 w-12 rounded-[100%] border border-[var(--brand-bright)]"
          />
          <span
            aria-hidden="true"
            className="pin-shadow h-2 w-10 rounded-[100%] bg-[var(--brand-deep)]"
          />
        </div>
      </div>

      {/* Brand Wordmark */}
      <div className="intro-wordmark mt-6">
        <p className="text-3xl font-extrabold leading-none tracking-[-0.035em] text-[var(--ink-primary)] sm:text-4xl">
          Rute<span className="font-medium text-[var(--brand)]">Inap</span>
        </p>
      </div>

      <p className="intro-tagline mt-2.5 text-xs font-medium text-[var(--ink-muted)] sm:text-sm">
        Menyiapkan hotel terbaik di koridor Karawang
      </p>

      {/* Subtle sliding accent bar */}
      <div className="intro-tagline mt-5 h-1 w-40 overflow-hidden rounded-full bg-[var(--border-hairline)]">
        <div className="hotel-loader-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[var(--brand)] via-[var(--brand-bright)] to-[var(--brand)]" />
      </div>
    </div>,
    document.body,
  );
}
