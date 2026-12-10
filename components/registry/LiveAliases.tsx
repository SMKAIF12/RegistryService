"use client";

import { useState } from "react";
import Link from "next/link";
import { Dialog, Menu, MenuItem } from "@mui/material";
import { ArrowRightLeft, History, MoreHorizontal, Plus, Undo2 } from "lucide-react";
import { AppButton, IconAction } from "@/app/shared/common/ActionButton";
import { SharedBadge } from "@/app/shared/common/UIComponents";
import { useMockUser } from "@/context/MockUserContext";
import { ENVIRONMENTS, MANAGED_ALIASES, registry } from "@/lib/registry/api";
import { useAction, useRegistryQuery } from "@/lib/registry/hooks";
import type { ChangeEvent, Environment, Release } from "@/lib/registry/types";
import { ActionDialog, EnvBadge, RegistryErrorPanel, RevokedBadge, formatDate, person, shortId } from "./ui";
import { loadAliases } from "./data";
import { MoveAliasDialog } from "./MoveAliasDialog";

/** All change events, read through the cursor. Used for alias history (registry.alias.promoted.v1). */
export async function loadAllChanges() {
  const items: ChangeEvent[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 20; i++) {
    const page = await registry().listChanges({ cursor, limit: 200 });
    items.push(...page.items);
    if (!page.items.length) break;
    cursor = page.nextCursor;
  }
  return items;
}

type Target = { environment: Environment; alias: string };

/**
 * "What is live where": one card per environment for the managed alias (`live`, as in the guide's prod/live),
 * with Move (promote), Roll back (move to the previous good release) and History.
 * Reads GET …/aliases/{alias}, GET /releases and GET /changes; writes PUT …/aliases/{alias}.
 */
export function LiveAliases({ selected, onSelect }: { selected?: Environment[]; onSelect?: (environment: Environment) => void }) {
  const { allows } = useMockUser();
  const [move, setMove] = useState<Target | null>(null);
  const [rollback, setRollback] = useState<Target & { revision: number; to: Release } | null>(null);
  const [historyFor, setHistoryFor] = useState<Target | null>(null);
  const [menu, setMenu] = useState<{ key: string; anchor: HTMLElement; target: Target; revision: number; previous?: Release; hasHistory: boolean } | null>(null);
  const { busy, error, setError, run } = useAction();

  const query = useRegistryQuery(async () => {
    const [aliases, releases, changes] = await Promise.all([loadAliases(), registry().listReleases({ limit: 100 }), loadAllChanges()]);
    return { aliases, releases: releases.items, changes };
  }, []);
  const data = query.data;

  const historyOf = (environment: Environment, alias: string) => (data?.changes ?? [])
    .filter((event) => event.type === "registry.alias.promoted.v1" && event.data.environment === environment && event.data.alias === alias)
    .reverse();
  const releaseById = (id: unknown) => data?.releases.find((item) => item.releaseId === id);
  const agentsOf = (release?: Release) => release?.items.filter((item) => item.kind === "Agent") ?? [];
  const canPublish = allows("publish");
  const publishTip = canPublish ? undefined : "Needs Registry.Publish";
  const historyItems = historyFor ? historyOf(historyFor.environment, historyFor.alias) : [];

  return (
    <section aria-label="Live in each environment">
      {(query.error || error) && <RegistryErrorPanel error={query.error ?? error} onClose={() => setError(null)} />}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ENVIRONMENTS.flatMap((environment) => MANAGED_ALIASES.map((name) => {
          const found = data?.aliases.find((item) => item.alias.environment === environment && item.alias.alias === name);
          const history = historyOf(environment, name);
          const previous = history.find((event) => event.data.releaseId !== found?.alias.releaseId && data?.releases.some((r) => r.releaseId === event.data.releaseId && !r.revokedAt));
          const previousRelease = previous ? releaseById(previous.data.releaseId) : undefined;
          const release = found?.release;
          const active = selected?.includes(environment);
          const agents = agentsOf(release);

          const agentText = agents.map((item) => `${item.name} ${item.version}`).join(" · ");
          const menuOpen = menu?.key === `${environment}/${name}`;

          return (
            <article key={`${environment}/${name}`} title={`${environment.toUpperCase()} live release`}
              className={`flex min-w-0 flex-col gap-3 rounded-2xl border bg-white p-4 shadow-[0_1px_2px_rgba(15,30,54,0.04)] transition hover:shadow-[0_8px_24px_-16px_rgba(15,30,54,0.35)] dark:bg-[#121517] ${active
                ? "border-[#f4513b] shadow-[0_0_0_3px_rgba(244,81,59,0.12)]"
                : release?.revokedAt ? "border-[#fecdd6] dark:border-[#5b2330]" : "border-[#e8edf3] dark:border-[#303b4c]"}`}>
              <div className="flex items-center justify-between gap-2">
                <EnvBadge env={environment} size="sm" />
                <div className="flex items-center gap-1">
                  {(!found && query.loading) ? null : (
                    <AppButton size="sm" variant="secondary" icon={found ? <ArrowRightLeft size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
                      disabled={!canPublish} tooltip={canPublish ? (found ? "Run another release here" : undefined) : publishTip} onClick={() => setMove({ environment, alias: name })}>{found ? "Move" : "Set live"}</AppButton>
                  )}
                  {found && (
                    <IconAction label={`More for ${environment.toUpperCase()}`} tooltip="More" icon={<MoreHorizontal aria-hidden="true" />} aria-haspopup="menu" aria-expanded={menuOpen}
                      onClick={(event) => setMenu({ key: `${environment}/${name}`, anchor: event.currentTarget, target: { environment, alias: name }, revision: found.alias.revision, previous: previousRelease, hasHistory: history.length > 0 })} />
                  )}
                </div>
              </div>
              <button type="button" disabled={!onSelect} onClick={() => onSelect?.(environment)} aria-pressed={onSelect ? Boolean(active) : undefined}
                title={onSelect ? (active ? "Show all environments" : `Show only ${environment} releases`) : undefined}
                className="flex min-w-0 cursor-pointer flex-col gap-1 border-0 bg-transparent p-0 text-left text-inherit disabled:cursor-default">
                {!found ? (
                  <span className="text-[12.5px] text-[#64748b]">{query.loading ? "Loading…" : "Nothing live yet"}</span>
                ) : (
                  <>
                    <span className="flex items-center gap-2">
                      <Link href={`/registry/releases/${found.alias.releaseId}`} onClick={(event) => event.stopPropagation()} className="font-mono text-[14px] font-bold text-[#0f1e36] hover:text-[#d63d28] dark:text-[#e4eaf3]">{shortId(found.alias.releaseId)}</Link>
                      {release?.revokedAt && <RevokedBadge />}
                    </span>
                    <span className="truncate text-[12.5px] text-[#475569] dark:text-[#cbd5e1]" title={agentText}>{agentText || "No agents"}</span>
                    <span className={`mt-1 text-[11px] ${release?.revokedAt ? "font-medium text-[#c01048] dark:text-[#fda4af]" : "text-[#94a3b8] dark:text-[#7c8aa0]"}`}>{release?.revokedAt ? "Revoked. Move it to a good release." : `${formatDate(found.alias.updatedAt)} · ${person(found.alias.updatedBy)}`}</span>
                  </>
                )}
              </button>
            </article>
          );
        }))}
      </div>

      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={() => setMenu(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}>
        <MenuItem disabled={!menu?.previous || !canPublish} sx={{ fontSize: 13, gap: 1.25 }}
          onClick={() => { if (menu?.previous) setRollback({ ...menu.target, revision: menu.revision, to: menu.previous }); setMenu(null); }}>
          <Undo2 size={14} aria-hidden="true" />
          <span className="flex flex-col"><span>Roll back</span><span className="text-[11px] text-[#64748b]">{!canPublish ? "Needs Registry.Publish" : menu?.previous ? `Back to ${shortId(menu.previous.releaseId)}` : "No earlier good release"}</span></span>
        </MenuItem>
        <MenuItem disabled={!menu?.hasHistory} sx={{ fontSize: 13, gap: 1.25 }} onClick={() => { if (menu) setHistoryFor(menu.target); setMenu(null); }}>
          <History size={14} aria-hidden="true" /> History
        </MenuItem>
      </Menu>

      {move && data && <MoveAliasDialog open environment={move.environment} alias={move.alias} releases={data.releases} onClose={() => setMove(null)} />}

      <ActionDialog open={Boolean(rollback)} title={rollback ? `Roll back ${rollback.environment.toUpperCase()}?` : ""} icon={<Undo2 />} busy={busy === "rollback"} confirmLabel="Roll back"
        description={rollback && <>Makes release <span className="font-mono">{shortId(rollback.to.releaseId)}</span> ({agentsOf(rollback.to).map((i) => `${i.name}@${i.version}`).join(", ") || "no agents"}) live again: the last good release that ran here. New runs use it right away; nothing is deleted.</>}
        onCancel={() => setRollback(null)}
        onConfirm={async () => {
          if (!rollback) return;
          const result = await run("rollback", () => registry().moveAlias(rollback.environment, rollback.alias, { releaseId: rollback.to.releaseId, expectedRevision: rollback.revision }), (value) => `${value.environment.toUpperCase()} rolled back to ${shortId(value.releaseId)}`);
          if (result) setRollback(null);
        }} />

      <Dialog open={Boolean(historyFor)} onClose={() => setHistoryFor(null)} aria-labelledby="alias-history-title"
        slotProps={{ paper: { sx: { width: 480, maxWidth: "calc(100vw - 32px)", borderRadius: "20px", backgroundImage: "none" } } }}>
        <div className="px-6 pb-5 pt-6">
          <h2 id="alias-history-title" className="mp-display m-0 flex items-center gap-2 text-[18px] font-bold text-[#0f1e36] dark:text-[#e4eaf3]"><History size={18} aria-hidden="true" /> {historyFor ? historyFor.environment.toUpperCase() : ""} live history</h2>
          <p className="m-0 mt-1 text-[12px] text-[#64748b]">Every release that went live here, newest first.</p>
          <ol className="m-0 mt-4 max-h-[420px] list-none space-y-2 overflow-y-auto p-0">
            {historyItems.map((event, index) => {
              const release = releaseById(event.data.releaseId);
              return (
                <li key={event.id} className="rounded-xl border border-[#e8edf3] px-3 py-2 dark:border-[#303b4c]">
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/registry/releases/${String(event.data.releaseId)}`} className="font-mono text-[12.5px] font-semibold text-[#d63d28]" onClick={() => setHistoryFor(null)}>{shortId(String(event.data.releaseId))}</Link>
                    <span className="flex items-center gap-1.5">
                      {index === 0 && <SharedBadge variant="success" size="sm">Current</SharedBadge>}
                      {release?.revokedAt && <RevokedBadge />}
                      
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#64748b]">{agentsOf(release).map((i) => `${i.name}@${i.version}`).join(", ") || "-"} · {formatDate(event.time)}{event.data.updatedBy ? ` · ${person(String(event.data.updatedBy))}` : ""}</div>
                </li>
              );
            })}
          </ol>
          <div className="mt-4 flex justify-end"><AppButton size="sm" onClick={() => setHistoryFor(null)}>Close</AppButton></div>
        </div>
      </Dialog>
    </section>
  );
}
