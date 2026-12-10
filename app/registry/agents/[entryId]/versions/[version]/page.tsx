"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Box, CircularProgress } from "@mui/material";
import { CopyPlus, Package } from "lucide-react";
import { DetailCard, DetailGrid, DetailList, DetailPageLayout, FieldRow, CodeValue } from "@/app/shared/detail/DetailLayout";
import { AppButton } from "@/app/shared/common/ActionButton";
import { useMockUser } from "@/context/MockUserContext";
import { registry } from "@/lib/registry/api";
import { useRegistryQuery } from "@/lib/registry/hooks";
import type { AgentSpec, Version } from "@/lib/registry/types";
import { LifecycleStepper, NextStepNotice, VersionActions } from "@/components/registry/lifecycle";
import { Digest, IssueList, JsonBlock, KindBadge, Notice, PageShell, RegistryErrorPanel, StateBadge, formatDate, person, refText, Panel, EnvBadge } from "@/components/registry/ui";
import { deploymentsByEntry, loadAliases } from "@/components/registry/data";
import { AuditList } from "@/components/registry/AuditList";
import { SHOW_DELIVERY } from "@/lib/features";
import { useBack } from "@/components/registry/backLink";

type Tab = "spec" | "dependencies" | "dependents" | "json" | "history";

export default function VersionDetailPage() {
  const params = useParams<{ entryId: string; version: string }>();
  const entryId = params.entryId;
  const versionId = decodeURIComponent(params.version);
  const router = useRouter();
  const { allows } = useMockUser();
  const [tab, setTab] = useState<Tab>("spec");
  const back = useBack(`/registry/agents/${entryId}`, "");

  const query = useRegistryQuery(async () => {
    const api = registry();
    const [entry, version, dependents, aliases] = await Promise.all([api.getEntry(entryId), api.getVersion(entryId, versionId), api.listDependents(entryId, versionId), loadAliases()]);
    // Each dependency with its current state, so a revoked or unpublished one stands out.
    const deps = await Promise.all(version.dependencies.map(async (dep) => {
      const depEntry = (await api.listEntries({ kind: dep.kind, limit: 100 })).items.find((item) => item.name === dep.name);
      const current = depEntry ? await api.getVersion(depEntry.entryId, dep.version).catch(() => undefined) : undefined;
      return { dep, current };
    }));
    const audit = allows("audit") ? (await api.listAuditEvents({ resource: `Agent/${entry.name}@${versionId}`, limit: 50 })).items : null;
    return { entry, version, dependents: dependents.items, deps, aliases, audit };
  }, [entryId, versionId]);

  if (query.error) return <PageShell breadcrumbs={false}><RegistryErrorPanel error={query.error} /><Link href={`/registry/agents/${entryId}`}><AppButton>Back to agent</AppButton></Link></PageShell>;
  if (!query.data) return <PageShell breadcrumbs={false}><Box sx={{ display: "grid", placeItems: "center", py: 12 }}><CircularProgress size={28} /></Box></PageShell>;
  const { entry, version, dependents, deps, aliases, audit } = query.data;
  const spec = version.spec as unknown as AgentSpec;
  const live = (deploymentsByEntry(aliases).get(entryId) ?? []).filter((item) => item.version === version.version);
  const frozen = !["DRAFT", "VALIDATED", "APPROVED"].includes(version.state);
  const onChanged = (next: Version) => query.setData((current) => (current ? { ...current, version: next } : current));

  return (
    <PageShell breadcrumbs={false}>
      <DetailPageLayout
        backLabel={back.label || entry.displayName || entry.name} onBack={() => router.push(back.href)} breadcrumbDetail={`v${version.version}`} idPrefix="version"
        title={`${entry.name}@${version.version}`} subtitle={version.changeNote || spec.description} avatar={entry.displayName || entry.name}
        status={<StateBadge state={version.state} />}
        badges={<>{live.map((item) => <EnvBadge key={item.environment + item.alias} env={item.environment} />)}<span className="font-mono text-[11px] text-[#64748b]">rev {version.revision}</span></>}
        actions={
          <>
            <AppButton variant="secondary" icon={<CopyPlus size={14} aria-hidden="true" />} disabled={!allows("author")} tooltip={allows("author") ? undefined : "Needs Registry.Author"}
              onClick={() => router.push(`/registry/agents/${entryId}/versions/new?from=${version.version}`)}>New version from this</AppButton>
            {SHOW_DELIVERY && version.state === "PUBLISHED" && (
              <AppButton variant="secondary" icon={<Package size={14} aria-hidden="true" />} disabled={!allows("publish")} tooltip={allows("publish") ? undefined : "Needs Registry.Publish"}
                onClick={() => router.push(`/registry/releases/new?agent=${entry.name}&version=${version.version}`)}>Add to release</AppButton>
            )}
          </>
        }
        tabs={[
          { id: "spec", label: "Definition" },
          { id: "dependencies", label: `Dependencies (${version.dependencies.length})` },
          { id: "dependents", label: `Dependents (${dependents.length})` },
          { id: "json", label: "Raw JSON" },
          { id: "history", label: "History" },
        ]}
        activeTab={tab} onTabChange={(id) => setTab(id as Tab)}
        notice={
          <>
            <NextStepNotice version={version} releaseHref={`/registry/releases/new?agent=${entry.name}&version=${version.version}`} />
            <Panel className="mb-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="m-0 text-[16px] font-semibold text-[#0f1e36] dark:text-[#e4eaf3]">Lifecycle</h2>
                  <p className="m-0 mt-0.5 text-xs text-[#556274] dark:text-[#a3b1c7]">One step at a time. The approver must be someone other than the author or last editor; publishing freezes the body.</p>
                </div>
              </div>
              <LifecycleStepper version={version} />
              <div className="mt-4 border-t border-[#f1f5f9] pt-4 dark:border-[#263040]">
                <VersionActions version={version} editHref={back.keep(`/registry/agents/${entryId}/versions/${version.version}/edit`)} onChanged={onChanged} liveIn={live.map((item) => item.environment.toUpperCase())} />
              </div>
            </Panel>
            {version.validation && !version.validation.ok && (
              <Notice tone="error">
                <strong>Last validation failed</strong> ({formatDate(version.validation.at)}). Fix these and validate again:
                <div className="mt-2"><IssueList issues={version.validation.issues} /></div>
              </Notice>
            )}
            {SHOW_DELIVERY && version.state === "PUBLISHED" && !live.length &&<Notice tone="info">Published but not live anywhere. Add it to a release and make that release live to run it.</Notice>}
          </>
        }
      >
        {tab === "spec" && (
          <DetailGrid>
            <DetailCard title="Version" description={frozen ? "Frozen: the body can never change." : "Editable until published. Any edit returns it to DRAFT."}>
              <FieldRow label="Version"><CodeValue>{version.version}</CodeValue></FieldRow>
              <FieldRow label="Digest"><Digest value={version.digest} /></FieldRow>
              <FieldRow label="Change note">{version.changeNote}</FieldRow>
              <FieldRow label="Author">{person(version.authoredBy)}</FieldRow>
              <FieldRow label="Last edited by">{person(version.lastEditedBy)}</FieldRow>
              <FieldRow label="Approved by">{version.approvedBy && `${person(version.approvedBy)} · ${formatDate(version.approvedAt)}`}</FieldRow>
              <FieldRow label="Published by">{version.publishedBy && `${person(version.publishedBy)} · ${formatDate(version.publishedAt)}`}</FieldRow>
              <FieldRow label="Max turns">{spec.maxTurns ?? 10}</FieldRow>
            </DetailCard>
            <DetailCard title="Model, tools and policies" description="Pinned to exact versions. A release freezes this whole tree.">
              <FieldRow label="Model profile"><span className="font-mono text-[12.5px]">{spec.modelProfile ? `${spec.modelProfile.name}@${spec.modelProfile.version}` : ""}</span></FieldRow>
              <FieldRow label="Tools">{spec.tools?.length ? <span className="font-mono text-[12.5px]">{spec.tools.map((item) => `${item.name}@${item.version}`).join(", ")}</span> : "None"}</FieldRow>
              <FieldRow label="Policies">{spec.policies?.length ? <span className="font-mono text-[12.5px]">{spec.policies.map((item) => `${item.name}@${item.version}`).join(", ")}</span> : "None"}</FieldRow>
            </DetailCard>
            <div className="lg:col-span-2">
              <DetailCard title="Instructions" description="The system prompt.">
                <p className="m-0 whitespace-pre-wrap break-words text-[13px] leading-relaxed">{spec.instructions || <span className="italic text-[#64748b]">Not set</span>}</p>
              </DetailCard>
            </div>
          </DetailGrid>
        )}

        {tab === "dependencies" && (
          <DetailCard title="Dependencies" description="Found at validation. Each carries the digest it had when this version was published.">
            <DetailList empty="No dependencies." items={deps.map(({ dep, current }) => ({
              id: `${dep.kind}${dep.name}`,
              name: <span className="inline-flex items-center gap-2"><KindBadge kind={dep.kind} /><span className="font-mono">{dep.name}@{dep.version}</span></span>,
              detail: dep.digest ? <Digest value={dep.digest} /> : "No digest yet (set at publish)",
              badge: current ? <StateBadge state={current.state} size="sm" /> : <span className="text-xs text-[#e11d48]">Not found</span>,
            }))} />
          </DetailCard>
        )}

        {tab === "dependents" && (
          <DetailCard title="Dependents" description="GET …/dependents: versions that reference this one. Check before revoking.">
            <DetailList empty="Nothing depends on this version." items={dependents.map((item) => ({ id: item.versionId, name: <span className="inline-flex items-center gap-2"><KindBadge kind={item.kind} /><span className="font-mono">{refText(item)}</span></span>, badge: <StateBadge state={item.state} size="sm" /> }))} />
          </DetailCard>
        )}

        {tab === "json" && <JsonBlock value={version} maxHeight={560} />}

        {tab === "history" && (
          audit === null ? <p className="m-0 text-[13px] text-[#64748b]">The audit trail needs Registry.Audit or Registry.Admin. Switch to Kavya (admin) in the header.</p> : <AuditList events={audit} />
        )}
      </DetailPageLayout>
    </PageShell>
  );
}
