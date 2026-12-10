"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Box, Drawer, IconButton } from "@mui/material";
import { X, type LucideIcon } from "lucide-react";
import PageHeader from "@/app/shared/common/PageHeader";
import DynamicTable, { type TableColumn } from "@/app/shared/table/Table";
import TableToolbar from "@/app/shared/table/TableToolbar";
import NoRecords from "@/app/shared/common/NoRecords";
import { registry } from "@/lib/registry/api";
import { useRegistryQuery } from "@/lib/registry/hooks";
import type { Entry, Kind, Version } from "@/lib/registry/types";
import { LifecycleStepper, NextStepNotice, VersionActions } from "./lifecycle";
import { VersionMenu } from "./VersionMenu";
import { SHOW_ROW_ACTIONS_MENU } from "@/lib/features";
import { deploymentsByEntry, useAliases } from "./data";
import { Digest, JsonBlock, KIND_ICON, KIND_LABEL, Labels, Notice, PageShell, StateBadge, formatDate } from "./ui";
import { KIND_PLURAL } from "./componentKinds";

type Row = Record<string, unknown> & { entry: Entry; versions: Version[]; id: string; name: string };
type Spec = Record<string, unknown>;

const SUBTITLE: Partial<Record<Kind, string>> = {
  ModelProfile: "The model and parameters an agent runs on. Deployment names and keys live in the Model Gateway.",
  Tool: "Actions an agent can call, with their input schema and side effects. A tool may use a connector.",
  Policy: "Rules applied to agents: content safety, data access, tool use and rate.",
  Connector: "Providers that tools connect through. Connections and credentials live in the Connector Service.",
  PoolPolicy: "Warm pool and concurrency settings for one agent version.",
};

const text = (value: unknown) => (value === undefined || value === null || value === "" ? "-" : String(value));
const ref = (value: unknown) => {
  const item = value as { name?: string; version?: string } | undefined;
  return item?.name ? `${item.name}@${item.version}` : "-";
};
const count = (value: unknown) => (Array.isArray(value) ? value.length : 0);
const mono = (value: string) => <span className="font-mono text-[12px]">{value}</span>;

/** Two columns per kind, read from the newest version's spec (API guide, kind specs). */
const KIND_COLUMNS: Partial<Record<Kind, { id: string; label: string; cell: (spec: Spec) => ReactNode }[]>> = {
  ModelProfile: [
    { id: "provider", label: "Provider", cell: (spec) => text(spec.provider) },
    { id: "model", label: "Model", cell: (spec) => mono(text(spec.model)) },
  ],
  Tool: [
    { id: "sideEffects", label: "Side effects", cell: (spec) => text(spec.sideEffects) },
    { id: "connector", label: "Connector", cell: (spec) => mono(ref(spec.connector)) },
  ],
  Policy: [
    { id: "policyType", label: "Type", cell: (spec) => text(spec.policyType) },
    { id: "rules", label: "Rules", cell: (spec) => count(spec.rules) },
  ],
  Connector: [
    { id: "provider", label: "Provider", cell: (spec) => text(spec.provider) },
    { id: "capabilities", label: "Capabilities", cell: (spec) => count(spec.capabilities) },
  ],
  PoolPolicy: [
    { id: "agent", label: "Agent", cell: (spec) => mono(ref(spec.agent)) },
    { id: "maxConcurrent", label: "Max concurrent", cell: (spec) => text(spec.maxConcurrent) },
  ],
};

/**
 * One component kind as a table, with the lifecycle drawer so a dependency can be published.
 * Create and edit forms are not built yet. Calls GET /entries?kind=…, GET …/versions and GET …/versions/{version}.
 */
export function ComponentsTable({ kind }: { kind: Kind }) {
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(params.get("entry"));
  const [selectedVersion, setSelectedVersion] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const label = KIND_LABEL[kind].toLowerCase();
  const plural = KIND_PLURAL[kind];
  const Icon = KIND_ICON[kind] as LucideIcon;

  const query = useRegistryQuery(async () => {
    const api = registry();
    const entries = (await api.listEntries({ kind, limit: 100 })).items;
    return Promise.all(entries.map(async (entry) => {
      const summaries = (await api.listVersions(entry.entryId)).items;
      return { entry, versions: await Promise.all(summaries.map((s) => api.getVersion(entry.entryId, s.version))) };
    }));
  }, [kind]);

  const aliases = useAliases();
  const live = useMemo(() => deploymentsByEntry(aliases.data), [aliases.data]);
  const all = useMemo(() => query.data ?? [], [query.data]);
  const open = all.find((item) => item.entry.entryId === openId);

  const needle = search.trim().toLowerCase();
  const rows: Row[] = useMemo(() => all
    .filter((item) => !needle || [item.entry.name, item.entry.displayName ?? "", item.entry.owner ?? ""].some((t) => t.toLowerCase().includes(needle)))
    .sort((a, b) => a.entry.name.localeCompare(b.entry.name))
    .map((item) => ({ ...item, id: item.entry.entryId, name: item.entry.name })), [all, needle]);
  const lastPage = Math.max(0, Math.ceil(rows.length / rowsPerPage) - 1);

  const columns: TableColumn<Row>[] = [
    { id: "name", label: "Name", disableTooltip: true, renderCell: (row, highlight) => <Box><span className="block font-semibold">{highlight(row.entry.displayName || row.entry.name)}</span><span className="block font-mono text-[11px] text-[#64748b]">{highlight(row.entry.name)}</span></Box> },
    ...(KIND_COLUMNS[kind] ?? []).map((column): TableColumn<Row> => ({
      id: column.id, label: column.label, disableTooltip: true,
      renderCell: (row) => <span className="text-[#475569] dark:text-[#cbd5e1]">{row.versions[0] ? column.cell((row.versions[0].spec ?? {}) as Spec) : "-"}</span>,
    })),
    { id: "versions", label: "Versions", disableTooltip: true, renderCell: (row) => <span className="inline-flex flex-wrap gap-1.5">{row.versions.map((v) => <span key={v.version} className="inline-flex items-center gap-1"><span className="font-mono text-[12px]">{v.version}</span><StateBadge state={v.state} size="sm" /></span>)}</span> },
    { id: "owner", label: "Owner", renderCell: (row) => <span className="text-[#556274]">{row.entry.owner || "-"}</span> },
    { id: "labels", label: "Labels", disableTooltip: true, renderCell: (row) => <Labels labels={row.entry.labels} /> },
    { id: "updated", label: "Updated", renderCell: (row) => <span className="whitespace-nowrap text-[#556274]">{formatDate(row.entry.updatedAt)}</span> },
  ];

  const version = open?.versions.find((v) => v.version === selectedVersion) ?? open?.versions[0];

  return (
    <PageShell>
      <PageHeader title={plural} subtitle={SUBTITLE[kind]} Icon={Icon} />
      <TableToolbar search={search} onSearchChange={(value) => { setSearch(value); setPage(0); }} searchPlaceholder={`Search ${plural.toLowerCase()}...`}
        onRefreshClick={query.reload} isRefreshing={query.loading}
        primaryButtonText={`Create ${label}`} primaryButtonMobileText="Create" primaryButtonDisabled primaryButtonDisabledTooltip="The create form is coming later"
        onPrimaryButtonClick={() => undefined} />
      <DynamicTable<Row> isLoading={query.loading} rows={rows} columns={columns} idField="id" searchTerm={search}
        onRowClick={(row) => { setOpenId(row.id); setSelectedVersion(null); }}
        emptyState={!query.loading ? <NoRecords icon={<Icon />} title={`No ${plural.toLowerCase()} found.`} description={needle ? "Try another search." : `No ${label} has been registered yet.`} /> : undefined}
        page={Math.min(page, lastPage)} rowsPerPage={rowsPerPage} totalRows={rows.length} totalPages={lastPage + 1}
        onPageChange={setPage} onRowsPerPageChange={(value) => { setRowsPerPage(value); setPage(0); }}
        showActions={SHOW_ROW_ACTIONS_MENU}
        renderRowActions={(row) => (
          <VersionMenu name={row.name} versions={row.versions} deployments={live.get(row.id)}
            onReview={(v) => { setOpenId(row.id); setSelectedVersion(v.version); }} />
        )} />

      {/* Above the fixed header (which sits at zIndex.drawer + 1), so the drawer's top is not hidden behind it. */}
      <Drawer anchor="right" open={Boolean(open)} onClose={() => setOpenId(null)} sx={{ zIndex: (theme) => theme.zIndex.modal }}
        slotProps={{ paper: { sx: { width: { xs: "100%", md: 760 }, maxWidth: "100vw", backgroundImage: "none" } } }}>
        {open && version && (
          <div className="flex h-full flex-col">
            <div className="flex items-start justify-between gap-3 border-b border-[#e8edf3] px-6 py-5 dark:border-[#303b4c]">
              <div className="min-w-0">
                <p className="m-0 text-[12px] text-[#64748b]">{KIND_LABEL[open.entry.kind]}</p>
                <h2 className="mp-display m-0 text-[20px] font-bold">{open.entry.displayName || open.entry.name}</h2>
                <p className="m-0 mt-0.5 font-mono text-[12px] text-[#556274]">{open.entry.name}</p>
                {open.entry.description && <p className="m-0 mt-1 text-[13px] text-[#556274] dark:text-[#a3b1c7]">{open.entry.description}</p>}
              </div>
              <IconButton aria-label="Close" onClick={() => setOpenId(null)}><X size={18} /></IconButton>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <div className="mb-4 flex flex-wrap gap-2">
                {open.versions.map((v) => (
                  <button key={v.version} type="button" onClick={() => setSelectedVersion(v.version)}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 transition ${v.version === version.version ? "border-[#f4513b] bg-[#fff8f6] dark:bg-[#2e1a16]" : "border-[#e2e8f0] dark:border-[#303b4c]"}`}>
                    <span className="font-mono text-[12.5px] font-semibold">{v.version}</span><StateBadge state={v.state} size="sm" />
                  </button>
                ))}
              </div>
              <NextStepNotice version={version} />
              <LifecycleStepper version={version} />
              <div className="my-4"><VersionActions version={version} liveIn={(live.get(open.entry.entryId) ?? []).filter((item) => item.version === version.version).map((item) => item.environment.toUpperCase())} /></div>
              <div className="mb-3 flex items-center gap-2 text-[12px]"><span className="text-[#64748b]">Digest</span><Digest value={version.digest} /></div>
              {version.validation && !version.validation.ok && <Notice tone="error">Last validation failed: {version.validation.issues.map((i) => i.message).join(" ")}</Notice>}
              <JsonBlock value={version.spec} maxHeight={360} />
            </div>
          </div>
        )}
      </Drawer>
    </PageShell>
  );
}
