"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { notFound, useParams, useRouter } from "next/navigation";
import { Box, CircularProgress } from "@mui/material";
import { CopyPlus } from "lucide-react";
import { DetailCard, DetailGrid, DetailList, DetailPageLayout, FieldRow, CodeValue } from "@/app/shared/detail/DetailLayout";
import { AppButton } from "@/app/shared/common/ActionButton";
import { useMockUser } from "@/context/MockUserContext";
import { registry } from "@/lib/registry/api";
import { useRegistryQuery } from "@/lib/registry/hooks";
import type { Version } from "@/lib/registry/types";
import { LifecycleStepper, NextStepNotice, VersionActions } from "@/components/registry/lifecycle";
import { Digest, EnvBadge, IssueList, JsonBlock, KIND_LABEL, KindBadge, Notice, PageShell, Panel, RegistryErrorPanel, StateBadge, formatDate, person, refText } from "@/components/registry/ui";
import { deploymentsByEntry, loadAliases } from "@/components/registry/data";
import { AuditList } from "@/components/registry/AuditList";
import { ComponentSpec } from "@/components/registry/ComponentSpec";
import { componentHref, componentVersionHref, kindFromSlug } from "@/components/registry/componentKinds";
import { useBack } from "@/components/registry/backLink";

type Tab = "spec" | "dependencies" | "dependents" | "json" | "history";

/** One version of a component: lifecycle and actions, definition, dependencies, dependents, raw JSON, history. Same layout as an agent version. */
function ComponentVersion() {
  const params = useParams<{ kind: string; entryId: string; version: string }>();
  const kind = kindFromSlug(params.kind);
  const entryId = params.entryId;
  const versionId = decodeURIComponent(params.version);
  const router = useRouter();
  const { allows } = useMockUser();
  const [tab, setTab] = useState<Tab>("spec");
  const back = useBack(kind ? componentHref(kind, entryId) : "/registry/components", "");

  const query = useRegistryQuery(async () => {
    const api = registry();
    const [entry, version, dependents, aliases] = await Promise.all([api.getEntry(entryId), api.getVersion(entryId, versionId), api.listDependents(entryId, versionId), loadAliases()]);
    const deps = await Promise.all(version.dependencies.map(async (dep) => {
      const depEntry = (await api.listEntries({ kind: dep.kind, limit: 100 })).items.find((item) => item.name === dep.name);
      const current = depEntry ? await api.getVersion(depEntry.entryId, dep.version).catch(() => undefined) : undefined;
      return { dep, current, href: depEntry ? componentVersionHref(dep.kind, depEntry.entryId, dep.version) : undefined };
    }));
    const audit = allows("audit") ? (await api.listAuditEvents({ resource: `${entry.kind}/${entry.name}@${versionId}`, limit: 50 })).items : null;
    return { entry, version, dependents: dependents.items, deps, aliases, audit };
  }, [entryId, versionId]);

  if (!kind) notFound();
  if (query.error) return <PageShell breadcrumbs={false}><RegistryErrorPanel error={query.error} /><Link href={componentHref(kind, entryId)}><AppButton>Back</AppButton></Link></PageShell>;
  if (!query.data) return <PageShell breadcrumbs={false}><Box sx={{ display: "grid", placeItems: "center", py: 12 }}><CircularProgress size={28} /></Box></PageShell>;
  const { entry, version, dependents, deps, aliases, audit } = query.data;
  const live = (deploymentsByEntry(aliases).get(entryId) ?? []).filter((item) => item.version === version.version);
  const frozen = !["DRAFT", "VALIDATED", "APPROVED"].includes(version.state);
  const onChanged = (next: Version) => query.setData((current) => (current ? { ...current, version: next } : current));
  const dependentHref = (item: { kind: Version["kind"]; entryId: string; version: string }) =>
    item.kind === "Agent" ? `/registry/agents/${item.entryId}/versions/${item.version}` : componentVersionHref(item.kind, item.entryId, item.version);

  return (
    <PageShell breadcrumbs={false}>
      <DetailPageLayout
        backLabel={back.label || entry.displayName || entry.name} onBack={() => router.push(back.href)} breadcrumbDetail={`v${version.version}`} idPrefix="component-version"
        title={`${entry.name}@${version.version}`} subtitle={version.changeNote || entry.description} avatar={entry.displayName || entry.name}
        status={<StateBadge state={version.state} />}
        badges={<><KindBadge kind={kind} />{[...new Set(live.map((item) => item.environment))].map((env) => <EnvBadge key={env} env={env} />)}<span className="font-mono text-[11px] text-[#64748b]">rev {version.revision}</span></>}
        actions={<AppButton variant="secondary" icon={<CopyPlus size={14} aria-hidden="true" />} disabled tooltip="The version form is coming later">New version from this</AppButton>}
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
            <NextStepNotice version={version} />
            <Panel className="mb-5">
              <div className="mb-4">
                <h2 className="m-0 text-[16px] font-semibold text-[#0f1e36] dark:text-[#e4eaf3]">Lifecycle</h2>
                <p className="m-0 mt-0.5 text-xs text-[#556274] dark:text-[#a3b1c7]">One step at a time. The approver must be someone other than the author or last editor; publishing freezes the body.</p>
              </div>
              <LifecycleStepper version={version} />
              <div className="mt-4 border-t border-[#f1f5f9] pt-4 dark:border-[#263040]">
                <VersionActions version={version} onChanged={onChanged} liveIn={live.map((item) => item.environment.toUpperCase())} />
              </div>
            </Panel>
            {version.validation && !version.validation.ok && (
              <Notice tone="error">
                <strong>Last validation failed</strong> ({formatDate(version.validation.at)}). Fix these and validate again:
                <div className="mt-2"><IssueList issues={version.validation.issues} /></div>
              </Notice>
            )}
          </>
        }
      >
        {tab === "spec" && (
          <div className="flex flex-col gap-5">
            <DetailGrid>
              <DetailCard title="Version" description={frozen ? "Frozen: the body can never change." : "Editable until published. Any edit returns it to DRAFT."}>
                <FieldRow label="Kind">{KIND_LABEL[kind]}</FieldRow>
                <FieldRow label="Version"><CodeValue>{version.version}</CodeValue></FieldRow>
                <FieldRow label="Digest"><Digest value={version.digest} /></FieldRow>
                <FieldRow label="Change note">{version.changeNote}</FieldRow>
              </DetailCard>
              <DetailCard title="People" description="The approver is never the author or last editor.">
                <FieldRow label="Author">{person(version.authoredBy)}</FieldRow>
                <FieldRow label="Last edited by">{person(version.lastEditedBy)}</FieldRow>
                <FieldRow label="Approved by">{version.approvedBy && `${person(version.approvedBy)} · ${formatDate(version.approvedAt)}`}</FieldRow>
                <FieldRow label="Published by">{version.publishedBy && `${person(version.publishedBy)} · ${formatDate(version.publishedAt)}`}</FieldRow>
              </DetailCard>
            </DetailGrid>
            <ComponentSpec kind={kind} spec={(version.spec ?? {}) as Record<string, unknown>} />
          </div>
        )}

        {tab === "dependencies" && (
          <DetailCard title="Dependencies" description="Found at validation. Each carries the digest it had when this version was published.">
            <DetailList empty="No dependencies." items={deps.map(({ dep, current, href }) => ({
              id: `${dep.kind}${dep.name}`,
              name: <span className="inline-flex items-center gap-2"><KindBadge kind={dep.kind} />{href ? <Link href={href} className="font-mono hover:text-[#f4513b]">{dep.name}@{dep.version}</Link> : <span className="font-mono">{dep.name}@{dep.version}</span>}</span>,
              detail: dep.digest ? <Digest value={dep.digest} /> : "No digest yet (set at publish)",
              badge: current ? <StateBadge state={current.state} size="sm" /> : <span className="text-xs text-[#e11d48]">Not found</span>,
            }))} />
          </DetailCard>
        )}

        {tab === "dependents" && (
          <DetailCard title="Dependents" description="GET …/dependents: versions that reference this one. Check before deprecating, retiring or revoking.">
            <DetailList empty="Nothing depends on this version." items={dependents.map((item) => ({
              id: item.versionId,
              name: <span className="inline-flex items-center gap-2"><KindBadge kind={item.kind} /><Link href={dependentHref(item)} className="font-mono hover:text-[#f4513b]">{refText(item)}</Link></span>,
              badge: <StateBadge state={item.state} size="sm" />,
            }))} />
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

export default function ComponentVersionPage() {
  return <Suspense fallback={null}><ComponentVersion /></Suspense>;
}
