"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Archive, Ban, BadgeCheck, Check, CircleCheck, Pencil, Rocket, ShieldAlert, XCircle } from "lucide-react";
import { AppButton } from "@/app/shared/common/ActionButton";
import { useMockUser } from "@/context/MockUserContext";
import type { RegistryAction } from "@/lib/mockUsers";
import { registry } from "@/lib/registry/api";
import { useAction } from "@/lib/registry/hooks";
import { SHOW_DELIVERY, SHOW_EMERGENCY_STOP } from "@/lib/features";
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
        return SHOW_DELIVERY && version.kind === "Agent" ? { text: "add it to a release, then make the release live", mine: allows("publish"), who: "a release manager" } : null;
      default:
        return null;
    }
  })();
  if (!step) return null;
  // Failed only because a pinned version is not published yet: the fix is someone else's publish, or an edit.
  const issues = version.state === "DRAFT" && version.validation?.ok === false ? version.validation.issues : [];
  if (issues.length && issues.every((issue) => issue.code === "DEPENDENCY_NOT_PUBLISHED")) {
    return (
      <div role="status" className="mb-4 rounded-xl border border-[#fedf89] bg-[#fffaeb] px-4 py-3 text-[13px] text-[#b54708] dark:border-[#5c4416] dark:bg-[#2d2210] dark:text-[#fcd34d]">
        <strong>Blocked by a dependency:</strong> something this version pins is not published yet (details below). Ask someone with Publish to publish it, then validate again. Or edit the draft to pin a version that is already published.
      </div>
    );
  }
  return (
    <div role="status" className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] ${step.mine ? "border-[#abefc6] bg-[#ecfdf3] text-[#067647] dark:border-[#1f5133] dark:bg-[#0f2a1c] dark:text-[#75e0a2]" : "border-[#e2e8f0] bg-[#f8fafc] text-[#475569] dark:border-[#303b4c] dark:bg-white/5 dark:text-[#a3b1c7]"}`}>
      <span>{step.mine ? <><strong>Your turn:</strong> {step.text}.</> : <><strong>Waiting for {step.who}</strong> to {step.text}.</>}</span>
      {step.mine && version.state === "PUBLISHED" && releaseHref && <Link href={releaseHref} className="text-[12px] font-semibold underline">Add to release</Link>}
    </div>
  );
}

export const ACTIONS: Record<ActionId, { label: string; from: VersionState[]; title: string; description: string; confirm: string; icon: React.ReactNode; tone?: "danger" }> = {
  validate: { label: "Validate", from: ["DRAFT", "VALIDATED"], title: "Validate this version?", description: "Checks the body against the kind schema and checks every dependency exists and is PUBLISHED. On failure it stays DRAFT and the issues are listed.", confirm: "Validate", icon: <CircleCheck /> },
  approve: { label: "Approve", from: ["VALIDATED"], title: "Approve this version?", description: "Approval must come from someone other than the author or last editor. Any later edit clears it.", confirm: "Approve", icon: <BadgeCheck /> },
  publish: { label: "Publish", from: ["APPROVED"], title: "Publish this version?", description: "The body is frozen and sealed with a digest. It can never change again. Dependencies are re-checked first.", confirm: "Publish", icon: <Rocket /> },
  deprecate: { label: "Deprecate", from: ["PUBLISHED"], title: "Deprecate this version?", description: "It keeps running where it is released, but it can no longer go into a new release.", confirm: "Deprecate", icon: <Archive /> },
  retire: { label: "Retire", from: ["DEPRECATED"], title: "Retire this version?", description: "End of life. Refused while it is still live in an environment (409 VERSION_ON_HOLD).", confirm: "Retire", icon: <XCircle /> },
  revoke: { label: "Revoke", from: ["PUBLISHED", "DEPRECATED"], title: "Revoke this version?", description: "Emergency stop. The digest is banned from the next resolve or admission. Everything built on it is blocked too, though its state does not change. This cannot be undone.", confirm: "Revoke version", icon: <ShieldAlert />, tone: "danger" },
};

export const ACTION_ORDER: ActionId[] = ["validate", "approve", "publish", "deprecate", "retire", "revoke"];

/**
 * Whether one action applies to a version for this user.
 * show: the version's state allows it. blocked: "role" when the user's roles do not allow it,
 * "own" when they authored or last edited the version and so may not approve it.
 */
export interface ActionRule { show: boolean; blocked?: "role" | "own"; reason?: string }

/** The guide's "which button is enabled when" table, in one place for every screen. */
export function actionRules(version: Version | VersionSummary, userId: string, allows: (action: RegistryAction) => boolean): Record<ActionId, ActionRule> {
  const own = version.authoredBy === userId || version.lastEditedBy === userId;
  const needs = (ok: boolean, role: string): Omit<ActionRule, "show"> => (ok ? {} : { blocked: "role", reason: `Needs ${role}` });
  return {
    validate: { show: ACTIONS.validate.from.includes(version.state), ...needs(allows("author"), "Registry.Author") },
    approve: {
      show: version.state === "VALIDATED",
      ...(!allows("approve") ? needs(false, "Registry.Approve") : own ? { blocked: "own", reason: "You authored or last edited this version. Someone else must approve it." } : {}),
    },
    publish: { show: version.state === "APPROVED", ...needs(allows("publish"), "Registry.Publish") },
    deprecate: { show: version.state === "PUBLISHED", ...needs(allows("publish"), "Registry.Publish") },
    retire: { show: version.state === "DEPRECATED", ...needs(allows("publish"), "Registry.Publish") },
    revoke: { show: ACTIONS.revoke.from.includes(version.state), ...needs(allows("revokeVersion"), "Registry.Admin") },
  };
}

/**
 * Confirms and runs one lifecycle action. Retire and revoke show the impact first: the versions built
 * on this one and, when given, the live aliases that serve it. On failure the dialog stays open with the error.
 */
export function VersionActionDialog({ version, action, liveIn, onClose, onDone }: {
  version: Version | VersionSummary; action: ActionId; liveIn?: string[]; onClose: () => void; onDone?: (version: Version) => void;
}) {
  const { busy, error, setError, run } = useAction();
  const [dependents, setDependents] = useState<VersionSummary[] | null>(null);
  const showImpact = action === "revoke" || action === "retire";
  const { entryId, version: v } = version;

  useEffect(() => {
    if (!showImpact) return;
    registry().listDependents(entryId, v).then((page) => setDependents(page.items)).catch(() => setDependents([]));
  }, [showImpact, entryId, v]);

  async function confirm(text: string) {
    const api = registry();
    const body = { expectedRevision: version.revision, ...(text ? { comment: text } : {}) };
    const call = {
      validate: () => api.validateVersion(entryId, v, body),
      approve: () => api.approveVersion(entryId, v, body),
      publish: () => api.publishVersion(entryId, v, body),
      deprecate: () => api.deprecateVersion(entryId, v, body),
      retire: () => api.retireVersion(entryId, v, body),
      revoke: () => api.revokeVersion(entryId, v, { reason: text, expectedRevision: version.revision }),
    }[action];
    const result = await run(action, call, (value) => `${refText(value)} is now ${value.state}`);
    if (result) { onDone?.(result); onClose(); }
  }

  return (
    <ActionDialog open title={ACTIONS[action].title} icon={ACTIONS[action].icon} tone={ACTIONS[action].tone}
      description={<><StateBadge state={version.state} size="sm" /> <strong className="font-mono text-[12px]">{refText(version)}</strong><br />{ACTIONS[action].description}</>}
      confirmLabel={ACTIONS[action].confirm} reasonLabel={action === "revoke" ? "Reason" : "Comment"} reasonRequired={action === "revoke"}
      busy={busy === action} onCancel={onClose} onConfirm={confirm}>
      {error && <RegistryErrorPanel error={error} onClose={() => setError(null)} />}
      {showImpact && (
        <div className="mb-3 rounded-xl border border-[#e8edf3] bg-[#f8fafc] p-3 text-[12px] dark:border-[#303b4c] dark:bg-white/5">
          {SHOW_DELIVERY && liveIn && (
            <p className="m-0 mb-2">
              <strong className="text-[#0f1e36] dark:text-[#e4eaf3]">Live in: </strong>
              {liveIn.length ? <span className="font-mono font-semibold text-[#c01048] dark:text-[#fda4af]">{liveIn.join(", ")}</span> : <span className="text-[#64748b]">not live anywhere</span>}
              {action === "revoke" && liveIn.length > 0 && <span className="text-[#64748b]"> (stops at the next resolve or tool call, until another release is live there)</span>}
            </p>
          )}
          <strong className="block text-[#0f1e36] dark:text-[#e4eaf3]">Impact: versions that depend on this one</strong>
          {dependents === null ? <span className="text-[#64748b]">Loading dependents…</span>
            : dependents.length === 0 ? <span className="text-[#64748b]">Nothing depends on this version.</span>
              : <ul className="m-0 mt-1 list-disc pl-5">{dependents.map((item) => <li key={item.versionId}><span className="font-mono">{refText(item)}</span> <StateBadge state={item.state} size="sm" /></li>)}</ul>}
          {action === "revoke" && SHOW_DELIVERY && SHOW_EMERGENCY_STOP && <Link href={`/registry/emergency?version=${version.versionId}`} className="mt-2 block font-semibold text-[#f4513b]">See where it is live and how to restore service</Link>}
        </div>
      )}
    </ActionDialog>
  );
}

/** The lifecycle buttons for one version, following the guide's "which button is enabled when" table. */
export function VersionActions({ version, editHref, onChanged, only, liveIn }: {
  version: Version | VersionSummary; editHref?: string; onChanged?: (version: Version) => void;
  /** Kept for callers; errors now show inside the dialog. */
  compact?: boolean;
  only?: ActionId[]; liveIn?: string[];
}) {
  const { user, allows } = useMockUser();
  const [open, setOpen] = useState<ActionId | null>(null);
  const can = actionRules(version, user.id, allows);
  const editable = ["DRAFT", "VALIDATED", "APPROVED"].includes(version.state);
  // The highlighted button is the next forward step for the current state.
  const primary = ({ DRAFT: "validate", VALIDATED: "approve", APPROVED: "publish" } as Partial<Record<VersionState, ActionId>>)[version.state];

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {editHref && editable && (
          allows("author")
            ? <Link href={editHref}><AppButton variant="secondary" icon={<Pencil size={14} aria-hidden="true" />}>Edit</AppButton></Link>
            : <AppButton variant="secondary" disabled tooltip="Needs Registry.Author" icon={<Pencil size={14} aria-hidden="true" />}>Edit</AppButton>
        )}
        {ACTION_ORDER.filter((action) => can[action].show && (!only || only.includes(action))).map((action) => (
          <AppButton key={action} variant={action === "revoke" ? "danger" : action === primary ? "primary" : "secondary"}
            icon={<span className="[&_svg]:h-3.5 [&_svg]:w-3.5">{ACTIONS[action].icon}</span>}
            disabled={Boolean(can[action].blocked)} tooltip={can[action].reason} onClick={() => setOpen(action)}>
            {ACTIONS[action].label}
          </AppButton>
        ))}
      </div>
      {open && <VersionActionDialog version={version} action={open} liveIn={liveIn} onClose={() => setOpen(null)} onDone={onChanged} />}
    </>
  );
}
