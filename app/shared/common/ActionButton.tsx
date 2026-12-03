"use client";

import React, { forwardRef } from "react";
import { Tooltip } from "@mui/material";
import { Loader2 } from "lucide-react";

/**
 * Shared buttons for the portal. Visual language follows the Agents / Skills modules:
 * 10px radius, 12px semibold text, subtle 1px border, visible focus ring, quiet shadow.
 */
export type AppButtonVariant = "primary" | "secondary" | "danger" | "ghost";
export type AppButtonSize = "sm" | "md";

const base =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] border font-semibold leading-4 transition-all duration-150 cursor-pointer select-none active:enabled:scale-[0.98] " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4513b] " +
  "disabled:cursor-not-allowed disabled:opacity-55 [&_svg]:shrink-0";

const variants: Record<AppButtonVariant, string> = {
  primary:
    "bg-gradient-to-b from-[#f7624d] to-[#ee4630] border-[#e2402b] text-white shadow-[0_1px_2px_rgba(15,30,54,0.12),0_6px_14px_-6px_rgba(244,81,59,0.55),inset_0_1px_0_rgba(255,255,255,0.22)] hover:enabled:from-[#f2543e] hover:enabled:to-[#dd3b26] hover:enabled:shadow-[0_2px_4px_rgba(15,30,54,0.12),0_10px_20px_-8px_rgba(244,81,59,0.65)]",
  secondary:
    "bg-white border-[#cfd8e3] text-[#1e293b] shadow-[0_1px_2px_rgba(15,30,54,0.05)] hover:enabled:bg-[#f7f9fc] hover:enabled:border-[#b8c4d3] dark:bg-transparent dark:border-[#3a4658] dark:text-[#e4eaf3] dark:hover:enabled:bg-white/5",
  danger:
    "bg-white border-[#f4c5bf] text-[#c2361f] shadow-[0_1px_2px_rgba(15,30,54,0.05)] hover:enabled:bg-[#fff4f2] hover:enabled:border-[#eaa197] dark:bg-transparent dark:border-[#6a3029] dark:text-[#ff9c8f]",
  ghost:
    "bg-transparent border-transparent text-[#334155] hover:enabled:bg-[#f1f5f9] dark:text-[#cbd5e1] dark:hover:enabled:bg-white/5",
};

const sizes: Record<AppButtonSize, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-3.5 text-[13px]",
};

export interface AppButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  loading?: boolean;
  /** Shown as a tooltip; useful to explain why the button is disabled. */
  tooltip?: React.ReactNode;
}

export const AppButton = forwardRef<HTMLButtonElement, AppButtonProps>(function AppButton(
  { variant = "secondary", size = "md", icon, trailingIcon, loading = false, tooltip, className = "", children, disabled, type = "button", ...rest },
  ref,
) {
  const button = (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : icon}
      {children}
      {!loading && trailingIcon}
    </button>
  );
  if (!tooltip) return button;
  // A wrapper span keeps the tooltip working while the button is disabled.
  return (
    <Tooltip title={tooltip}>
      <span className="inline-flex">{button}</span>
    </Tooltip>
  );
});

export type IconActionTone = "default" | "danger" | "accent";

const iconTones: Record<IconActionTone, string> = {
  default:
    "bg-white text-[#475569] border-[#dce4ef] hover:enabled:text-[#f4513b] hover:enabled:border-[#f4b4aa] hover:enabled:bg-[#fff7f5] dark:bg-transparent dark:border-[#3a4658] dark:text-[#cbd5e1]",
  danger:
    "bg-white text-[#d0402b] border-[#f6cdc7] hover:enabled:bg-[#fff1ef] hover:enabled:border-[#eaa197] dark:bg-transparent dark:border-[#6a3029] dark:text-[#ff9c8f]",
  accent:
    "bg-[#fff0ec] text-[#f4513b] border-[#f8c9c1] hover:enabled:bg-[#ffe5df] dark:bg-[#f4513b]/15 dark:border-[#f4513b]/30",
};

export interface IconActionProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Required: used for the tooltip and the accessible name. */
  label: string;
  icon: React.ReactNode;
  tone?: IconActionTone;
  size?: "sm" | "md";
  loading?: boolean;
  /** Overrides the tooltip text (for example to explain a disabled state). */
  tooltip?: React.ReactNode;
}

/** Compact bordered icon-only button with a tooltip, used for row, card and toolbar actions. */
export const IconAction = forwardRef<HTMLButtonElement, IconActionProps>(function IconAction(
  { label, icon, tone = "default", size = "md", loading = false, tooltip, className = "", disabled, type = "button", ...rest },
  ref,
) {
  const dim = size === "sm" ? "w-7 h-7" : "w-8 h-8";
  return (
    <Tooltip title={tooltip ?? label}>
      <span className="inline-flex">
        <button
          ref={ref}
          type={type}
          aria-label={label}
          disabled={disabled || loading}
          className={`${dim} inline-flex items-center justify-center rounded-[9px] border transition-all duration-150 cursor-pointer active:enabled:scale-95 shadow-[0_1px_2px_rgba(15,30,54,0.04)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4513b] disabled:cursor-not-allowed disabled:opacity-45 [&_svg]:w-4 [&_svg]:h-4 ${iconTones[tone]} ${className}`}
          {...rest}
        >
          {loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : icon}
        </button>
      </span>
    </Tooltip>
  );
});

export default AppButton;
