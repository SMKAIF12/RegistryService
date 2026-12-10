"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Box } from "@mui/material";
import { type LucideIcon } from "lucide-react";
import PageHeader from "@/app/shared/common/PageHeader";
import DynamicTable, { type TableColumn } from "@/app/shared/table/Table";
import TableToolbar from "@/app/shared/table/TableToolbar";
import NoRecords from "@/app/shared/common/NoRecords";
import { registry } from "@/lib/registry/api";
import { useRegistryQuery } from "@/lib/registry/hooks";
import type { Entry, Kind, Version } from "@/lib/registry/types";
import { VersionMenu } from "./VersionMenu";
import { SHOW_ROW_ACTIONS_MENU } from "@/lib/features";
import { deploymentsByEntry, useAliases } from "./data";
import { KIND_ICON, KIND_LABEL, Labels, PageShell, StateBadge, formatDate } from "./ui";
import { KIND_PLURAL, componentHref, componentVersionHref } from "./componentKinds";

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
 * One component kind as a table. A row opens the component's page (same layout as an agent's).
 * Create and edit forms are not built yet. Calls GET /entries?kind=…, GET …/versions and GET …/versions/{version}.
 */
export function ComponentsTable({ kind }: { kind: Kind }) {
  const router = useRouter();
  const legacyEntry = useSearchParams().get("entry");
  const [search, setSearch] = useState("");
  // Old links (?entry=…) opened a side panel; they now open the component's page.
  useEffect(() => { if (legacyEntry) router.replace(componentHref(kind, legacyEntry)); }, [legacyEntry, kind, router]);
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


  return (
    <PageShell>
      <PageHeader title={plural} subtitle={SUBTITLE[kind]} Icon={Icon} />
      <TableToolbar search={search} onSearchChange={(value) => { setSearch(value); setPage(0); }} searchPlaceholder={`Search ${plural.toLowerCase()}...`}
        onRefreshClick={query.reload} isRefreshing={query.loading}
        primaryButtonText={`Create ${label}`} primaryButtonMobileText="Create" primaryButtonDisabled primaryButtonDisabledTooltip="The create form is coming later"
        onPrimaryButtonClick={() => undefined} />
      <DynamicTable<Row> isLoading={query.loading} rows={rows} columns={columns} idField="id" searchTerm={search}
        onRowClick={(row) => router.push(componentHref(kind, row.id))}
        emptyState={!query.loading ? <NoRecords icon={<Icon />} title={`No ${plural.toLowerCase()} found.`} description={needle ? "Try another search." : `No ${label} has been registered yet.`} /> : undefined}
        page={Math.min(page, lastPage)} rowsPerPage={rowsPerPage} totalRows={rows.length} totalPages={lastPage + 1}
        onPageChange={setPage} onRowsPerPageChange={(value) => { setRowsPerPage(value); setPage(0); }}
        showActions={SHOW_ROW_ACTIONS_MENU}
        renderRowActions={(row) => (
          <VersionMenu name={row.name} versions={row.versions} deployments={live.get(row.id)}
            onReview={(v) => router.push(componentVersionHref(kind, row.id, v.version))} />
        )} />

    </PageShell>
  );
}
