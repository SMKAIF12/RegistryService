"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { notFound, useParams, useRouter } from "next/navigation";
import { Box, CircularProgress } from "@mui/material";
import { CopyPlus, Pencil } from "lucide-react";
import { DangerZone, DetailCard, DetailGrid, DetailPageLayout, FieldRow, CodeValue } from "@/app/shared/detail/DetailLayout";
import DynamicTable, { type TableColumn } from "@/app/shared/table/Table";
import { AppButton } from "@/app/shared/common/ActionButton";
import ConfirmDialog from "@/app/shared/common/ConfirmDialog";
import { useMockUser } from "@/context/MockUserContext";
import { registry } from "@/lib/registry/api";
import { useAction, useRegistryQuery } from "@/lib/registry/hooks";
import type { Release, VersionSummary } from "@/lib/registry/types";
import { ActiveBadge, Digest, EnvBadge, KIND_LABEL, Labels, PageShell, RegistryErrorPanel, RevokedBadge, StateBadge, formatDate, person, shortId } from "@/components/registry/ui";
import { deploymentsByEntry, loadAliases } from "@/components/registry/data";
import { AuditList } from "@/components/registry/AuditList";
import { EditEntryDialog } from "@/components/registry/EditEntryDialog";
import { KIND_PLURAL, componentHref, componentVersionHref, kindFromSlug } from "@/components/registry/componentKinds";
import { useBack } from "@/components/registry/backLink";
import { SHOW_DELIVERY } from "@/lib/features";

type Tab = "overview" | "versions" | "releases" | "activity" | "settings";

/** One component (model profile, tool, policy, connector or pool policy): the same layout as an agent's page. */
function ComponentDetail() {
  const { kind: slug, entryId } = useParams<{ kind: string; entryId: string }>();
  const kind = kindFromSlug(slug);
  const router = useRouter();
  const { allows } = useMockUser();
  const [tab, setTab] = useState<Tab>("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { busy, error, setError, run } = useAction();
  const back = useBack(kind ? componentHref(kind) : "/registry/components", kind ? `All ${KIND_PLURAL[kind].toLowerCase()}` : "Back");

  const query = useRegistryQuery(async () => {
    const api = registry();
    const [entry, versions, releases, aliases] = await Promise.all([api.getEntry(entryId), api.listVersions(entryId), api.listReleases({ limit: 100 }), loadAliases()]);
    const audit = allows("audit") ? (await api.listAuditEvents({ resource: `${entry.kind}/${entry.name}`, limit: 50 })).items : null;
    return { entry, versions: versions.items, releases: releases.items.filter((release) => release.items.some((item) => item.entryId === entryId)), aliases, audit };
  }, [entryId]);

  if (!kind) notFound();
  const label = KIND_LABEL[kind].toLowerCase();
  if (query.error) return <PageShell breadcrumbs={false}><RegistryErrorPanel error={query.error} /><Link href={back.href}><AppButton>{back.label}</AppButton></Link></PageShell>;
  if (!query.data) return <PageShell breadcrumbs={false}><Box sx={{ display: "grid", placeItems: "center", py: 12 }}><CircularProgress size={28} /></Box></PageShell>;
  const { entry, versions, releases, aliases, audit } = query.data;
  if (entry.kind !== kind) { router.replace(componentHref(entry.kind, entry.entryId)); return null; }
  const live = deploymentsByEntry(aliases).get(entryId) ?? [];
  const latest = versions[0];
  const published = versions.find((item) => item.version === entry.lastPublishedVersion);
  const versionHref = (version: string) => back.keep(componentVersionHref(kind, entryId, version));

  const versionColumns: TableColumn<VersionSummary & Record<string, unknown>>[] = [
    { id: "version", label: "Version", renderCell: (row) => <span className="font-mono text-[12.5px] font-semibold">{row.version}</span> },
    { id: "state", label: "State", disableTooltip: true, renderCell: (row) => <StateBadge state={row.state} size="sm" /> },
    { id: "changeNote", label: "Change note", maxWidth: 260, renderCell: (row) => <Box component="span" sx={{ color: "text.secondary" }}>{row.changeNote || "-"}</Box> },
    { id: "digest", label: "Digest", disableTooltip: true, renderCell: (row) => <Digest value={row.digest} /> },
    { id: "live", label: "Live in", disableTooltip: true, renderCell: (row) => { const envs = live.filter((item) => item.version === row.version); return envs.length ? <span className="inline-flex gap-1">{envs.map((item) => <EnvBadge key={item.environment + item.alias} env={item.environment} size="sm" />)}</span> : <span className="text-xs text-[#64748b]">-</span>; } },
    { id: "authoredBy", label: "Author", renderCell: (row) => <Box component="span" sx={{ color: "text.secondary" }}>{person(row.authoredBy)}</Box> },
    { id: "updatedAt", label: "Updated", renderCell: (row) => <Box component="span" sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>{formatDate(row.updatedAt)}</Box> },
  ];
  const releaseColumns: TableColumn<Release & Record<string, unknown>>[] = [
    { id: "releaseId", label: "Release", renderCell: (row) => <span className="font-mono text-[12px]">{shortId(row.releaseId)}</span> },
    { id: "environment", label: "Environment", disableTooltip: true, renderCell: (row) => <EnvBadge env={row.environment} size="sm" /> },
    { id: "version", label: `${KIND_LABEL[kind]} version`, renderCell: (row) => <span className="font-mono text-[12px]">{row.items.find((item) => item.entryId === entryId)?.version}</span> },
    { id: "status", label: "Status", disableTooltip: true, renderCell: (row) => (row.revokedAt ? <RevokedBadge /> : aliases.some((item) => item.alias.releaseId === row.releaseId) ? <ActiveBadge label="Live" /> : <ActiveBadge label="Sealed" />) },
    { id: "createdAt", label: "Created", renderCell: (row) => <Box component="span" sx={{ color: "text.secondary" }}>{formatDate(row.createdAt)}</Box> },
  ];

  return (
    <PageShell breadcrumbs={false}>
      <DetailPageLayout
        backLabel={back.label} onBack={() => router.push(back.href)} breadcrumbDetail={entry.name} idPrefix="component"
        title={entry.displayName || entry.name} subtitle={entry.description} avatar={entry.displayName || entry.name}
        status={latest ? <StateBadge state={latest.state} /> : undefined}
        badges={<>{[...new Set(live.map((item) => item.environment))].map((env) => <EnvBadge key={env} env={env} />)}</>}
        actions={
          <>
            <AppButton variant="secondary" icon={<Pencil size={14} aria-hidden="true" />} disabled={!allows("author")} tooltip={allows("author") ? undefined : "Needs Registry.Author"} onClick={() => setEditOpen(true)}>Edit details</AppButton>
            <AppButton variant="primary" icon={<CopyPlus size={14} aria-hidden="true" />} disabled tooltip="The version form is coming later">New version</AppButton>
          </>
        }
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "versions", label: `Versions (${versions.length})` },
          ...(SHOW_DELIVERY ? [{ id: "releases", label: `Releases (${releases.length})` }] : []),
          { id: "activity", label: "Activity" },
          { id: "settings", label: "Settings" },
        ]}
        activeTab={tab} onTabChange={(id) => setTab(id as Tab)}
        notice={error ? <RegistryErrorPanel error={error} onClose={() => setError(null)} /> : undefined}
      >
        {tab === "overview" && (
          <DetailGrid>
            <DetailCard title="Entry" description="Kind and name never change. Other fields are descriptive." onEdit={allows("author") ? () => setEditOpen(true) : undefined}>
              <FieldRow label="Kind">{KIND_LABEL[kind]}</FieldRow>
              <FieldRow label="Name"><CodeValue>{entry.name}</CodeValue></FieldRow>
              <FieldRow label="Entry ID"><CodeValue>{entry.entryId}</CodeValue></FieldRow>
              <FieldRow label="Display name">{entry.displayName}</FieldRow>
              <FieldRow label="Owner">{entry.owner}</FieldRow>
              <FieldRow label="Labels"><Labels labels={entry.labels} /></FieldRow>
              <FieldRow label="Scope"><span className="font-mono text-[12px]">{entry.productLine} / {entry.namespace}</span></FieldRow>
              <FieldRow label="Revision">{entry.revision}</FieldRow>
              <FieldRow label="Created">{`${formatDate(entry.createdAt)} · ${person(entry.createdBy)}`}</FieldRow>
              <FieldRow label="Updated">{entry.updatedBy ? `${formatDate(entry.updatedAt)} · ${person(entry.updatedBy)}` : formatDate(entry.updatedAt)}</FieldRow>
            </DetailCard>
            <div className="flex min-w-0 flex-col gap-5">
              <DetailCard title="Latest published" description="Agents pin exact versions; this is for display only.">
                {published ? (
                  <>
                    <FieldRow label="Version"><Link href={versionHref(published.version)} className="font-mono font-semibold text-[#f4513b]">{published.version}</Link></FieldRow>
                    <FieldRow label="State"><StateBadge state={published.state} size="sm" /></FieldRow>
                    <FieldRow label="Digest"><Digest value={published.digest} /></FieldRow>
                    <FieldRow label="Published">{`${formatDate(published.publishedAt)} · ${person(published.publishedBy)}`}</FieldRow>
                  </>
                ) : <p className="m-0 text-xs italic text-[#64748b]">Nothing published yet.</p>}
              </DetailCard>
              <DetailCard title="Live in" description={`Environments whose live release holds this ${label}.`}>
                {live.length ? live.map((item) => (
                  <FieldRow key={item.environment + item.alias} label={item.environment.toUpperCase()}>
                    <span className="inline-flex items-center gap-2"><span className="font-mono">{item.version}</span>{item.revoked && <RevokedBadge />}{SHOW_DELIVERY && <Link href={`/registry/releases/${item.releaseId}`} className="text-xs text-[#f4513b]">release {shortId(item.releaseId)}</Link>}</span>
                  </FieldRow>
                )) : <p className="m-0 text-xs italic text-[#64748b]">Not live anywhere.</p>}
              </DetailCard>
            </div>
          </DetailGrid>
        )}

        {tab === "versions" && (
          <DynamicTable<VersionSummary & Record<string, unknown>> rows={versions as (VersionSummary & Record<string, unknown>)[]} columns={versionColumns} idField="versionId" hidePagination
            onRowClick={(row) => router.push(versionHref(row.version))} emptyMessage="No versions." />
        )}

        {SHOW_DELIVERY && tab === "releases" && (
          <DynamicTable<Release & Record<string, unknown>> rows={releases as (Release & Record<string, unknown>)[]} columns={releaseColumns} idField="releaseId" hidePagination
            onRowClick={(row) => router.push(`/registry/releases/${row.releaseId}`)} emptyMessage={`This ${label} is in no release yet.`} />
        )}

        {tab === "activity" && (
          audit === null
            ? <p className="m-0 text-[13px] text-[#64748b]">The audit trail needs Registry.Audit or Registry.Admin. Switch to Kavya (admin) in the header.</p>
            : <AuditList events={audit} />
        )}

        {tab === "settings" && (
          <DangerZone entity={KIND_LABEL[kind]} disabled={!allows("author") || Boolean(busy)} disabledReason="Needs Registry.Author"
            description="Hides the entry (a tombstone). Refused with 409 ENTRY_IN_USE while any version is published or deprecated, sits in a live release, or is used by another version."
            onDelete={() => setDeleteOpen(true)} />
        )}
      </DetailPageLayout>

      <EditEntryDialog open={editOpen} entry={entry} kindLabel={label} busy={busy === "edit"} onCancel={() => setEditOpen(false)}
        onSave={async (body) => { const result = await run("edit", () => registry().updateEntry(entryId, body), `${KIND_LABEL[kind]} details saved`); if (result) setEditOpen(false); }} />
      <ConfirmDialog open={deleteOpen} title={`Delete ${entry.name}?`} confirmLabel={`Delete ${label}`} onCancel={() => setDeleteOpen(false)}
        onConfirm={async () => { setDeleteOpen(false); const ok = await run("delete", () => registry().deleteEntry(entryId).then(() => true), `${KIND_LABEL[kind]} "${entry.name}" deleted`); if (ok) router.push(componentHref(kind)); }}>
        DELETE /entries/{"{entryId}"}. The Registry refuses it while the {label} is in use. This cannot be undone.
      </ConfirmDialog>
    </PageShell>
  );
}

export default function ComponentDetailPage() {
  return <Suspense fallback={null}><ComponentDetail /></Suspense>;
}
