"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ToastItem, ToastCard } from "./Toast";

export function AppToaster() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    const handleAdd = (e: Event) => {
      const customEvent = e as CustomEvent<ToastItem>;
      if (!customEvent.detail) return;
      const item = customEvent.detail;

      setToasts((prev) => [...prev.filter((t) => t.id !== item.id), item]);
    };

    const handleDismiss = (e: Event) => {
      const customEvent = e as CustomEvent<{ id?: string }>;
      const id = customEvent.detail?.id;
      if (id) {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      } else {
        setToasts([]);
      }
    };

    window.addEventListener("inext-toast-add", handleAdd);
    window.addEventListener("inext-toast-dismiss", handleDismiss);

    return () => {
      window.removeEventListener("inext-toast-add", handleAdd);
      window.removeEventListener("inext-toast-dismiss", handleDismiss);
    };
  }, []);

  if (!mounted || toasts.length === 0) return null;

  const content = (
    <div
      aria-live="polite"
      className="fixed top-[80px] right-6 z-[999999] flex flex-col gap-2.5 pointer-events-none [&>*]:pointer-events-auto max-sm:right-4"
    >
      {toasts.map((t) => (
        <ToastCard key={t.id} t={t} />
      ))}
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
}

export default AppToaster;
