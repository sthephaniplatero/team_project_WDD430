"use client";

import { CheckCircle2, X } from "lucide-react";
import { useEffect } from "react";

type ToastProps = {
  message: string | null;
  onDismiss: () => void;
  /** How long it stays, in ms. */
  duration?: number;
};

/**
 * Floating confirmation in the bottom-right corner (above the mobile bottom bar).
 * Announced politely to screen readers and dismissed on its own or with the close button.
 */
export function Toast({ message, onDismiss, duration = 5000 }: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onDismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-20 left-4 z-[60] flex justify-end md:bottom-6"
    >
      {message && (
        <div className="toast-in pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-2xl ring-1 ring-white/10">
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-emerald-400" strokeWidth={2} />
          <p className="text-body-sm font-medium">{message}</p>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="-mr-1 shrink-0 rounded-md p-1 text-white/70 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
