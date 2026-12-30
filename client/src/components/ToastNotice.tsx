import { createPortal } from 'react-dom';
import { CheckCircle2 } from 'lucide-react';

interface ToastNoticeProps {
  message: string | null;
}

export function ToastNotice({ message }: ToastNoticeProps) {
  if (!message) return null;

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="toast-enter pointer-events-none fixed bottom-5 left-1/2 z-[90] inline-flex max-w-[90vw] items-center gap-2 rounded-full border border-[#38bdf8]/40 bg-[#0c4a6e] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_12px_30px_rgba(12,74,110,0.32)]"
    >
      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#7dd3fc]" aria-hidden="true" />
      <span className="truncate">{message}</span>
    </div>,
    document.body,
  );
}
