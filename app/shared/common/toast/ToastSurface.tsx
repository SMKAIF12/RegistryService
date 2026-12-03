"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, CircleAlert, Info, TriangleAlert, X } from "lucide-react";

export type ToastTone = "success" | "error" | "warning" | "info";

const TONES: Record<ToastTone, { title: string; Icon: typeof Check; tile: string; bar: string }> = {
  success: { title: "Success", Icon: Check, tile: "bg-[#e8f7f0] text-[#1f7a58] dark:bg-emerald-500/15 dark:text-emerald-300", bar: "bg-[#329b81]" },
  error: { title: "Error", Icon: CircleAlert, tile: "bg-[#fdecea] text-[#c0281c] dark:bg-red-500/15 dark:text-red-300", bar: "bg-[#d93025]" },
  warning: { title: "Warning", Icon: TriangleAlert, tile: "bg-[#fdf4e0] text-[#96570f] dark:bg-amber-500/15 dark:text-amber-300", bar: "bg-[#d9912b]" },
  info: { title: "Info", Icon: Info, tile: "bg-[#eaf2fd] text-[#2f57b5] dark:bg-blue-500/15 dark:text-blue-300", bar: "bg-[#4f7bea]" },
};

/** Errors and warnings stay longer, because they need reading. */
export const toastDuration = (tone: ToastTone) => (tone === "error" || tone === "warning" ? 8000 : 4500);

/** Notification card. It closes itself after `duration`, and waits while the pointer or focus is on it. */
export default function ToastSurface({ tone, children, onClose, duration = toastDuration(tone), actions, className = "" }: Readonly<{
  tone: ToastTone;
  children: ReactNode;
  onClose: () => void;
  /** Milliseconds; 0 keeps it open until closed. */
  duration?: number;
  actions?: ReactNode;
  className?: string;
}>) {
  const { title, Icon, tile, bar } = TONES[tone];
  const [paused, setPaused] = useState(false);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);

  // The full time starts again when the pointer leaves, and the bar restarts with it.
  useEffect(() => {
    if (paused || duration <= 0) return;
    const timer = setTimeout(() => close.current(), duration);
    return () => clearTimeout(timer);
  }, [paused, duration]);

  return (
    <div role="alert" data-tone={tone}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}
      className={`relative w-[calc(100vw-32px)] overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_24px_48px_-20px_rgba(15,30,54,0.4),0_2px_8px_rgba(15,30,54,0.06)] sm:w-[380px] dark:border-[#303b4c] dark:bg-[#161b22] ${className}`}>
      <div className="flex items-start gap-3 py-3 pl-3.5 pr-2.5">
        <span aria-hidden="true" className={`grid h-9 w-9 shrink-0 place-items-center rounded-[10px] ${tile}`}><Icon size={18} strokeWidth={2.4} /></span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[13px] font-semibold leading-5 text-[#0f1e36] dark:text-[#e4eaf3]">{title}</p>
          <div className="max-h-40 overflow-y-auto break-words text-[13px] leading-5 text-[#556274] dark:text-[#a3b1c7] [&_strong]:font-semibold [&_strong]:text-[#0f1e36] dark:[&_strong]:text-[#e4eaf3]">{children}</div>
          {actions && <div className="mt-1.5 flex flex-wrap gap-3">{actions}</div>}
        </div>
        <button type="button" aria-label="Close" onClick={onClose}
          className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-[#64748b] transition-colors hover:bg-[#f1f5f9] hover:text-[#0f1e36] focus-visible:outline-2 focus-visible:outline-[#f4513b] dark:text-[#a3b1c7] dark:hover:bg-white/10 dark:hover:text-[#e4eaf3]">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {duration > 0 && (
        <div aria-hidden="true" className="h-[3px] bg-[#f1f5f9] dark:bg-white/10">
          {!paused && <div className={`h-full origin-left motion-reduce:hidden ${bar}`} style={{ animation: `mp-toast-bar ${duration}ms linear forwards` }} />}
        </div>
      )}
    </div>
  );
}
