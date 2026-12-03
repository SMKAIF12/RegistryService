"use client";

import React from "react";
import ToastSurface, { toastDuration } from "./ToastSurface";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  message: string;
  duration?: number;
  actions?: ToastAction[];
  visible?: boolean;
}

// Window event-based dispatcher to ensure zero desync during Fast Refresh / re-renders
export const toast = {
  notify: (
    message: string,
    options?: { variant?: ToastVariant; duration?: number; actions?: ToastAction[] }
  ): string => {
    const id = Math.random().toString(36).substring(2, 9);
    const item: ToastItem = {
      id,
      variant: options?.variant || "info",
      message,
      duration: options?.duration ?? toastDuration(options?.variant || "info"),
      actions: options?.actions,
      visible: true,
    };

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("inext-toast-add", { detail: item }));
    }
    return id;
  },
  success: (message: string, options?: { duration?: number; actions?: ToastAction[] }): string =>
    toast.notify(message, { ...options, variant: "success" }),
  error: (message: string, options?: { duration?: number; actions?: ToastAction[] }): string =>
    toast.notify(message, { ...options, variant: "error" }),
  warning: (message: string, options?: { duration?: number; actions?: ToastAction[] }): string =>
    toast.notify(message, { ...options, variant: "warning" }),
  info: (message: string, options?: { duration?: number; actions?: ToastAction[] }): string =>
    toast.notify(message, { ...options, variant: "info" }),
  dismiss: (id?: string): void => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("inext-toast-dismiss", { detail: { id } }));
    }
  },
};

export interface ToastCardProps {
  t: ToastItem;
  variant?: ToastVariant;
  message?: string;
  actions?: ToastAction[];
}

export function ToastCard({ t, variant, message, actions }: ToastCardProps) {
  const tone = variant || t.variant || "info";
  const currentActions = actions || t.actions;
  return (
    <ToastSurface
      tone={tone}
      duration={t.duration ?? toastDuration(tone)}
      onClose={() => toast.dismiss(t.id)}
      className="mp-rise"
      actions={currentActions?.length ? currentActions.map((action) => (
        <button
          key={action.label}
          type="button"
          onClick={() => {
            action.onClick();
            toast.dismiss(t.id);
          }}
          className="cursor-pointer rounded-sm border-0 bg-transparent p-0 text-[12px] font-semibold text-[#c8341f] hover:underline focus-visible:outline-2 focus-visible:outline-[#f4513b] dark:text-[#ff9c8f]"
        >
          {action.label}
        </button>
      )) : undefined}
    >
      {message || t.message}
    </ToastSurface>
  );
}

export default toast;
