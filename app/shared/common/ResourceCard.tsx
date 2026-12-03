"use client";

import React from "react";
import { Skeleton } from "@mui/material";

export interface ResourceCardFact {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
}

export interface ResourceCardProps {
  title: React.ReactNode;
  /** Secondary line under the title, typically the resource ID. */
  subtitle?: React.ReactNode;
  /** Initials string or a custom element shown in the avatar tile. */
  avatar?: React.ReactNode;
  /** Status badge shown top-right. */
  status?: React.ReactNode;
  /** Up to ~4 label/value pairs. Keep it short so cards stay scannable. */
  facts?: ResourceCardFact[];
  /** Muted meta text on the footer's left, for example "Created 12 Jan 2026". */
  meta?: React.ReactNode;
  /** Footer actions (IconAction buttons). Clicks inside do not open the card. */
  actions?: React.ReactNode;
  onOpen?: () => void;
  openLabel?: string;
  selected?: boolean;
}

export function initialsOf(name?: string | null, fallback = "—") {
  const parts = (name || "").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return fallback;
}

/** Card used by the Card view of listing pages. Same data and actions as the table row. */
export function ResourceCard({ title, subtitle, avatar, status, facts = [], meta, actions, onOpen, openLabel, selected }: ResourceCardProps) {
  const avatarNode = typeof avatar === "string" ? initialsOf(avatar) : avatar;
  return (
    <article
      onClick={onOpen}
      onKeyDown={(event) => {
        if (!onOpen || event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(); }
      }}
      tabIndex={onOpen ? 0 : undefined}
      role={onOpen ? "button" : undefined}
      aria-label={onOpen ? openLabel : undefined}
      data-selected={selected || undefined}
      className={`group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-white mp-rise shadow-[0_1px_2px_rgba(15,30,54,0.04)] transition-[border-color,box-shadow] duration-200 dark:bg-[#121517] ${
        selected ? "border-[#f4513b]/60" : "border-[#e2e8f0] dark:border-[#303b4c]"
      } ${onOpen ? "cursor-pointer hover:border-[#cbd5e1] hover:shadow-[0_8px_20px_-10px_rgba(15,30,54,0.18)] dark:hover:border-[#475569] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4513b]" : ""}`}
    >
      <div className="flex items-start gap-3 px-5 pt-5">
        {avatarNode !== undefined && avatarNode !== null && (
          <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#f1f5f9] text-[13px] font-semibold text-[#475569] dark:bg-white/10 dark:text-[#cbd5e1]">
            {avatarNode}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-semibold leading-5 text-[#0f1e36] dark:text-[#e4eaf3]">{title}</div>
          {subtitle && <div className="mt-0.5 truncate font-mono text-[11px] leading-4 text-[#556274] dark:text-[#a3b1c7]">{subtitle}</div>}
        </div>
        {status && <div className="shrink-0">{status}</div>}
      </div>

      {facts.length > 0 && (
        <dl className="m-0 grid gap-2.5 px-5 pb-5 pt-4">
          {facts.map((fact) => (
            <div key={fact.label} className="grid min-w-0 grid-cols-[minmax(84px,40%)_minmax(0,1fr)] items-start gap-3 text-[13px] leading-5">
              <dt className="flex min-w-0 items-center gap-1.5 text-[#556274] dark:text-[#a3b1c7]">
                {fact.icon && <span className="shrink-0 text-[#94a3b8] [&_svg]:h-3.5 [&_svg]:w-3.5" aria-hidden="true">{fact.icon}</span>}
                <span className="truncate">{fact.label}</span>
              </dt>
              <dd className="m-0 min-w-0 truncate font-medium text-[#1e293b] dark:text-[#e4eaf3]">{fact.value === "" || fact.value === "-" || fact.value === null || fact.value === undefined ? "—" : fact.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {(meta || actions) && (
        <footer className="mt-auto flex min-h-[52px] items-center justify-between gap-3 border-t border-[#eef2f6] px-5 py-3 dark:border-[#303b4c]">
          <span className="min-w-0 truncate text-xs text-[#556274] dark:text-[#a3b1c7]">{meta}</span>
          {actions && (
            <div className="flex shrink-0 items-center gap-1.5" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
              {actions}
            </div>
          )}
        </footer>
      )}
    </article>
  );
}

/** Responsive grid for ResourceCard items. */
export function ResourceCardGrid({ children, minCardWidth = 270 }: { children: React.ReactNode; minCardWidth?: number }) {
  return (
    <div className="grid gap-5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${minCardWidth}px, 100%), 1fr))` }}>
      {children}
    </div>
  );
}

export function ResourceCardSkeleton({ count = 6, minCardWidth = 270 }: { count?: number; minCardWidth?: number }) {
  return (
    <ResourceCardGrid minCardWidth={minCardWidth}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} aria-hidden="true" className="flex flex-col gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-4 dark:border-[#303b4c] dark:bg-[#121517]">
          <div className="flex items-center gap-3">
            <Skeleton variant="rounded" width={40} height={40} sx={{ borderRadius: "12px" }} />
            <div className="flex-1"><Skeleton width="60%" height={18} /><Skeleton width="40%" height={14} /></div>
          </div>
          <Skeleton width="85%" height={14} /><Skeleton width="70%" height={14} /><Skeleton width="55%" height={14} />
        </div>
      ))}
    </ResourceCardGrid>
  );
}

export default ResourceCard;
