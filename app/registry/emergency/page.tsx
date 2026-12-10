"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Box, CircularProgress } from "@mui/material";
import { ArrowRightLeft, CheckCircle2, ShieldAlert } from "lucide-react";
import PageHeader from "@/app/shared/common/PageHeader";
import SearchInput from "@/app/shared/common/SearchInput";
import { AppButton } from "@/app/shared/common/ActionButton";
import { SharedBadge } from "@/app/shared/common/UIComponents";
import { useMockUser } from "@/context/MockUserContext";
import { registry } from "@/lib/registry/api";
import { useAction, useRegistryQuery } from "@/lib/registry/hooks";
import { SHOW_DELIVERY } from "@/lib/features";
import type { Environment, Kind, Release, VersionState, VersionSummary } from "@/lib/registry/types";
import { loadTaskData, versionHref } from "@/components/registry/tasks";
import type { AliasWithRelease } from "@/components/registry/data";
import { MoveAliasDialog } from "@/components/registry/MoveAliasDialog";
import { ActionDialog, EnvBadge, KIND_LABEL, KindBadge, Notice, PageShell, Panel, RegistryErrorPanel, RevokedBadge, SectionTitle, StateBadge, formatDate, refText, shortId } from "@/components/registry/ui";

/**
 * The guide's "emergency stop" screen in one place: pick the unsafe version or release,
 * see what it stops, revoke it, then move each affected alias to a good release.
 * Calls only documented routes: the list/GET routes, …/dependents, …/revocations and PUT …/aliases/{alias}.
 */

type Mode = "version" | "release";
const REVOCABLE: VersionState[] = ["PUBLISHED", "DEPRECATED"];
/** Kind filter order: the agent first, then what it is built from. */
const KIND_ORDER: Kind[] = ["Agent", "ModelProfile", "Tool", "Connector", "Policy", "PoolPolicy"];
/** An alias may only move to a release whose items are all still usable (RETIRED is refused, REVOKED is denied). */
const USABLE: VersionState[] = ["PUBLISHED", "DEPRECATED"];

/** Each environment has one managed alias (`live`), so users see the environment, not the alias. */
const aliasName = (item: AliasWithRelease) => item.alias.environment.toUpperCase();
const agentsOf = (release: Release) => release.items.filter((item) => item.kind === "Agent").map((item) => `${item.name}@${item.version}`).join(", ");

function EmergencyStop() {
  const params = useSearchParams();
  const router = useRouter();
  const { allows } = useMockUser();
  const [mode, setMode] = useState<Mode>(SHOW_DELIVERY && params.get("release") ? "release" : "version");
  const [versionId, setVersionId] = useState<string | null>(params.get("version"));
  const [releaseId, setReleaseId] = useState<string | null>(params.get("release"));
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<Kind | "all">("all");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [move, setMove] = useState<{ target: AliasWithRelease; suggested?: Release } | null>(null);
  const [dependents, setDependents] = useState<VersionSummary[] | null>(null);
  const { busy, error, setError, run } = useAction();

  const query = useRegistryQuery(loadTaskData, []);
  const data = query.data;
  const version = mode === "version" ? data?.versions.find((item) => item.versionId === versionId) : undefined;
  const release = mode === "release" ? data?.releases.find((item) => item.releaseId === releaseId) : undefined;

  // Impact: versions built on the selected one (GET …/dependents).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDependents(null);
    if (!version) return;
    registry().listDependents(version.entryId, version.version).then((page) => setDependents(page.items)).catch(() => setDependents([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version?.versionId, version?.state]);

  function select(next: Mode, id: string) {
    setError(null);
    if (next === "version") setVersionId(id); else setReleaseId(id);
    router.replace(`/registry/emergency?${next}=${id}`, { scroll: false });
  }

  if (!data) {
    return query.error ? <RegistryErrorPanel error={query.error} /> : <Box sx={{ display: "grid", placeItems: "center", py: 12 }}><CircularProgress size={28} /></Box>;
  }

  const stateOf = new Map(data.versions.map((item) => [item.versionId, item.state]));
  const contains = (id: string) => (item: Release) => item.items.some((entry) => entry.versionId === id);
  const liveWith = (match: (item: Release) => boolean) => data.aliases.filter((item) => item.release && match(item.release));

  const selected = version ?? release;
  const revoked = version ? version.state === "REVOKED" : Boolean(release?.revokedAt);
  const affected = version ? liveWith(contains(version.versionId)) : release ? data.aliases.filter((item) => item.alias.releaseId === release.releaseId) : [];
  const includedIn = version ? data.releases.filter(contains(version.versionId)) : [];
  const canRevoke = version ? allows("revokeVersion") : allows("revokeRelease");

  /** Releases an alias in this environment can safely move to: not revoked, without the bad item, every item still usable. Newest first. */
  const goodReleases = (environment: Environment) => data.releases
    .filter((item) => item.environment === environment && !item.revokedAt
      && (!version || !contains(version.versionId)(item))
      && (!release || item.releaseId !== release.releaseId)
      && item.items.every((entry) => USABLE.includes(stateOf.get(entry.versionId) as VersionState)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const term = search.trim().toLowerCase();
  const revocable = data.versions.filter((item) => REVOCABLE.includes(item.state) || item.versionId === versionId);
  const kindCounts = new Map<Kind, number>();
  revocable.forEach((item) => kindCounts.set(item.kind, (kindCounts.get(item.kind) ?? 0) + 1));
  const kinds = KIND_ORDER.filter((item) => kindCounts.has(item));
  const versionRows = revocable
    .filter((item) => kind === "all" || item.kind === kind)
    .filter((item) => !term || `${item.kind} ${item.name} ${item.version}`.toLowerCase().includes(term))
    .map((item) => ({ item, live: liveWith(contains(item.versionId)) }))
    .sort((a, b) => b.live.length - a.live.length || a.item.kind.localeCompare(b.item.kind) || a.item.name.localeCompare(b.item.name));
  const releaseRows = data.releases
    .filter((item) => !item.revokedAt || item.releaseId === releaseId)
    .filter((item) => !term || `${item.releaseId} ${item.environment} ${item.notes ?? ""} ${item.items.map((entry) => entry.name).join(" ")}`.toLowerCase().includes(term))
    .map((item) => ({ item, live: data.aliases.filter((entry) => entry.alias.releaseId === item.releaseId) }))
    .sort((a, b) => b.live.length - a.live.length || b.item.createdAt.localeCompare(a.item.createdAt));

  async function revoke(reason: string) {
    const result = version
      ? await run("revoke", () => registry().revokeVersion(version.entryId, version.version, { reason, expectedRevision: version.revision }), (value) => `${refText(value)} revoked`)
      : release ? await run("revoke", () => registry().revokeRelease(release.releaseId, { reason }), `Release ${shortId(release.releaseId)} revoked`) : undefined;
    if (result) setConfirmOpen(false);
  }

  const rowClass = (active: boolean) => `w-full cursor-pointer rounded-xl border px-3 py-2.5 text-left transition ${active
    ? "border-[#f4513b] bg-[#fff6f4] shadow-[0_0_0_3px_rgba(244,81,59,0.12)] dark:bg-[#2e1a16]"
    : "border-[#e8edf3] bg-white hover:border-[#f4b4aa] dark:border-[#303b4c] dark:bg-[#121517]"}`;
  const liveChips = (live: AliasWithRelease[]) => live.length
    ? <span className="flex flex-wrap gap-1">{live.map((item) => <SharedBadge key={aliasName(item)} variant="destructive" size="sm">live in {aliasName(item)}</SharedBadge>)}</span>
    : <span className="text-[11px] text-[#64748b]">Not live</span>;

  return (
    <>
      {!allows("revokeVersion") && !allows("revokeRelease") && (
        <Notice tone="warning" icon={<ShieldAlert />}>You can see the impact, but revoking needs <strong>Registry.Admin</strong> (versions and releases) or <strong>Registry.SecurityOfficer</strong> (releases only).</Notice>
      )}
      {(query.error || error) && <RegistryErrorPanel error={query.error ?? error} onClose={() => setError(null)} />}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* 1. Pick */}
        <Panel>
          <SectionTitle title="1. What is unsafe?" description={SHOW_DELIVERY ? "Pick the bad version. Pick a release only when that one bundle is wrong." : "Pick the bad version."} />
          {SHOW_DELIVERY && (
            <div role="tablist" aria-label="What to revoke" className="mb-3 inline-flex rounded-xl border border-[#e8edf3] bg-[#f8fafc] p-1 dark:border-[#303b4c] dark:bg-white/5">
              {(["version", "release"] as Mode[]).map((item) => (
                <button key={item} type="button" role="tab" aria-selected={mode === item} onClick={() => { setMode(item); setSearch(""); setKind("all"); setError(null); }}
                  className={`cursor-pointer rounded-lg border-0 px-3.5 py-1.5 text-[12.5px] font-semibold ${mode === item ? "bg-white text-[#d63d28] shadow-sm dark:bg-[#f4513b]/15 dark:text-[#ff9c8f]" : "bg-transparent text-[#556274] dark:text-[#a3b1c7]"}`}>
                  {item === "version" ? "A version" : "A release"}
                </button>
              ))}
            </div>
          )}
          <SearchInput value={search} onChange={setSearch} placeholder={mode === "version" ? "Search by name, kind or version" : "Search by agent, environment or release id"} />
          {mode === "version" && (
            <div role="group" aria-label="Filter by kind" className="mt-2 flex flex-wrap gap-1.5">
              {(["all", ...kinds] as (Kind | "all")[]).map((item) => {
                const active = kind === item;
                return (
                  <button key={item} type="button" aria-pressed={active} onClick={() => setKind(item)}
                    className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition ${active
                      ? "border-[#f4513b] bg-[#fff6f4] text-[#d63d28] dark:bg-[#f4513b]/15 dark:text-[#ff9c8f]"
                      : "border-[#e8edf3] bg-white text-[#556274] hover:border-[#f4b4aa] dark:border-[#303b4c] dark:bg-[#121517] dark:text-[#a3b1c7]"}`}>
                    {item === "all" ? "All" : KIND_LABEL[item]} <span className="font-normal opacity-70">{item === "all" ? revocable.length : kindCounts.get(item)}</span>
                  </button>
                );
              })}
            </div>
          )}
          <p className="m-0 mt-2 text-[11px] text-[#64748b]">{mode === "version" ? "Published and deprecated versions of every kind. Live ones first." : "Releases not yet revoked. Live ones first."}</p>
          <ul className="m-0 mt-2 max-h-[560px] list-none space-y-1.5 overflow-y-auto p-0 pr-1">
            {mode === "version" && versionRows.map(({ item, live }) => (
              <li key={item.versionId}>
                <button type="button" aria-pressed={item.versionId === versionId} className={rowClass(item.versionId === versionId)} onClick={() => select("version", item.versionId)}>
                  <span className="flex flex-wrap items-center gap-2"><KindBadge kind={item.kind} /><span className="font-mono text-[12.5px] font-semibold">{item.name}@{item.version}</span><StateBadge state={item.state} size="sm" /></span>
                  <span className="mt-1.5 block">{liveChips(live)}</span>
                </button>
              </li>
            ))}
            {mode === "release" && releaseRows.map(({ item, live }) => (
              <li key={item.releaseId}>
                <button type="button" aria-pressed={item.releaseId === releaseId} className={rowClass(item.releaseId === releaseId)} onClick={() => select("release", item.releaseId)}>
                  <span className="flex flex-wrap items-center gap-2"><EnvBadge env={item.environment} size="sm" /><span className="font-mono text-[12.5px] font-semibold">{shortId(item.releaseId)}</span>{item.revokedAt && <RevokedBadge />}<span className="text-[11px] text-[#64748b]">{formatDate(item.createdAt)}</span></span>
                  <span className="mt-1 block font-mono text-[11.5px] text-[#556274] dark:text-[#a3b1c7]">{agentsOf(item) || "No agents"}</span>
                  <span className="mt-1.5 block">{liveChips(live)}</span>
                </button>
              </li>
            ))}
            {(mode === "version" ? versionRows : releaseRows).length === 0 && <li className="py-6 text-center text-[12px] text-[#64748b]">Nothing matches.</li>}
          </ul>
        </Panel>

        <div className="flex min-w-0 flex-col gap-4">
          {/* 2. Impact and revoke */}
          <Panel>
            <SectionTitle title="2. See the impact, then revoke" />
            {!selected && <p className="m-0 py-8 text-center text-[12.5px] text-[#64748b]">Pick something on the left to see what revoking it would stop.</p>}

            {version && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-2"><KindBadge kind={version.kind} /><span className="font-mono text-[14px] font-bold">{version.name}@{version.version}</span><StateBadge state={version.state} size="sm" /></span>
                  <Link href={versionHref(version)} className="text-[12px] font-semibold text-[#f4513b]">Open version</Link>
                </div>
                {revoked && <div className="mt-3"><Notice tone="error" icon={<ShieldAlert />}><strong>Revoked {formatDate(version.revokedAt)}.</strong>{version.revokedReason && <> “{version.revokedReason}”.</>} Resolve and admission now refuse it and everything built on it.</Notice></div>}
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  <ImpactTile label="Environments that stop" value={affected.length} tone={affected.length ? "error" : "neutral"} hidden={!SHOW_DELIVERY} />
                  <ImpactTile label="Releases that include it" value={includedIn.length} hidden={!SHOW_DELIVERY} />
                  <ImpactTile label="Versions built on it" value={dependents === null ? "…" : dependents.length} tone={dependents?.length ? "warning" : "neutral"} />
                </div>
                {SHOW_DELIVERY && affected.length > 0 && (
                  <p className="m-0 mt-3 text-[12.5px]">{revoked ? "Down until another release is live: " : "These stop at their next resolve or tool call: "}{affected.map((item) => <strong key={aliasName(item)} className="font-mono">{aliasName(item)} </strong>)}</p>
                )}
                <div className="mt-3 text-[12px]">
                  <strong className="text-[#0f1e36] dark:text-[#e4eaf3]">Built on it</strong>
                  <span className="text-[#64748b]"> (their state does not change; admission refuses them with DEPENDENCY_REVOKED)</span>
                  {dependents === null ? <p className="m-0 mt-1 text-[#64748b]">Loading…</p>
                    : dependents.length === 0 ? <p className="m-0 mt-1 text-[#64748b]">Nothing depends on this version.</p>
                      : <ul className="m-0 mt-1 list-disc pl-5">{dependents.map((item) => <li key={item.versionId}><Link href={versionHref(item)} className="font-mono">{refText(item)}</Link> <StateBadge state={item.state} size="sm" /></li>)}</ul>}
                </div>
              </>
            )}

            {release && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-2"><EnvBadge env={release.environment} size="sm" /><span className="font-mono text-[14px] font-bold">Release {shortId(release.releaseId)}</span>{revoked && <RevokedBadge />}</span>
                  <Link href={`/registry/releases/${release.releaseId}`} className="text-[12px] font-semibold text-[#f4513b]">Open release</Link>
                </div>
                <p className="m-0 mt-1 font-mono text-[12px] text-[#556274] dark:text-[#a3b1c7]">{agentsOf(release)} · {release.items.length} items</p>
                {revoked && <div className="mt-3"><Notice tone="error" icon={<ShieldAlert />}><strong>Revoked {formatDate(release.revokedAt)}.</strong> “{release.revokedReason}”. Environments running it stay down (409 RELEASE_REVOKED) until another release is made live.</Notice></div>}
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <ImpactTile label="Environments that stop" value={affected.length} tone={affected.length ? "error" : "neutral"} />
                  <ImpactTile label="Items in the bundle" value={release.items.length} />
                </div>
                <p className="m-0 mt-3 text-[12px] text-[#556274] dark:text-[#a3b1c7]">Only this bundle is blocked. Its versions stay usable in other releases. If one component is the problem, revoke that version instead.</p>
              </>
            )}

            {selected && !revoked && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#fecdd6] bg-[#fff1f3] px-4 py-3 dark:border-[#5f2430] dark:bg-[#2f1419]">
                <span className="text-[12px] text-[#9f1239] dark:text-[#fda4af]">Irreversible. A reason is required and kept in the audit trail.</span>
                <AppButton variant="danger" icon={<ShieldAlert size={14} aria-hidden="true" />} disabled={!canRevoke || Boolean(busy)}
                  tooltip={canRevoke ? undefined : version ? "Needs Registry.Admin" : "Needs Registry.Admin or Registry.SecurityOfficer"}
                  onClick={() => { setError(null); setConfirmOpen(true); }}>
                  {version ? "Revoke version" : "Revoke release"}
                </AppButton>
              </div>
            )}
          </Panel>

          {/* 3. Restore */}
          {SHOW_DELIVERY && selected && (
            <Panel>
              <SectionTitle title="3. Restore service" description="Make a release without the bad item live in each affected environment. Runtimes pick it up on their next resolve." />
              {affected.length === 0 ? (
                <Notice tone="success" icon={<CheckCircle2 />}>{version ? "No release with this version is live anywhere." : "This release is not live anywhere."} Nothing to restore.</Notice>
              ) : (
                <ul className="m-0 list-none space-y-2 p-0">
                  {affected.map((item) => {
                    const suggested = goodReleases(item.alias.environment)[0];
                    return (
                      <li key={aliasName(item)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e8edf3] px-4 py-3 dark:border-[#303b4c]">
                        <div className="min-w-0">
                          <span className="flex items-center gap-2"><span className="font-mono text-[13px] font-bold">{aliasName(item)}</span>
                            {revoked ? <SharedBadge variant="destructive" size="sm">Down</SharedBadge> : <SharedBadge variant="warning" size="sm">Stops on revoke</SharedBadge>}</span>
                          <span className="mt-0.5 block text-[11.5px] text-[#64748b]">
                            {suggested
                              ? <>Suggested: release <span className="font-mono">{shortId(suggested.releaseId)}</span> ({agentsOf(suggested)}), {formatDate(suggested.createdAt)}</>
                              : <>No good release in {item.alias.environment.toUpperCase()}. <Link href="/registry/releases/new" className="font-semibold text-[#f4513b]">Create one</Link> with a fixed version.</>}
                          </span>
                        </div>
                        <AppButton size="sm" variant={revoked ? "primary" : "secondary"} icon={<ArrowRightLeft size={13} aria-hidden="true" />}
                          disabled={!suggested || !allows("publish")} tooltip={!suggested ? "No good release to move to" : allows("publish") ? undefined : "Needs Registry.Publish"}
                          onClick={() => setMove({ target: item, suggested })}>Make live</AppButton>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          )}
        </div>
      </div>

      {selected && (
        <ActionDialog open={confirmOpen} title={version ? `Revoke ${version.name}@${version.version}?` : `Revoke release ${release ? shortId(release.releaseId) : ""}?`}
          icon={<ShieldAlert />} tone="danger" reasonLabel="Reason" reasonRequired busy={busy === "revoke"} confirmLabel={version ? "Revoke version" : "Revoke release"}
          description={version
            ? <>The digest is banned from the next resolve or admission. Everything built on it is blocked too, though its state does not change.{SHOW_DELIVERY && <> {affected.length} environment{affected.length === 1 ? "" : "s"} running it will stop.</>} This cannot be undone.</>
            : <>This bundle can no longer be resolved or made live. {affected.length} environment{affected.length === 1 ? "" : "s"} running it will stop until another release is live. This cannot be undone.</>}
          onCancel={() => setConfirmOpen(false)} onConfirm={revoke} />
      )}
      {move && (
        <MoveAliasDialog open environment={move.target.alias.environment} alias={move.target.alias.alias}
          releases={goodReleases(move.target.alias.environment)} defaultReleaseId={move.suggested?.releaseId} onClose={() => setMove(null)} />
      )}
    </>
  );
}

function ImpactTile({ label, value, tone = "neutral", hidden = false }: { label: string; value: React.ReactNode; tone?: "neutral" | "warning" | "error"; hidden?: boolean }) {
  if (hidden) return null;
  const tones = {
    neutral: "border-[#e8edf3] bg-[#f8fafc] text-[#0f1e36] dark:border-[#303b4c] dark:bg-white/5 dark:text-[#e4eaf3]",
    warning: "border-[#fedf89] bg-[#fffaeb] text-[#b54708] dark:border-[#5c4416] dark:bg-[#2d2210] dark:text-[#fcd34d]",
    error: "border-[#fecdd6] bg-[#fff1f3] text-[#c01048] dark:border-[#5f2430] dark:bg-[#2f1419] dark:text-[#fda4af]",
  };
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${tones[tone]}`}>
      <span className="block text-[11px] font-medium opacity-80">{label}</span>
      <span className="mp-display block text-[22px] font-bold leading-tight">{value}</span>
    </div>
  );
}

export default function EmergencyStopPage() {
  return (
    <PageShell>
      <PageHeader title="Revoke" subtitle="Stop an unsafe version or release everywhere it runs, then put a good release back live. Revoking cannot be undone." Icon={ShieldAlert} />
      <Suspense fallback={null}><EmergencyStop /></Suspense>
    </PageShell>
  );
}
