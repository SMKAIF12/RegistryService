"use client";

import React, { useState, type ReactNode } from "react";
import { AlertTriangle, ArrowLeft, Check, Copy, Trash2 } from "lucide-react";
import { AppButton } from "@/app/shared/common/ActionButton";
import { initialsOf } from "@/app/shared/common/ResourceCard";

/**
 * Shared detail-view building blocks, extracted from the AI Agents detail page so every module's
 * individual item view has the same header, tabs, cards and field rows. No accordions.
 */

export interface DetailTab { id: string; label: string; }

export interface DetailPageLayoutProps {
  /** Breadcrumb back label, e.g. "All Clients". */
  backLabel: string;
  onBack: () => void;
  /** Shown muted after the back label, usually the ID. */
  breadcrumbDetail?: string;
  title: string;
  subtitle?: ReactNode;
  /** Initials source (defaults to title) or custom avatar node. */
  avatar?: ReactNode;
  status?: ReactNode;
  /** Badges next to the status (scope, type...). */
  badges?: ReactNode;
  /** Header actions (AppButton elements). */
  actions?: ReactNode;
  tabs?: DetailTab[];
  activeTab?: string;
  onTabChange?: (id: string) => void;
  /** Content shown above the tab panel inside the panel (e.g. a notice). */
  notice?: ReactNode;
  busy?: boolean;
  /** Prefix for tab element ids, must be unique on the page. */
  idPrefix?: string;
  children: ReactNode;
}

export function DetailPageLayout({
  backLabel, onBack, breadcrumbDetail, title, subtitle, avatar, status, badges, actions,
  tabs, activeTab, onTabChange, notice, busy = false, idPrefix = "detail", children,
}: DetailPageLayoutProps) {
  const avatarNode = avatar === undefined || typeof avatar === "string" ? initialsOf((avatar as string) ?? title, "?") : avatar;
  return (
    <div className="flex min-w-0 flex-col gap-3.5" aria-busy={busy}>
      <div>
        <button type="button" disabled={busy} onClick={onBack}
          className="inline-flex max-w-full items-center gap-2 rounded-md text-xs font-semibold text-[#475569] transition hover:text-[#0f1e36] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4513b] dark:text-[#a3b1c7] dark:hover:text-white">
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {backLabel}
          {breadcrumbDetail && <span className="truncate font-normal text-[#64748b] dark:text-[#8b98ad]">/ {breadcrumbDetail}</span>}
        </button>
      </div>

      <div className="flex flex-col items-start justify-between gap-4 mp-hero mp-rise rounded-2xl border border-[#e8edf3] px-6 py-5 shadow-[0_1px_2px_rgba(15,30,54,0.04),0_18px_40px_-26px_rgba(15,30,54,0.25)] sm:flex-row sm:items-center dark:border-[#303b4c]">
        <div className="flex min-w-0 items-center gap-3.5">
          <div aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#fbd9d1] bg-gradient-to-br from-[#fff4f0] to-[#ffdfd5] text-base shadow-[0_10px_20px_-12px_rgba(244,81,59,0.6)] font-bold text-[#f4513b] dark:border-[#f4513b]/30 dark:from-[#f4513b]/20 dark:to-[#f4513b]/10">
            {avatarNode}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="m-0 truncate text-xl font-semibold tracking-tight text-[#0f1e36] sm:text-2xl dark:text-[#e4eaf3]">{title}</h1>
              {status}
              {badges}
            </div>
            {subtitle && <p className="m-0 mt-1 text-[13px] leading-relaxed text-[#556274] dark:text-[#a3b1c7]">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 self-end sm:self-auto">{actions}</div>}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#e8edf3] bg-white shadow-[0_1px_2px_rgba(15,30,54,0.04),0_18px_40px_-26px_rgba(15,30,54,0.2)] dark:border-[#303b4c] dark:bg-[#121517]">
        {tabs && tabs.length > 1 && (
          <div role="tablist" aria-label={`${title} details`}
            className="flex gap-2 overflow-x-auto border-b border-[#e2e8f0] bg-[#f8fafc]/60 px-4 sm:px-6 dark:border-[#303b4c] dark:bg-white/[0.02]">
            {tabs.map((item) => {
              const selected = item.id === activeTab;
              return (
                <button key={item.id} type="button" role="tab" id={`${idPrefix}-tab-${item.id}`}
                  aria-selected={selected} aria-controls={`${idPrefix}-panel`} tabIndex={selected ? 0 : -1}
                  onClick={() => onTabChange?.(item.id)}
                  onKeyDown={(event) => {
                    const i = tabs.findIndex((tab) => tab.id === item.id);
                    const nextIndex = event.key === "ArrowRight" ? (i + 1) % tabs.length
                      : event.key === "ArrowLeft" ? (i + tabs.length - 1) % tabs.length
                      : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : -1;
                    if (nextIndex < 0) return;
                    event.preventDefault();
                    onTabChange?.(tabs[nextIndex].id);
                    document.getElementById(`${idPrefix}-tab-${tabs[nextIndex].id}`)?.focus();
                  }}
                  className={`cursor-pointer whitespace-nowrap border-b-2 px-3 py-3.5 text-[13px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4513b] ${
                    selected ? "border-[#f4513b] text-[#f4513b]" : "border-transparent text-[#556274] hover:border-[#cbd5e1] hover:text-[#0f1e36] dark:text-[#a3b1c7] dark:hover:text-white"
                  }`}>
                  {item.label}
                </button>
              );
            })}
          </div>
        )}
        <div key={activeTab} className="mp-fade bg-[#fcfdfe] p-5 sm:p-6 dark:bg-transparent" role={tabs && tabs.length > 1 ? "tabpanel" : undefined} id={`${idPrefix}-panel`}
          aria-labelledby={tabs && tabs.length > 1 ? `${idPrefix}-tab-${activeTab}` : undefined}>
          {notice}
          {children}
        </div>
      </div>
    </div>
  );
}

/** Two-column responsive grid of DetailCards. */
export function DetailGrid({ children, columns = 2 }: { children: ReactNode; columns?: 1 | 2 | 3 }) {
  const cols = columns === 3 ? "lg:grid-cols-2 2xl:grid-cols-3" : columns === 2 ? "lg:grid-cols-2" : "";
  return <div className={`grid grid-cols-1 items-start gap-5 ${cols}`}>{children}</div>;
}

export function DetailStack({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-col gap-5">{children}</div>;
}

/** Titled card of related configuration. Optional Edit link opens the matching wizard step. */
export function DetailCard({ title, description, onEdit, editLabel = "Edit", action, children }: {
  title: string; description?: string; onEdit?: () => void; editLabel?: string; action?: ReactNode; children: ReactNode;
}) {
  return (
    <section aria-label={title} className="min-w-0 rounded-xl border border-[#e8edf3] bg-white p-5 shadow-[0_1px_2px_rgba(15,30,54,0.03)] transition-shadow duration-200 hover:shadow-[0_12px_28px_-18px_rgba(15,30,54,0.22)] dark:border-[#303b4c] dark:bg-transparent">
      <div className="mb-3.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0 text-[16px] font-semibold text-[#0f1e36] dark:text-[#e4eaf3]">{title}</h2>
          {description && <p className="m-0 mt-0.5 text-xs text-[#556274] dark:text-[#a3b1c7]">{description}</p>}
        </div>
        {action}
        {onEdit && (
          <button type="button" onClick={onEdit} aria-label={`${editLabel} ${title}`}
            className="shrink-0 cursor-pointer rounded-md px-1.5 py-0.5 text-xs font-semibold text-[#f4513b] transition hover:bg-[#fff0ec] focus-visible:outline-2 focus-visible:outline-[#f4513b] dark:hover:bg-[#f4513b]/15">
            {editLabel}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

/** Label / value row. Empty values render as "Not set". */
export function FieldRow({ label, children, mono = false }: { label: string; children?: ReactNode; mono?: boolean }) {
  const empty = children === undefined || children === null || children === "";
  return (
    <div className="grid grid-cols-[130px_minmax(0,1fr)] items-center gap-3 border-b border-[#f1f5f9] py-2.5 text-[13px] last:border-b-0 sm:grid-cols-[170px_minmax(0,1fr)] dark:border-[#263040]">
      <span className="font-medium text-[#556274] dark:text-[#a3b1c7]">{label}</span>
      <div className={`min-w-0 break-words leading-relaxed ${empty ? "italic text-[#64748b]" : "text-[#1e293b] dark:text-[#e4eaf3]"} ${mono && !empty ? "font-mono" : ""}`}>
        {empty ? "Not set" : children}
      </div>
    </div>
  );
}

export function CodeValue({ children }: { children: ReactNode }) {
  return <code className="rounded border border-[#e2e8f0] bg-[#f8fafc] px-2 py-0.5 font-mono text-xs text-[#1e293b] dark:border-[#303b4c] dark:bg-white/5 dark:text-[#e4eaf3]">{children}</code>;
}

/** Simple list of items (name, detail, optional badge). */
export function DetailList({ items, empty }: { items: { id: string; name: ReactNode; detail?: ReactNode; badge?: ReactNode }[]; empty: string }) {
  if (!items.length) return <p className="m-0 text-xs italic text-[#64748b]">{empty}</p>;
  return (
    <ul className="m-0 list-none divide-y divide-[#f1f5f9] p-0 dark:divide-[#263040]">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-4 py-3 text-[13px] last:pb-0">
          <div className="min-w-0">
            <strong className="block font-medium text-[#1e293b] dark:text-[#e4eaf3]">{item.name}</strong>
            {item.detail && <small className="mt-0.5 block text-[12px] text-[#556274] dark:text-[#a3b1c7]">{item.detail}</small>}
          </div>
          {item.badge}
        </li>
      ))}
    </ul>
  );
}

/** Settings tab danger zone with a single delete action. */
export function DangerZone({ entity, description, onDelete, disabled, disabledReason }: {
  entity: string; description?: string; onDelete: () => void; disabled?: boolean; disabledReason?: string;
}) {
  return (
    <div className="max-w-2xl rounded-xl border border-[#f6cdc7] bg-[#fff8f7] p-5 dark:border-[#5a2d29] dark:bg-[#2b1d1c]">
      <div className="mb-1 flex items-center gap-2 text-xs font-bold text-[#b42318] dark:text-[#ffb4ab]">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" /> Danger zone
      </div>
      <p className="mb-4 mt-0 text-xs leading-relaxed text-[#475569] dark:text-[#cbd5e1]">
        {description ?? `Permanently remove this ${entity.toLowerCase()} and its configuration. This cannot be undone.`}
      </p>
      <AppButton variant="danger" icon={<Trash2 size={14} aria-hidden="true" />} disabled={disabled}
        tooltip={disabled ? disabledReason : undefined} onClick={onDelete}>
        Delete {entity}
      </AppButton>
    </div>
  );
}

/** Header action that copies an ID to the clipboard. */
export function CopyIdButton({ value, label = "Copy ID" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <AppButton variant="secondary"
      icon={copied ? <Check size={14} className="text-emerald-600" aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      onClick={() => {
        navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        }).catch(() => { /* clipboard unavailable */ });
      }}>
      {copied ? "Copied" : label}
    </AppButton>
  );
}

/** "On" / "Off" pill for boolean settings. */
export function Flag({ on, onLabel = "Enabled", offLabel = "Disabled" }: { on: boolean; onLabel?: string; offLabel?: string }) {
  return (
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${on ? "border-[#b9ead4] bg-[#edf9f4] text-[#1c7257]" : "border-slate-200 bg-slate-100 text-slate-600"}`}>
      {on ? onLabel : offLabel}
    </span>
  );
}
