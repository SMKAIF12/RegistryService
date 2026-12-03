"use client";
import React from "react";

export type BadgeVariant =
  | "default"
  | "secondary"
  | "success"
  | "warning"
  | "destructive"
  | "info"
  | "outline"
  | "neutral"
  | "violet";

export type BadgeSize = "default" | "sm" | "lg";

const variantStyles: Record<BadgeVariant, string> = {
  default:
    "bg-[#fff0ec] text-[#f4513b] border-[#fecdc6] dark:bg-[#f4513b]/15 dark:text-[#f4513b] dark:border-[#f4513b]/30",
  secondary:
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  success:
    "bg-[#edf9f4] text-[#1c7257] border-[#b9ead4] dark:bg-[#1c2a25] dark:text-[#5fc8a0] dark:border-[#2f463d]",
  warning:
    "bg-[#fcf8eb] text-[#9f5b1a] border-[#f3e1a2] dark:bg-[#2b2519] dark:text-[#e6b94f] dark:border-[#483c26]",
  destructive:
    "bg-rose-50 text-rose-700 border-rose-200/90 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800/60",
  info:
    "bg-[#f0f5fc] text-[#2f57b5] border-[#c8dbf5] dark:bg-[#1b2431] dark:text-[#7bace8] dark:border-[#2f3f55]",
  outline:
    "border-slate-300 text-slate-700 bg-white hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300",
  neutral:
    "bg-gray-100 text-gray-600 border-gray-200/90 dark:bg-gray-800/40 dark:text-gray-400 dark:border-gray-700/40",
  violet:
    "bg-[#f5f3fc] text-[#6a3db4] border-[#ddd6f4] dark:bg-[#25212f] dark:text-[#ae99e7] dark:border-[#3f3852]",
};

const sizeStyles: Record<BadgeSize, string> = {
  sm: "px-2 py-0.5 text-[11px] leading-4",
  default: "px-2.5 py-0.5 text-[12px] leading-4",
  lg: "px-3 py-1 text-xs leading-normal",
};

export interface BadgeOptions {
  variant?: BadgeVariant | string;
  size?: BadgeSize | string;
  className?: string;
}

export function badgeVariants({
  variant = "default",
  size = "default",
  className = "",
}: BadgeOptions = {}): string {
  const base =
    "inline-flex items-center gap-1 rounded-full font-medium select-none transition-colors border";
  const vClass = variantStyles[variant as BadgeVariant] || variantStyles.default;
  const sClass = sizeStyles[size as BadgeSize] || sizeStyles.default;
  return [base, vClass, sClass, className].filter(Boolean).join(" ");
}

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant | string;
  size?: BadgeSize | string;
  icon?: React.ReactNode;
}

export function Badge({
  className = "",
  variant = "default",
  size = "default",
  icon,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={`${badgeVariants({ variant, size, className })} whitespace-nowrap`}
      {...props}
    >
      {icon}
      {children}
    </span>
  );
}

export default Badge;
