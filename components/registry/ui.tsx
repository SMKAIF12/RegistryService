"use client";

import React, { useId, useState, type ReactNode } from "react";
import dayjs from "dayjs";
import { Box, Dialog, TextField } from "@mui/material";
import {
  Ban, Bot, CheckCircle2, CircleDashed, Check, Copy, Cpu, Archive, Gauge, Plug, ShieldCheck, Sparkles, Wrench, XCircle, BadgeCheck, CircleAlert, X,
} from "lucide-react";
import PortalLayout from "@/app/shared/layout/PortalLayout";
import { SharedBadge } from "@/app/shared/common/UIComponents";
import { AppButton } from "@/app/shared/common/ActionButton";
import FieldLabel from "@/app/shared/common/FieldLabel";
import { RegistryError, errorName } from "@/lib/registry/errors";
import type { Environment, Kind, ValidationIssue, VersionState } from "@/lib/registry/types";
import { userName } from "@/lib/mockUsers";

/* ── Page shell (same padding as the portal's list pages) ───────────────── */

export function PageShell({ children, breadcrumbs = true }: { children: ReactNode; breadcrumbs?: boolean }) {
  return (
    <PortalLayout showBreadcrumbs={breadcrumbs}>
      <Box sx={{ p: { xs: "16px", sm: "24px", md: "24px 32px" }, minWidth: 0 }}>{children}</Box>
    </PortalLayout>
  );
}

/* ── Formatting ─────────────────────────────────────────────────────────── */

export const formatDate = (value?: string) => (value && dayjs(value).isValid() ? dayjs(value).format("DD MMM YYYY, hh:mm a") : "");
export const formatDay = (value?: string) => (value && dayjs(value).isValid() ? dayjs(value).format("DD MMM YYYY") : "");
export const shortId = (id?: string) => (id ? id.slice(0, 8) : "");
export const shortDigest = (digest?: string) => (digest ? `${digest.slice(0, 13)}…${digest.slice(-6)}` : "");
export const refText = (ref: { kind?: string; name: string; version: string }) => `${ref.kind ? `${ref.kind}/` : ""}${ref.name}@${ref.version}`;
export const person = (id?: string) => userName(id);

/* ── Badges ─────────────────────────────────────────────────────────────── */

const STATE_STYLE: Record<VersionState, { variant: string; icon: ReactNode; label: string }> = {
  DRAFT: { variant: "warning", icon: <CircleDashed className="h-3 w-3 shrink-0" />, label: "Draft" },
  VALIDATED: { variant: "info", icon: <CheckCircle2 className="h-3 w-3 shrink-0" />, label: "Validated" },
  APPROVED: { variant: "violet", icon: <BadgeCheck className="h-3 w-3 shrink-0" />, label: "Approved" },
  PUBLISHED: { variant: "success", icon: <Sparkles className="h-3 w-3 shrink-0" />, label: "Published" },
  DEPRECATED: { variant: "secondary", icon: <Archive className="h-3 w-3 shrink-0" />, label: "Deprecated" },
  RETIRED: { variant: "neutral", icon: <XCircle className="h-3 w-3 shrink-0" />, label: "Retired" },
  REVOKED: { variant: "destructive", icon: <Ban className="h-3 w-3 shrink-0" />, label: "Revoked" },
};

export function StateBadge({ state, size = "default" }: { state?: VersionState; size?: "sm" | "default" }) {
  if (!state) return <SharedBadge variant="neutral" size={size}>—</SharedBadge>;
  const style = STATE_STYLE[state] ?? { variant: "neutral", icon: null, label: state };
  return <SharedBadge variant={style.variant} size={size} icon={style.icon}>{style.label}</SharedBadge>;
}

const ENV_STYLE: Record<Environment, string> = { dev: "secondary", test: "info", stg: "violet", prod: "default" };
export function EnvBadge({ env, size = "default" }: { env: Environment; size?: "sm" | "default" }) {
  return <SharedBadge variant={ENV_STYLE[env]} size={size} className="uppercase tracking-wide">{env}</SharedBadge>;
}

export const KIND_ICON: Record<Kind, React.ElementType> = { Agent: Bot, Tool: Wrench, ModelProfile: Cpu, Policy: ShieldCheck, Connector: Plug, PoolPolicy: Gauge };
export const KIND_LABEL: Record<Kind, string> = { Agent: "Agent", Tool: "Tool", ModelProfile: "Model profile", Policy: "Policy", Connector: "Connector", PoolPolicy: "Pool policy" };
export function KindBadge({ kind }: { kind: Kind }) {
  const Icon = KIND_ICON[kind];
  return <SharedBadge variant="secondary" size="sm" icon={<Icon className="h-3 w-3 shrink-0" />}>{KIND_LABEL[kind]}</SharedBadge>;
}

export function RevokedBadge() {
  return <SharedBadge variant="destructive" icon={<Ban className="h-3 w-3 shrink-0" />}>Revoked</SharedBadge>;
}
export function ActiveBadge({ label = "Active" }: { label?: string }) {
  return <SharedBadge variant="success" icon={<CheckCircle2 className="h-3 w-3 shrink-0" />}>{label}</SharedBadge>;
}

export function Labels({ labels }: { labels?: string[] }) {
  if (!labels?.length) return <span className="text-xs italic text-[#64748b]">No labels</span>;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {labels.map((label) => <SharedBadge key={label} variant="outline" size="sm">{label}</SharedBadge>)}
    </span>
  );
}

/* ── Digest and code ────────────────────────────────────────────────────── */

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" aria-label={label} title={label}
      onClick={(event) => { event.stopPropagation(); navigator.clipboard?.writeText(value).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); }).catch(() => undefined); }}
      className="inline-grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded-md text-[#64748b] transition hover:bg-[#f1f5f9] hover:text-[#f4513b] dark:hover:bg-white/5">
      {copied ? <Check size={13} className="text-emerald-600" aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
    </button>
  );
}

export function Digest({ value, full = false }: { value?: string; full?: boolean }) {
  if (!value) return <span className="text-xs italic text-[#64748b]">Set when published</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <code className="truncate rounded border border-[#e2e8f0] bg-[#f8fafc] px-1.5 py-0.5 font-mono text-[11px] text-[#1e293b] dark:border-[#303b4c] dark:bg-white/5 dark:text-[#e4eaf3]" title={value}>
        {full ? value : shortDigest(value)}
      </code>
      <CopyButton value={value} label="Copy digest" />
    </span>
  );
}

export function JsonBlock({ value, maxHeight = 420 }: { value: unknown; maxHeight?: number }) {
  const text = JSON.stringify(value, null, 2);
  return (
    <div className="relative">
      <div className="absolute right-2 top-2"><CopyButton value={text} label="Copy JSON" /></div>
      <pre style={{ maxHeight }} className="m-0 overflow-auto rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 font-mono text-[12px] leading-relaxed text-[#1e293b] dark:border-[#303b4c] dark:bg-[#0d1117] dark:text-[#e4eaf3]">
        {text}
      </pre>
    </div>
  );
}

/** "POST /agents" style label for showing which endpoint a screen calls. */
export function Endpoint({ method, path }: { method: string; path: string }) {
  const tone = method === "GET" ? "text-[#1d4ed8] bg-[#eff4ff] dark:bg-[#132338] dark:text-[#93c5fd]" : method === "DELETE" ? "text-[#c01048] bg-[#fff1f3] dark:bg-[#2f1419] dark:text-[#fda4af]" : "text-[#067647] bg-[#ecfdf3] dark:bg-[#0f2a1c] dark:text-[#75e0a2]";
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
      <span className={`rounded px-1.5 py-0.5 font-bold ${tone}`}>{method}</span>
      <span className="text-[#475569] dark:text-[#a3b1c7]">{path}</span>
    </span>
  );
}

/* ── Errors ─────────────────────────────────────────────────────────────── */

export function IssueList({ issues }: { issues: ValidationIssue[] }) {
  return (
    <ul className="m-0 list-none space-y-1.5 p-0">
      {issues.map((issue, index) => (
        <li key={`${issue.path}-${index}`} className="flex items-start gap-2 text-[12px] leading-5">
          <SharedBadge variant={issue.code === "SPEC_INVALID" ? "warning" : "destructive"} size="sm">{issue.code}</SharedBadge>
          <span className="min-w-0"><code className="font-mono text-[11px] text-[#475569] dark:text-[#a3b1c7]">{issue.path}</code> · {issue.message}</span>
        </li>
      ))}
    </ul>
  );
}

/** Shows a Registry error the way the guide asks: code, fixed message, details, correlation id. */
export function RegistryErrorPanel({ error, onClose, title }: { error: unknown; onClose?: () => void; title?: string }) {
  if (!error) return null;
  const registryError = error instanceof RegistryError ? error : null;
  const details = registryError?.body.details;
  const issues = details?.issues as ValidationIssue[] | undefined;
  const fields = details?.fields as { field: string; message: string }[] | undefined;
  const rest = details ? Object.fromEntries(Object.entries(details).filter(([key]) => key !== "issues" && key !== "fields")) : undefined;
  return (
    <div role="alert" className="mb-4 rounded-xl border border-[#fecdd6] bg-[#fff1f3] p-4 text-[13px] dark:border-[#5f2430] dark:bg-[#2f1419]">
      <div className="flex items-start gap-3">
        <CircleAlert size={18} className="mt-0.5 shrink-0 text-[#c01048] dark:text-[#fda4af]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-[#9f1239] dark:text-[#fda4af]">{title ?? registryError?.body.message ?? (error instanceof Error ? error.message : "Something went wrong")}</strong>
            {registryError && <SharedBadge variant="destructive" size="sm">{registryError.status} · {errorName(registryError.code)}</SharedBadge>}
          </div>
          {title && registryError && <p className="m-0 mt-1 text-[#9f1239] dark:text-[#fda4af]">{registryError.body.message}</p>}
          {issues?.length ? <div className="mt-2.5"><IssueList issues={issues} /></div> : null}
          {fields?.length ? <ul className="m-0 mt-2 list-disc pl-5 text-[12px]">{fields.map((item) => <li key={item.field}><code className="font-mono">{item.field}</code>: {item.message}</li>)}</ul> : null}
          {rest && Object.keys(rest).length > 0 && <pre className="m-0 mt-2 overflow-auto rounded-lg bg-white/70 p-2.5 font-mono text-[11px] dark:bg-black/30">{JSON.stringify(rest, null, 2)}</pre>}
          {registryError && <p className="m-0 mt-2 text-[11px] text-[#9f1239]/80 dark:text-[#fda4af]/80">errorCode {registryError.code} · correlationId <code className="font-mono">{registryError.body.correlationId}</code></p>}
        </div>
        {onClose && <button type="button" aria-label="Dismiss" onClick={onClose} className="cursor-pointer rounded p-1 text-[#9f1239] hover:bg-black/5"><X size={15} aria-hidden="true" /></button>}
      </div>
    </div>
  );
}

/* ── Dialogs ────────────────────────────────────────────────────────────── */

/** A dialog with optional reason or comment text, for lifecycle actions. */
export function ActionDialog({ open, title, description, confirmLabel, tone = "primary", reasonLabel, reasonRequired = false, busy, onConfirm, onCancel, children, icon }: {
  open: boolean; title: string; description?: ReactNode; confirmLabel: string; tone?: "primary" | "danger";
  reasonLabel?: string; reasonRequired?: boolean; busy?: boolean; onConfirm: (text: string) => void; onCancel: () => void; children?: ReactNode; icon?: ReactNode;
}) {
  const [text, setText] = useState("");
  const id = useId();
  const invalid = reasonRequired && text.trim().length < 3;
  return (
    <Dialog open={open} onClose={busy ? undefined : onCancel} aria-labelledby={id} TransitionProps={{ onExited: () => setText("") }}
      slotProps={{ paper: { sx: { width: 500, maxWidth: "calc(100vw - 32px)", borderRadius: "20px", backgroundImage: "none", boxShadow: "0 30px 70px -20px rgba(15,30,54,0.5)" } } }}>
      <div className="flex items-start gap-4 px-6 pb-4 pt-6">
        {icon && <span aria-hidden="true" className={`grid h-11 w-11 shrink-0 place-items-center rounded-[13px] [&_svg]:h-5 [&_svg]:w-5 ${tone === "danger" ? "bg-[#fff1f3] text-[#c01048] dark:bg-[#2f1419] dark:text-[#fda4af]" : "bg-[#fff0ec] text-[#d63d28] dark:bg-[#f4513b]/15 dark:text-[#ff9c8f]"}`}>{icon}</span>}
        <div className="min-w-0 flex-1">
          <h2 id={id} className="mp-display m-0 text-[18px] font-bold text-[#0f1e36] dark:text-[#e4eaf3]">{title}</h2>
          {description && <div className="mt-1 text-[13px] leading-5 text-[#556274] dark:text-[#a3b1c7]">{description}</div>}
        </div>
      </div>
      <div className="px-6 pb-5">
        {children}
        {reasonLabel && (
          <div className="mt-2">
            <FieldLabel htmlFor={`${id}-text`}>{reasonRequired ? `${reasonLabel} *` : reasonLabel}</FieldLabel>
            <TextField id={`${id}-text`} fullWidth multiline minRows={3} value={text} onChange={(event) => setText(event.target.value)}
              placeholder={reasonRequired ? "At least 3 characters. Kept on the record." : "Optional. Recorded with the action."} />
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-[#eef2f6] bg-[#fcfdfe] px-6 py-3.5 dark:border-[#303b4c] dark:bg-white/[0.02]">
        <AppButton variant="secondary" disabled={busy} onClick={onCancel}>Cancel</AppButton>
        <AppButton variant={tone === "danger" ? "danger" : "primary"} loading={busy} disabled={invalid} tooltip={invalid ? "Give a reason of at least 3 characters" : undefined} onClick={() => onConfirm(text.trim())}>
          {confirmLabel}
        </AppButton>
      </div>
    </Dialog>
  );
}

/* ── Small layout helpers ───────────────────────────────────────────────── */

export function StatTile({ label, value, hint, icon, tone = "neutral", onClick }: { label: string; value: ReactNode; hint?: ReactNode; icon: ReactNode; tone?: "neutral" | "brand" | "success" | "warning" | "error" | "info"; onClick?: () => void }) {
  const tones: Record<string, string> = {
    neutral: "bg-[#f1f5f9] text-[#475569] dark:bg-white/5 dark:text-[#a3b1c7]",
    brand: "bg-[#fff0ec] text-[#f4513b] dark:bg-[#f4513b]/15",
    success: "bg-[#ecfdf3] text-[#067647] dark:bg-[#0f2a1c] dark:text-[#75e0a2]",
    warning: "bg-[#fffaeb] text-[#b54708] dark:bg-[#2d2210] dark:text-[#fcd34d]",
    error: "bg-[#fff1f3] text-[#c01048] dark:bg-[#2f1419] dark:text-[#fda4af]",
    info: "bg-[#eff4ff] text-[#1d4ed8] dark:bg-[#132338] dark:text-[#93c5fd]",
  };
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick}
      className={`mp-rise flex min-w-0 items-start gap-3.5 rounded-2xl border border-[#e8edf3] bg-white p-4 text-left shadow-[0_1px_2px_rgba(15,30,54,0.04),0_18px_40px_-30px_rgba(15,30,54,0.3)] transition dark:border-[#303b4c] dark:bg-[#121517] ${onClick ? "cursor-pointer hover:-translate-y-0.5 hover:border-[#f4b4aa]" : ""}`}>
      <span aria-hidden="true" className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl [&_svg]:h-[18px] [&_svg]:w-[18px] ${tones[tone]}`}>{icon}</span>
      <span className="min-w-0">
        <span className="block text-[12px] font-medium text-[#556274] dark:text-[#a3b1c7]">{label}</span>
        <span className="mp-display block text-[24px] font-bold leading-tight text-[#0f1e36] dark:text-[#e4eaf3]">{value}</span>
        {hint && <span className="mt-0.5 block text-[11px] text-[#64748b]">{hint}</span>}
      </span>
    </Tag>
  );
}

export function Notice({ tone = "info", children, icon, action }: { tone?: "info" | "warning" | "error" | "success"; children: ReactNode; icon?: ReactNode; action?: ReactNode }) {
  const tones: Record<string, string> = {
    info: "border-[#c7d7fe] bg-[#eff4ff] text-[#1d4ed8] dark:border-[#1f3d63] dark:bg-[#132338] dark:text-[#93c5fd]",
    warning: "border-[#fedf89] bg-[#fffaeb] text-[#b54708] dark:border-[#5c4416] dark:bg-[#2d2210] dark:text-[#fcd34d]",
    error: "border-[#fecdd6] bg-[#fff1f3] text-[#c01048] dark:border-[#5f2430] dark:bg-[#2f1419] dark:text-[#fda4af]",
    success: "border-[#abefc6] bg-[#ecfdf3] text-[#067647] dark:border-[#1f5133] dark:bg-[#0f2a1c] dark:text-[#75e0a2]",
  };
  return (
    <div role="status" className={`mb-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[12.5px] leading-5 ${tones[tone]}`}>
      {icon && <span className="mt-0.5 shrink-0 [&_svg]:h-4 [&_svg]:w-4" aria-hidden="true">{icon}</span>}
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}

export function SectionTitle({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="m-0 text-[16px] font-semibold text-[#0f1e36] dark:text-[#e4eaf3]">{title}</h2>
        {description && <p className="m-0 mt-0.5 text-xs text-[#556274] dark:text-[#a3b1c7]">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** Rounded white panel, the portal's card surface. */
export function Panel({ children, className = "", padded = true }: { children: ReactNode; className?: string; padded?: boolean }) {
  return (
    <div className={`min-w-0 rounded-2xl border border-[#e8edf3] bg-white shadow-[0_1px_2px_rgba(15,30,54,0.04),0_18px_40px_-26px_rgba(15,30,54,0.2)] dark:border-[#303b4c] dark:bg-[#121517] ${padded ? "p-5" : ""} ${className}`}>
      {children}
    </div>
  );
}
