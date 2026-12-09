"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Archive, Ban, BadgeCheck, Check, CircleCheck, Pencil, Rocket, ShieldAlert, XCircle } from "lucide-react";
import { AppButton } from "@/app/shared/common/ActionButton";
import { useMockUser } from "@/context/MockUserContext";
import { registry } from "@/lib/registry/api";
import { useAction } from "@/lib/registry/hooks";
import { SHOW_DELIVERY } from "@/lib/features";
import type { Version, VersionState, VersionSummary } from "@/lib/registry/types";
import { ActionDialog, formatDate, person, refText, RegistryErrorPanel, StateBadge } from "./ui";

const MAIN: VersionState[] = ["DRAFT", "VALIDATED", "APPROVED", "PUBLISHED", "DEPRECATED", "RETIRED"];

/** DRAFT → VALIDATED → APPROVED → PUBLISHED → DEPRECATED → RETIRED, with REVOKED as a branch. */
export function LifecycleStepper({ version }: { version: Version | VersionSummary }) {
  const revoked = version.state === "REVOKED";
  const reachedIndex = revoked ? (version.deprecatedAt ? 4 : 3) : MAIN.indexOf(version.state);
  const meta: Record<VersionState, { who?: string; when?: string }> = {
    DRAFT: { who: version.authoredBy, when: version.createdAt },
    VALIDATED: { when: version.validation?.ok ? version.validation.at : undefined },
    APPROVED: { who: version.approvedBy, when: version.approvedAt },
    PUBLISHED: { who: version.publishedBy, when: version.publishedAt },
    DEPRECATED: { when: version.deprecatedAt },
    RETIRED: { when: version.retiredAt },
    REVOKED: { when: version.revokedAt },
  };
  return (
    <div className="overflow-x-auto">
      <ol className="m-0 flex min-w-[560px] list-none items-start p-0">
        {MAIN.map((state, index) => {
          const done = index < reachedIndex || (index === reachedIndex && !revoked && state === "RETIRED");
          const current = index === reachedIndex && !revoked;
          const info = meta[state];
          return (
            <li key={state} className="relative flex flex-1 flex-col items-center text-center">
              {index > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-[13px] h-[2px] w-full ${index <= reachedIndex ? "bg-[#f4513b]" : "bg-[#e2e8f0] dark:bg-[#303b4c]"}`} />}
              <span className={`relative z-10 grid h-7 w-7 place-items-center rounded-full border-2 text-[11px] font-bold ${current ? "border-[#f4513b] bg-[#fff0ec] text-[#f4513b] shadow-[0_0_0_4px_rgba(244,81,59,0.14)] dark:bg-[#2e1a16]" : done ? "border-[#f4513b] bg-[#f4513b] text-white" : "border-[#e2e8f0] bg-white text-[#94a3b8] dark:border-[#303b4c] dark:bg-[#121517]"}`}>
                {done ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : index + 1}
              </span>
              <span className={`mt-2 text-[12px] font-semibold ${current ? "text-[#f4513b]" : "text-[#334155] dark:text-[#cbd5e1]"}`}>{state.charAt(0) + state.slice(1).toLowerCase()}</span>
              <span className="mt-0.5 min-h-[30px] px-1 text-[11px] leading-4 text-[#64748b]">
                {info.when ? <>{formatDate(info.when)}{info.who && <><br />{person(info.who)}</>}</> : index <= reachedIndex ? "" : "—"}
              </span>
            </li>
          );
        })}
      </ol>
      {revoked && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#fecdd6] bg-[#fff1f3] px-4 py-3 text-[12.5px] text-[#9f1239] dark:border-[#5f2430] dark:bg-[#2f1419] dark:text-[#fda4af]">
          <Ban size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div><strong>Revoked {formatDate(version.revokedAt)}.</strong> The digest is denied: resolve and admission refuse it and everything built on it. Not reversible.{version.revokedReason && <> Reason: “{version.revokedReason}”</>}</div>
        </div>
      )}
    </div>
  );
}

export type ActionId = "validate" | "approve" | "publish" | "deprecate" | "retire" | "revoke";

/**
 * Who acts next on this version, and whether that is the person signed in.
 * Follows the guide: Author validates, someone else approves, Publish publishes, then release and promote.
 */
export function NextStepNotice({ version, releaseHref }: { version: Version | VersionSummary; releaseHref?: string }) {
  const { user, allows } = useMockUser();
  const own = version.authoredBy === user.id || version.lastEditedBy === user.id;
  const step = ((): { text: string; mine: boolean; who: string } | null => {
    switch (version.state) {
      case "DRAFT":
        return version.validation?.ok === false
          ? { text: "fix the validation issues, then validate again", mine: allows("author"), who: "the author" }
          : { text: "validate this draft", mine: allows("author"), who: "an author" };
      case "VALIDATED":
        return { text: "approve this version", mine: allows("approve") && !own, who: `a reviewer other than ${person(version.authoredBy)}${version.lastEditedBy !== version.authoredBy ? ` and ${person(version.lastEditedBy)}` : ""}` };
      case "APPROVED":
        return { text: "publish this version", mine: allows("publish"), who: "a release manager" };
      case "PUBLISHED":
        return SHOW_DELIVERY && version.kind === "Agent" ? { text: "add it to a release, then promote the alias", mine: allows("publish"), who: "a release manager" } : null;
      default:
        return null;
    }
  })();
  if (!step) return null;
  return (
    <div role="status" className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] ${step.mine ? "border-[#abefc6] bg-[#ecfdf3] text-[#067647] dark:border-[#1f5133] dark:bg-[#0f2a1c] dark:text-[#75e0a2]" : "border-[#e2e8f0] bg-[#f8fafc] text-[#475569] dark:border-[#303b4c] dark:bg-white/5 dark:text-[#a3b1c7]"}`}>
      <span>{step.mine ? <><strong>Your turn:</strong> {step.text}.</> : <><strong>Waiting for {step.who}</strong> to {step.text}.</>}</span>
      {step.mine && version.state === "PUBLISHED" && releaseHref && <Link href={releaseHref} className="text-[12px] font-semibold underline">Add to release</Link>}
    </div>
  );
}

const ACTIONS: Record<ActionId, { label: string; from: VersionState[]; title: string; description: string; confirm: string; icon: React.ReactNode; tone?: "danger" }> = {
  validate: { label: "Validate", from: ["DRAFT", "VALIDATED"], title: "Validate this version?", description: "Checks the body against the kind schema and checks every dependency exists and is PUBLISHED. On failure it stays DRAFT and the issues are listed.", confirm: "Validate", icon: <CircleCheck /> },
  approve: { label: "Approve", from: ["VALIDATED"], title: "Approve this version?", description: "Approval must come from someone other than the author or last editor. Any later edit clears it.", confirm: "Approve", icon: <BadgeCheck /> },
  publish: { label: "Publish", from: ["APPROVED"], title: "Publish this version?", description: "The body is frozen and sealed with a digest. It can never change again. Dependencies are re-checked first.", confirm: "Publish", icon: <Rocket /> },
  deprecate: { label: "Deprecate", from: ["PUBLISHED"], title: "Deprecate this version?", description: "It keeps running where it is released, but it can no longer go into a new release.", confirm: "Deprecate", icon: <Archive /> },
  retire: { label: "Retire", from: ["DEPRECATED"], title: "Retire this version?", description: "End of life. Refused while a live alias still points at a release that holds it (409 VERSION_ON_HOLD).", confirm: "Retire", icon: <XCircle /> },
  revoke: { label: "Revoke", from: ["PUBLISHED", "DEPRECATED"], title: "Revoke this version?", description: "Emergency stop. The digest is banned from the next resolve or admission, together with every version built on it. This cannot be undone.", confirm: "Revoke version", icon: <ShieldAlert />, tone: "danger" },
};

/** The lifecycle buttons for one version, following the guide's "which button is enabled when" table. */
export function VersionActions({ version, editHref, onChanged, compact = false, only }: { version: Version | VersionSummary; editHref?: string; onChanged?: (version: Version) => void; compact?: boolean; only?: ActionId[] }) {
  const { user, allows } = useMockUser();
  const { busy, error, setError, run } = useAction();
  const [open, setOpen] = useState<ActionId | null>(null);
  const [dependents, setDependents] = useState<VersionSummary[] | null>(null);
  const api = registry();
  const v = version.version;
  const id = version.entryId;
  const ownWork = version.authoredBy === user.id || version.lastEditedBy === user.id;

  const can: Record<ActionId, { show: boolean; disabledReason?: string }> = {
    validate: { show: ACTIONS.validate.from.includes(version.state), disabledReason: allows("author") ? undefined : "Needs Registry.Author" },
    approve: { show: version.state === "VALIDATED", disabledReason: !allows("approve") ? "Needs Registry.Approve" : ownWork ? "You authored or last edited this version. Someone else must approve it." : undefined },
    publish: { show: version.state === "APPROVED", disabledReason: allows("publish") ? undefined : "Needs Registry.Publish" },
    deprecate: { show: version.state === "PUBLISHED", disabledReason: allows("publish") ? undefined : "Needs Registry.Publish" },
    retire: { show: version.state === "DEPRECATED", disabledReason: allows("publish") ? undefined : "Needs Registry.Publish" },
    revoke: { show: ACTIONS.revoke.from.includes(version.state), disabledReason: allows("revokeVersion") ? undefined : "Needs Registry.Admin" },
  };
  const editable = ["DRAFT", "VALIDATED", "APPROVED"].includes(version.state);

  async function confirm(action: ActionId, text: string) {
    const body = { expectedRevision: version.revision, ...(text ? { comment: text } : {}) };
    const call = {
      validate: () => api.validateVersion(id, v, body),
      approve: () => api.approveVersion(id, v, body),
      publish: () => api.publishVersion(id, v, body),
      deprecate: () => api.deprecateVersion(id, v, body),
      retire: () => api.retireVersion(id, v, body),
      revoke: () => api.revokeVersion(id, v, { reason: text, expectedRevision: version.revision }),
    }[action];
    const result = await run(action, call, (value) => `${refText(value)} is now ${value.state}`);
    setOpen(null);
    if (result) onChanged?.(result);
  }

  function start(action: ActionId) {
    setError(null);
    setOpen(action);
    if (action === "revoke" || action === "retire") {
      setDependents(null);
      api.listDependents(id, v).then((page) => setDependents(page.items)).catch(() => setDependents([]));
    }
  }

  const order: ActionId[] = ["validate", "approve", "publish", "deprecate", "retire", "revoke"];
  // The highlighted button is the next forward step for the current state.
  const primary = ({ DRAFT: "validate", VALIDATED: "approve", APPROVED: "publish" } as Partial<Record<VersionState, ActionId>>)[version.state];

  return (
    <>
      {error && !compact && <div className="w-full"><RegistryErrorPanel error={error} onClose={() => setError(null)} /></div>}
      <div className="flex flex-wrap items-center gap-2">
        {editHref && editable && (
          allows("author")
            ? <Link href={editHref}><AppButton variant="secondary" icon={<Pencil size={14} aria-hidden="true" />}>Edit</AppButton></Link>
            : <AppButton variant="secondary" disabled tooltip="Needs Registry.Author" icon={<Pencil size={14} aria-hidden="true" />}>Edit</AppButton>
        )}
        {order.filter((action) => can[action].show && (!only || only.includes(action))).map((action) => (
          <AppButton key={action} variant={action === "revoke" ? "danger" : action === primary ? "primary" : "secondary"}
            icon={<span className="[&_svg]:h-3.5 [&_svg]:w-3.5">{ACTIONS[action].icon}</span>}
            disabled={Boolean(can[action].disabledReason) || Boolean(busy)} tooltip={can[action].disabledReason}
            loading={busy === action} onClick={() => start(action)}>
            {ACTIONS[action].label}
          </AppButton>
        ))}
      </div>
      {compact && error && <div className="mt-3 w-full"><RegistryErrorPanel error={error} onClose={() => setError(null)} /></div>}

      {open && (
        <ActionDialog open title={ACTIONS[open].title} icon={ACTIONS[open].icon} tone={ACTIONS[open].tone}
          description={<><StateBadge state={version.state} size="sm" /> <strong className="font-mono text-[12px]">{refText(version)}</strong><br />{ACTIONS[open].description}</>}
          confirmLabel={ACTIONS[open].confirm} reasonLabel={open === "revoke" ? "Reason" : "Comment"} reasonRequired={open === "revoke"}
          busy={busy === open} onCancel={() => setOpen(null)} onConfirm={(text) => confirm(open, text)}>
          {(open === "revoke" || open === "retire") && (
            <div className="mb-3 rounded-xl border border-[#e8edf3] bg-[#f8fafc] p-3 text-[12px] dark:border-[#303b4c] dark:bg-white/5">
              <strong className="block text-[#0f1e36] dark:text-[#e4eaf3]">Impact: versions that depend on this one</strong>
              {dependents === null ? <span className="text-[#64748b]">Loading dependents…</span>
                : dependents.length === 0 ? <span className="text-[#64748b]">Nothing depends on this version.</span>
                  : <ul className="m-0 mt-1 list-disc pl-5">{dependents.map((item) => <li key={item.versionId}><span className="font-mono">{refText(item)}</span> <StateBadge state={item.state} size="sm" /></li>)}</ul>}
            </div>
          )}
        </ActionDialog>
      )}
    </>
  );
}
