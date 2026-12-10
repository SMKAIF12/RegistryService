"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Box, CircularProgress, TextField } from "@mui/material";
import { CopyPlus, Pencil } from "lucide-react";
import { DangerZone, DetailCard, DetailGrid, DetailPageLayout, FieldRow, CodeValue } from "@/app/shared/detail/DetailLayout";
import DynamicTable, { type TableColumn } from "@/app/shared/table/Table";
import { AppButton } from "@/app/shared/common/ActionButton";
import FieldLabel from "@/app/shared/common/FieldLabel";
import ConfirmDialog from "@/app/shared/common/ConfirmDialog";
import { useMockUser } from "@/context/MockUserContext";
import { registry } from "@/lib/registry/api";
import { useAction, useRegistryQuery } from "@/lib/registry/hooks";
import type { Release, VersionSummary } from "@/lib/registry/types";
import { ActionDialog, Digest, EnvBadge, Labels, PageShell, RegistryErrorPanel, StateBadge, formatDate, person, shortId, ActiveBadge, RevokedBadge } from "@/components/registry/ui";
import { deploymentsByEntry, loadAliases } from "@/components/registry/data";
import { AuditList } from "@/components/registry/AuditList";
import { SHOW_DELIVERY } from "@/lib/features";

type Tab = "overview" | "versions" | "releases" | "activity" | "settings";

export default function AgentDetailPage() {
  const { entryId } = useParams<{ entryId: string }>();
  const router = useRouter();
  const { allows } = useMockUser();
  const [tab, setTab] = useState<Tab>("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { busy, error, setError, run } = useAction();

  const query = useRegistryQuery(async () => {
    const api = registry();
    const [entry, versions, releases, aliases] = await Promise.all([
      api.getEntry(entryId), api.listVersions(entryId), api.listReleases({ limit: 100 }), loadAliases(),
    ]);
    const audit = allows("audit") ? (await api.listAuditEvents({ resource: `Agent/${entry.name}`, limit: 50 })).items : null;
    return { entry, versions: versions.items, releases: releases.items.filter((release) => release.items.some((item) => item.entryId === entryId)), aliases, audit };
  }, [entryId]);

  if (query.error) return <PageShell breadcrumbs={false}><RegistryErrorPanel error={query.error} /><Link href="/registry/agents"><AppButton>Back to Agents</AppButton></Link></PageShell>;
  if (!query.data) return <PageShell breadcrumbs={false}><Box sx={{ display: "grid", placeItems: "center", py: 12 }}><CircularProgress size={28} /></Box></PageShell>;
  const { entry, versions, releases, aliases, audit } = query.data;
  const live = deploymentsByEntry(aliases).get(entryId) ?? [];
  const latest = versions[0];
  const published = versions.find((item) => item.version === entry.lastPublishedVersion);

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
    { id: "version", label: "Agent version", renderCell: (row) => <span className="font-mono text-[12px]">{row.items.find((item) => item.entryId === entryId)?.version}</span> },
    { id: "aliases", label: "Live in", disableTooltip: true, renderCell: (row) => { const names = aliases.filter((item) => item.alias.releaseId === row.releaseId).map((item) => item.alias.environment.toUpperCase()); return names.length ? <span className="font-mono text-[12px] font-semibold">{names.join(", ")}</span> : <span className="text-xs text-[#64748b]">-</span>; } },
    { id: "status", label: "Status", disableTooltip: true, renderCell: (row) => (row.revokedAt ? <RevokedBadge /> : <ActiveBadge label="Sealed" />) },
    { id: "createdAt", label: "Created", renderCell: (row) => <Box component="span" sx={{ color: "text.secondary" }}>{formatDate(row.createdAt)}</Box> },
  ];

  return (
    <PageShell breadcrumbs={false}>
      <DetailPageLayout
        backLabel="All Agents" onBack={() => router.push("/registry/agents")} breadcrumbDetail={entry.name} idPrefix="agent"
        title={entry.displayName || entry.name} subtitle={entry.description} avatar={entry.displayName || entry.name}
        status={latest ? <StateBadge state={latest.state} /> : undefined}
        badges={<>{live.map((item) => <EnvBadge key={item.environment + item.alias} env={item.environment} />)}</>}
        actions={
          <>
            <AppButton variant="secondary" icon={<Pencil size={14} aria-hidden="true" />} disabled={!allows("author")} tooltip={allows("author") ? undefined : "Needs Registry.Author"} onClick={() => setEditOpen(true)}>Edit details</AppButton>
            <AppButton variant="primary" icon={<CopyPlus size={14} aria-hidden="true" />} disabled={!allows("author")} tooltip={allows("author") ? undefined : "Needs Registry.Author"} onClick={() => router.push(`/registry/agents/${entryId}/versions/new`)}>New version</AppButton>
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
              <DetailCard title="Latest published" description="Display only: runtimes never pick “latest”. They run whatever release is live in their environment.">
                {published ? (
                  <>
                    <FieldRow label="Version"><Link href={`/registry/agents/${entryId}/versions/${published.version}`} className="font-mono font-semibold text-[#f4513b]">{published.version}</Link></FieldRow>
                    <FieldRow label="State"><StateBadge state={published.state} size="sm" /></FieldRow>
                    <FieldRow label="Digest"><Digest value={published.digest} /></FieldRow>
                    <FieldRow label="Published">{`${formatDate(published.publishedAt)} · ${person(published.publishedBy)}`}</FieldRow>
                  </>
                ) : <p className="m-0 text-xs italic text-[#64748b]">Nothing published yet.</p>}
              </DetailCard>
              <DetailCard title="Live in" description="Environments whose live release holds this agent.">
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
            onRowClick={(row) => router.push(`/registry/agents/${entryId}/versions/${row.version}`)} emptyMessage="No versions." />
        )}

        {SHOW_DELIVERY && tab === "releases" && (
          <DynamicTable<Release & Record<string, unknown>> rows={releases as (Release & Record<string, unknown>)[]} columns={releaseColumns} idField="releaseId" hidePagination
            onRowClick={(row) => router.push(`/registry/releases/${row.releaseId}`)} emptyMessage="This agent is in no release yet." />
        )}

        {tab === "activity" && (
          audit === null
            ? <p className="m-0 text-[13px] text-[#64748b]">The audit trail needs Registry.Audit. Switch to Kavya (admin) or Ravi (security officer) in the header.</p>
            : <AuditList events={audit} />
        )}

        {tab === "settings" && (
          <DangerZone entity="Agent" disabled={!allows("author") || Boolean(busy)} disabledReason="Needs Registry.Author"
            description="Hides the entry (a tombstone). Refused with 409 ENTRY_IN_USE while any version is published or deprecated, sits in a live release, or is used by another version."
            onDelete={() => setDeleteOpen(true)} />
        )}
      </DetailPageLayout>

      <EditEntryDialog open={editOpen} entry={entry} busy={busy === "edit"} onCancel={() => setEditOpen(false)}
        onSave={async (body) => { const result = await run("edit", () => registry().updateEntry(entryId, body), "Agent details saved"); if (result) setEditOpen(false); }} />
      <ConfirmDialog open={deleteOpen} title={`Delete ${entry.name}?`} confirmLabel="Delete agent" onCancel={() => setDeleteOpen(false)}
        onConfirm={async () => { setDeleteOpen(false); const ok = await run("delete", () => registry().deleteEntry(entryId).then(() => true), `Agent "${entry.name}" deleted`); if (ok) router.push("/registry/agents"); }}>
        DELETE /entries/{"{entryId}"}. The Registry refuses it while the agent is in use. This cannot be undone.
      </ConfirmDialog>
    </PageShell>
  );
}

function EditEntryDialog({ open, entry, busy, onCancel, onSave }: { open: boolean; entry: { displayName?: string; description?: string; owner?: string; labels?: string[]; revision: number }; busy: boolean; onCancel: () => void; onSave: (body: { expectedRevision: number; displayName: string; description: string; owner: string; labels: string[] }) => void }) {
  const [form, setForm] = useState({ displayName: "", description: "", owner: "", labels: "" });
  return (
    <ActionDialog open={open} title="Edit agent details" description={<>PATCH /entries/{"{entryId}"} with expectedRevision {entry.revision}. Versions are not changed.</>} confirmLabel="Save" busy={busy}
      onCancel={onCancel} onConfirm={() => onSave({ expectedRevision: entry.revision, displayName: form.displayName, description: form.description, owner: form.owner, labels: form.labels.split(",").map((item) => item.trim()).filter(Boolean) })}>
      <EditFields entry={entry} open={open} onChange={setForm} />
    </ActionDialog>
  );
}

function EditFields({ entry, open, onChange }: { entry: { displayName?: string; description?: string; owner?: string; labels?: string[] }; open: boolean; onChange: (form: { displayName: string; description: string; owner: string; labels: string }) => void }) {
  const [form, setForm] = useState({ displayName: entry.displayName ?? "", description: entry.description ?? "", owner: entry.owner ?? "", labels: (entry.labels ?? []).join(", ") });
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) { const next = { displayName: entry.displayName ?? "", description: entry.description ?? "", owner: entry.owner ?? "", labels: (entry.labels ?? []).join(", ") }; setForm(next); onChange(next); }
  }
  const update = (key: keyof typeof form, value: string) => { const next = { ...form, [key]: value }; setForm(next); onChange(next); };
  return (
    <div className="grid gap-3">
      <div><FieldLabel htmlFor="e-display">Display name</FieldLabel><TextField id="e-display" fullWidth value={form.displayName} onChange={(event) => update("displayName", event.target.value)} /></div>
      <div><FieldLabel htmlFor="e-desc">Description</FieldLabel><TextField id="e-desc" fullWidth multiline minRows={2} value={form.description} onChange={(event) => update("description", event.target.value)} /></div>
      <div><FieldLabel htmlFor="e-owner">Owner</FieldLabel><TextField id="e-owner" fullWidth value={form.owner} onChange={(event) => update("owner", event.target.value)} /></div>
      <div><FieldLabel htmlFor="e-labels" help="Comma separated. key or key=value, lower case.">Labels</FieldLabel><TextField id="e-labels" fullWidth value={form.labels} onChange={(event) => update("labels", event.target.value.toLowerCase())} /></div>
    </div>
  );
}
