"use client";

import { useState } from "react";
import Link from "next/link";
import { History, Layers, Plus, ArrowRightLeft, Undo2 } from "lucide-react";
import PageHeader from "@/app/shared/common/PageHeader";
import { AppButton } from "@/app/shared/common/ActionButton";
import { SharedBadge } from "@/app/shared/common/UIComponents";
import { useMockUser } from "@/context/MockUserContext";
import { ENVIRONMENTS, MANAGED_ALIASES, registry } from "@/lib/registry/api";
import { useAction, useRegistryQuery } from "@/lib/registry/hooks";
import type { ChangeEvent, Environment, Release } from "@/lib/registry/types";
import { ActionDialog, EnvBadge, Notice, PageShell, RegistryErrorPanel, RevokedBadge, formatDate, person, shortId } from "@/components/registry/ui";
import { loadAliases } from "@/components/registry/data";
import { MoveAliasDialog } from "@/components/registry/MoveAliasDialog";

/** All change events, read through the cursor. Used for alias history (registry.alias.promoted.v1). */
async function loadAllChanges() {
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

export default function EnvironmentsPage() {
  const { allows } = useMockUser();
  const [move, setMove] = useState<{ environment: Environment; alias: string } | null>(null);
  const [rollback, setRollback] = useState<{ environment: Environment; alias: string; revision: number; to: Release } | null>(null);
  const { busy, error, setError, run } = useAction();

  const query = useRegistryQuery(async () => {
    const [aliases, releases, changes] = await Promise.all([loadAliases(), registry().listReleases({ limit: 100 }), loadAllChanges()]);
    return { aliases, releases: releases.items, changes };
  }, []);

  const data = query.data;
  const historyOf = (environment: Environment, alias: string) => (data?.changes ?? [])
    .filter((event) => event.type === "registry.alias.promoted.v1" && event.data.environment === environment && event.data.alias === alias)
    .reverse();

  return (
    <PageShell>
      <PageHeader title="Environments" subtitle="Each environment's alias points at one release. Moving it is how you promote or roll back." Icon={Layers} />
      <Notice tone="info">The Registry has no “list aliases” route. This page reads the alias the portal manages ({MANAGED_ALIASES.join(", ")}, as in the guide's prod/live) with <span className="font-mono">GET /environments/{"{env}"}/aliases/{"{alias}"}</span>, and builds history from the changes feed.</Notice>
      {(query.error || error) && <RegistryErrorPanel error={query.error ?? error} onClose={() => setError(null)} />}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-4">
        {ENVIRONMENTS.map((environment) => (
          <section key={environment} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#e8edf3] bg-[#f8fafc]/70 p-3 dark:border-[#303b4c] dark:bg-white/[0.02]">
            <div className="flex items-center justify-between px-1 pt-1">
              <EnvBadge env={environment} />
              <span className="text-[11px] text-[#64748b]">{data?.releases.filter((r) => r.environment === environment).length ?? "…"} releases</span>
            </div>
            {MANAGED_ALIASES.map((name) => {
              const found = data?.aliases.find((item) => item.alias.environment === environment && item.alias.alias === name);
              const history = historyOf(environment, name);
              const previous = history.find((event) => event.data.releaseId !== found?.alias.releaseId && data?.releases.some((r) => r.releaseId === event.data.releaseId && !r.revokedAt));
              const previousRelease = previous ? data?.releases.find((r) => r.releaseId === previous.data.releaseId) : undefined;
              if (!found) {
                return (
                  <div key={name} className="rounded-xl border border-dashed border-[#d5dde8] p-4 text-center dark:border-[#3a4658]">
                    <p className="m-0 font-mono text-[12.5px] font-semibold">{environment}/{name}</p>
                    <p className="m-0 mt-1 text-[11.5px] text-[#64748b]">{query.loading ? "Loading…" : "Not created"}</p>
                    {!query.loading && <AppButton size="sm" className="mt-2" icon={<Plus size={13} aria-hidden="true" />} disabled={!allows("publish")} tooltip={allows("publish") ? undefined : "Needs Registry.Publish"} onClick={() => setMove({ environment, alias: name })}>Create alias</AppButton>}
                  </div>
                );
              }
              const { alias, release } = found;
              return (
                <article key={name} className="mp-rise flex flex-1 flex-col rounded-xl border border-[#e8edf3] bg-white p-4 shadow-[0_1px_2px_rgba(15,30,54,0.04),0_14px_30px_-24px_rgba(15,30,54,0.3)] dark:border-[#303b4c] dark:bg-[#121517]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="m-0 font-mono text-[14px] font-bold text-[#0f1e36] dark:text-[#e4eaf3]">{environment}/{name}</p>
                      <p className="m-0 text-[11px] text-[#64748b]">revision {alias.revision} · {formatDate(alias.updatedAt)} · {person(alias.updatedBy)}</p>
                    </div>
                    {release?.revokedAt ? <RevokedBadge /> : <SharedBadge variant="success" size="sm">Serving</SharedBadge>}
                  </div>
                  <Link href={`/registry/releases/${alias.releaseId}`} className="mt-3 block flex-1 rounded-lg border border-[#f1f5f9] bg-[#fcfdfe] p-2.5 transition hover:border-[#f4b4aa] dark:border-[#263040] dark:bg-white/[0.02]">
                    <span className="block text-[11px] text-[#64748b]">Release <span className="font-mono">{shortId(alias.releaseId)}</span> · {release?.items.length ?? 0} items</span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {release?.items.filter((item) => item.kind === "Agent").map((item) => <SharedBadge key={item.versionId} variant="outline" size="sm">{item.name}@{item.version}</SharedBadge>)}
                    </span>
                  </Link>
                  {release?.revokedAt && <p className="m-0 mt-2 text-[11.5px] text-[#c01048]">Release revoked: resolve answers 409 RELEASE_REVOKED. Move the alias to a good release.</p>}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <AppButton size="sm" variant="primary" icon={<ArrowRightLeft size={13} aria-hidden="true" />} disabled={!allows("publish")} tooltip={allows("publish") ? undefined : "Needs Registry.Publish"} onClick={() => setMove({ environment, alias: name })}>Move</AppButton>
                    <AppButton size="sm" icon={<Undo2 size={13} aria-hidden="true" />} disabled={!previousRelease || !allows("publish")}
                      tooltip={!previousRelease ? "No earlier good release in this alias's history" : allows("publish") ? `Back to ${shortId(previousRelease.releaseId)}` : "Needs Registry.Publish"}
                      onClick={() => previousRelease && setRollback({ environment, alias: name, revision: alias.revision, to: previousRelease })}>Roll back</AppButton>
                  </div>
                  {history.length > 0 && (
                    <details className="mt-3 text-[11.5px]">
                      <summary className="inline-flex cursor-pointer items-center gap-1 text-[#556274] dark:text-[#a3b1c7]"><History size={12} aria-hidden="true" /> History ({history.length})</summary>
                      <ol className="m-0 mt-2 list-none space-y-1 p-0">
                        {history.map((event) => (
                          <li key={event.id} className="flex justify-between gap-2"><span>rev {String(event.data.revision)} → <span className="font-mono">{shortId(String(event.data.releaseId))}</span></span><span className="text-[#64748b]">{formatDate(event.time)}</span></li>
                        ))}
                      </ol>
                    </details>
                  )}
                </article>
              );
            })}
          </section>
        ))}
      </div>

      {move && data && <MoveAliasDialog open environment={move.environment} alias={move.alias} releases={data.releases} onClose={() => setMove(null)} />}
      <ActionDialog open={Boolean(rollback)} title={rollback ? `Roll back ${rollback.environment}/${rollback.alias}?` : ""} icon={<Undo2 />} busy={busy === "rollback"} confirmLabel="Roll back"
        description={rollback && <>Moves the alias back to release <span className="font-mono">{shortId(rollback.to.releaseId)}</span> ({rollback.to.items.filter((i) => i.kind === "Agent").map((i) => `${i.name}@${i.version}`).join(", ")}), with expectedRevision {rollback.revision}.</>}
        onCancel={() => setRollback(null)}
        onConfirm={async () => {
          if (!rollback) return;
          const result = await run("rollback", () => registry().moveAlias(rollback.environment, rollback.alias, { releaseId: rollback.to.releaseId, expectedRevision: rollback.revision }), (value) => `${value.environment}/${value.alias} rolled back (revision ${value.revision})`);
          if (result) setRollback(null);
        }} />
    </PageShell>
  );
}
