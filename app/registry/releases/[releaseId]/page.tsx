"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Box, CircularProgress } from "@mui/material";
import { ArrowRightLeft, ShieldAlert } from "lucide-react";
import { DetailCard, DetailGrid, DetailPageLayout, FieldRow, CodeValue } from "@/app/shared/detail/DetailLayout";
import DynamicTable, { type TableColumn } from "@/app/shared/table/Table";
import { AppButton } from "@/app/shared/common/ActionButton";
import { useMockUser } from "@/context/MockUserContext";
import { registry } from "@/lib/registry/api";
import { useAction, useRegistryQuery } from "@/lib/registry/hooks";
import type { ReleaseItem } from "@/lib/registry/types";
import { ActionDialog, ActiveBadge, Digest, EnvBadge, JsonBlock, KindBadge, Notice, PageShell, RegistryErrorPanel, RevokedBadge, formatDate, person, shortId } from "@/components/registry/ui";
import { loadAliases } from "@/components/registry/data";
import { MoveAliasDialog } from "@/components/registry/MoveAliasDialog";
import { SHOW_EMERGENCY_STOP, SHOW_ENVIRONMENTS_PAGE } from "@/lib/features";
import { componentVersionHref } from "@/components/registry/componentKinds";
import { useBack } from "@/components/registry/backLink";

type Tab = "items" | "bindings" | "json";

function ReleaseDetail() {
  const { releaseId } = useParams<{ releaseId: string }>();
  const router = useRouter();
  const { allows } = useMockUser();
  const [tab, setTab] = useState<Tab>("items");
  const [promoteOpen, setPromoteOpen] = useState(useSearchParams().get("promote") === "1");
  const [revokeOpen, setRevokeOpen] = useState(false);
  const back = useBack("/registry/releases", "All Releases");
  const { busy, error, setError, run } = useAction();

  const query = useRegistryQuery(async () => {
    const api = registry();
    const [release, releases, aliases] = await Promise.all([api.getRelease(releaseId), api.listReleases({ limit: 100 }), loadAliases()]);
    return { release, releases: releases.items, aliases: aliases.filter((item) => item.alias.releaseId === releaseId).map((item) => item.alias) };
  }, [releaseId]);

  if (query.error) return <><RegistryErrorPanel error={query.error} /><Link href="/registry/releases"><AppButton>Back to Releases</AppButton></Link></>;
  if (!query.data) return <Box sx={{ display: "grid", placeItems: "center", py: 12 }}><CircularProgress size={28} /></Box>;
  const { release, releases, aliases } = query.data;
  const roots = release.items.filter((item) => item.kind === "Agent" || item.kind === "PoolPolicy");

  const columns: TableColumn<ReleaseItem & Record<string, unknown>>[] = [
    { id: "kind", label: "Kind", disableTooltip: true, renderCell: (row) => <KindBadge kind={row.kind} /> },
    { id: "name", label: "Name", renderCell: (row) => <span className="font-mono text-[12.5px] font-semibold">{row.name}</span> },
    { id: "version", label: "Version", renderCell: (row) => <span className="font-mono text-[12.5px]">{row.version}</span> },
    { id: "digest", label: "Pinned digest", disableTooltip: true, renderCell: (row) => <Digest value={row.digest} /> },
  ];

  return (
    <>
      <DetailPageLayout backLabel={back.label} onBack={() => router.push(back.href)} breadcrumbDetail={shortId(release.releaseId)} idPrefix="release"
        title={`Release ${shortId(release.releaseId)}`} subtitle={release.notes} avatar={release.environment.toUpperCase()}
        status={release.revokedAt ? <RevokedBadge /> : <ActiveBadge label="Sealed" />} badges={<EnvBadge env={release.environment} />}
        actions={!release.revokedAt && (
          <>
            <AppButton variant="primary" icon={<ArrowRightLeft size={14} aria-hidden="true" />} disabled={!allows("publish")} tooltip={allows("publish") ? undefined : "Needs Registry.Publish"} onClick={() => setPromoteOpen(true)}>Make live in {release.environment.toUpperCase()}</AppButton>
            <AppButton variant="danger" icon={<ShieldAlert size={14} aria-hidden="true" />} disabled={!allows("revokeRelease")} tooltip={allows("revokeRelease") ? undefined : "Needs Registry.Admin or Registry.SecurityOfficer"} onClick={() => setRevokeOpen(true)}>Revoke release</AppButton>
          </>
        )}
        tabs={[{ id: "items", label: `Items (${release.items.length})` }, { id: "bindings", label: "Runtime & bindings" }, { id: "json", label: "Raw JSON" }]}
        activeTab={tab} onTabChange={(id) => setTab(id as Tab)}
        notice={
          <>
            {error && <RegistryErrorPanel error={error} onClose={() => setError(null)} />}
            {release.revokedAt && (
              <Notice tone="error" icon={<ShieldAlert />}>
                <strong>Revoked {formatDate(release.revokedAt)}.</strong> “{release.revokedReason}”. It can no longer be resolved or made live.
                {aliases.length > 0 && <> It is still live in {aliases.map((a) => a.environment.toUpperCase()).join(", ")}, which stays down (409 RELEASE_REVOKED) until another release is live: <Link className="font-semibold underline" href={SHOW_ENVIRONMENTS_PAGE ? "/registry/environments" : "/registry/releases"}>change the live release</Link>.</>}
              </Notice>
            )}
          </>
        }>
        {tab === "items" && (
          <DetailGrid>
            <div className="lg:col-span-2">
              <DynamicTable<ReleaseItem & Record<string, unknown>> rows={release.items as (ReleaseItem & Record<string, unknown>)[]} columns={columns} idField="versionId" hidePagination
                onRowClick={(row) => (row.kind === "Agent" ? router.push(`/registry/agents/${row.entryId}/versions/${row.version}`) : router.push(componentVersionHref(row.kind, row.entryId, row.version)))} />
            </div>
            <DetailCard title="Release" description="Sealed: never edited, only revoked.">
              <FieldRow label="Release ID"><CodeValue>{release.releaseId}</CodeValue></FieldRow>
              <FieldRow label="Environment"><EnvBadge env={release.environment} size="sm" /></FieldRow>
              <FieldRow label="Root items"><span className="font-mono text-[12px]">{roots.map((item) => `${item.name}@${item.version}`).join(", ")}</span></FieldRow>
              <FieldRow label="Manifest digest"><Digest value={release.manifestDigest} /></FieldRow>
              <FieldRow label="Created">{`${formatDate(release.createdAt)} · ${person(release.createdBy)}`}</FieldRow>
            </DetailCard>
            <DetailCard title="Live in" description="Environments where this release is live.">
              {aliases.length ? aliases.map((item) => <FieldRow key={item.environment + item.alias} label={item.environment.toUpperCase()}>{`since ${formatDate(item.updatedAt)} · ${person(item.updatedBy)}`}</FieldRow>)
                : <p className="m-0 text-xs italic text-[#64748b]">Not live anywhere. Make it live to run it.</p>}
            </DetailCard>
          </DetailGrid>
        )}
        {tab === "bindings" && (
          <DetailCard title="Runtime binding" description="Returned to the runtime by resolve as runtimeBinding.">
            <FieldRow label="Runtime profile">{release.runtimeProfile}</FieldRow>
            {Object.entries(release.bindings ?? {}).map(([key, value]) => <FieldRow key={key} label={key}><span className="font-mono text-[12px]">{JSON.stringify(value)}</span></FieldRow>)}
          </DetailCard>
        )}
        {tab === "json" && <JsonBlock value={release} maxHeight={560} />}
      </DetailPageLayout>

      <MoveAliasDialog open={promoteOpen} environment={release.environment} releases={releases} releaseId={release.releaseId} onClose={() => setPromoteOpen(false)} />
      <ActionDialog open={revokeOpen} title="Revoke this release?" icon={<ShieldAlert />} tone="danger" reasonLabel="Reason" reasonRequired busy={busy === "revoke"} confirmLabel="Revoke release"
        description="A bad bundle: it can no longer be resolved or made live, and the security epoch moves so runtimes re-check. Revoke the bad component version instead if one version is the problem. This cannot be undone."
        onCancel={() => setRevokeOpen(false)}
        onConfirm={async (reason) => { const result = await run("revoke", () => registry().revokeRelease(releaseId, { reason }), "Release revoked"); if (result) setRevokeOpen(false); }}>
        {SHOW_EMERGENCY_STOP && <Link href={`/registry/emergency?release=${releaseId}`} className="mb-2 block text-[12px] font-semibold text-[#f4513b]">See where it is live and how to restore service</Link>}
      </ActionDialog>
    </>
  );
}

export default function ReleaseDetailPage() {
  return <PageShell breadcrumbs={false}><Suspense fallback={null}><ReleaseDetail /></Suspense></PageShell>;
}
