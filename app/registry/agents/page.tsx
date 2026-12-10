"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Box, Typography } from "@mui/material";
import { Bot, CopyPlus, Eye } from "lucide-react";
import PageHeader from "@/app/shared/common/PageHeader";
import DynamicTable, { type TableColumn } from "@/app/shared/table/Table";
import TableToolbar, { type FilterConfig } from "@/app/shared/table/TableToolbar";
import NoRecords from "@/app/shared/common/NoRecords";
import LoadErrorState from "@/app/shared/common/LoadErrorState";
import { AppButton, IconAction } from "@/app/shared/common/ActionButton";
import { compareValues, nextSort, type SortHandler, type SortState } from "@/app/shared/common/sorting";
import { useMockUser } from "@/context/MockUserContext";
import type { VersionState, VersionSummary } from "@/lib/registry/types";
import { EnvBadge, Labels, PageShell, StateBadge, formatDate } from "@/components/registry/ui";
import { deploymentsByEntry, ENV_ORDER, useAliases, useEntriesWithVersions, type Deployment } from "@/components/registry/data";
import { Rocket } from "lucide-react";
import { VersionMenu } from "@/components/registry/VersionMenu";
import { SHOW_ROW_ACTIONS_MENU } from "@/lib/features";

interface Row extends Record<string, unknown> {
  id: string;
  name: string;
  displayName: string;
  description: string;
  owner: string;
  labels: string[];
  versions: VersionSummary[];
  latestVersion: string;
  latestState?: VersionState;
  published: string;
  versionCount: number;
  live: Deployment[];
  pending: number;
  updatedAt: string;
}

const STATES: VersionState[] = ["DRAFT", "VALIDATED", "APPROVED", "PUBLISHED", "DEPRECATED", "RETIRED", "REVOKED"];

export default function AgentsPage() {
  const router = useRouter();
  const { allows } = useMockUser();
  const agents = useEntriesWithVersions("Agent");
  const aliases = useAliases();
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<Record<string, string[]>>({});
  const [sort, setSort] = useState<SortState<string>>({ field: "updatedAt", direction: "desc" });
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const live = useMemo(() => deploymentsByEntry(aliases.data), [aliases.data]);
  const rows: Row[] = useMemo(() => (agents.data ?? []).map(({ entry, versions }) => ({
    id: entry.entryId,
    name: entry.name,
    displayName: entry.displayName ?? "",
    description: entry.description ?? "",
    owner: entry.owner ?? "",
    labels: entry.labels ?? [],
    versions,
    latestVersion: versions[0]?.version ?? "",
    latestState: versions[0]?.state,
    published: entry.lastPublishedVersion ?? "",
    versionCount: versions.length,
    live: (live.get(entry.entryId) ?? []).sort((a, b) => ENV_ORDER[a.environment] - ENV_ORDER[b.environment]),
    pending: versions.filter((item) => ["DRAFT", "VALIDATED", "APPROVED"].includes(item.state)).length,
    updatedAt: entry.updatedAt,
  })), [agents.data, live]);

  const filterDefs = [
    { id: "state", label: "Latest version state", type: "chips" as const, valueOf: (row: Row) => [row.latestState ?? ""], options: STATES.map((state) => ({ value: state, label: state.charAt(0) + state.slice(1).toLowerCase() })) },
    { id: "env", label: "Live in", type: "chips" as const, valueOf: (row: Row) => row.live.map((item) => item.environment), options: ["dev", "test", "stg", "prod"].map((env) => ({ value: env, label: env.toUpperCase() })) },
    { id: "owner", label: "Owner", type: "multi-select" as const, valueOf: (row: Row) => [row.owner], options: [...new Set(rows.map((row) => row.owner).filter(Boolean))].sort().map((owner) => ({ value: owner, label: owner })) },
  ];

  const needle = search.trim().toLowerCase();
  const shown = useMemo(() => {
    const matching = rows.filter((row) =>
      filterDefs.every((filter) => !chosen[filter.id]?.length || filter.valueOf(row).some((value) => chosen[filter.id].includes(value))) &&
      (!needle || [row.name, row.displayName, row.description, row.owner, ...row.labels].some((text) => text.toLowerCase().includes(needle))));
    if (!sort.field) return matching;
    const field = sort.field;
    const kind = field === "updatedAt" ? "date" : field === "versionCount" ? "number" : "text";
    return [...matching].sort((a, b) => compareValues(a[field], b[field], sort.direction, kind));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, chosen, needle, sort]);

  const filters: FilterConfig[] = filterDefs.map((filter) => ({
    id: filter.id, label: filter.label, type: filter.type, options: filter.options, value: chosen[filter.id] ?? [],
    onChange: (value: string[]) => { setChosen((current) => ({ ...current, [filter.id]: value })); setPage(0); },
  }));
  const activeCount = Object.values(chosen).filter((values) => values.length).length;
  const lastPage = Math.max(0, Math.ceil(shown.length / rowsPerPage) - 1);
  const loading = agents.loading || aliases.loading;

  const columns: TableColumn<Row>[] = [
    {
      id: "name", label: "Agent", sortable: true, minWidth: 200, maxWidth: 280, disableTooltip: true,
      renderCell: (row, highlight) => (
        <Box sx={{ minWidth: 0 }}>
          <Box component="span" sx={{ display: "block", fontWeight: 600, color: "text.primary" }}>{highlight(row.displayName || row.name)}</Box>
          <Box component="span" sx={{ display: "block", fontSize: 11, color: "text.secondary", fontFamily: "var(--ix-font-mono)" }}>{highlight(row.name)}</Box>
        </Box>
      ),
    },
    { id: "owner", label: "Owner", sortable: true, renderCell: (row, highlight) => <Box component="span" sx={{ color: "text.secondary" }}>{row.owner ? highlight(row.owner) : "-"}</Box> },
    {
      id: "latestVersion", label: "Latest version", sortable: true, disableTooltip: true,
      renderCell: (row) => <span className="inline-flex items-center gap-2"><span className="font-mono text-[12px]">{row.latestVersion || "-"}</span><StateBadge state={row.latestState} size="sm" /></span>,
    },
    { id: "published", label: "Published", sortable: true, renderCell: (row) => <Box component="span" sx={{ color: "text.secondary", fontFamily: "var(--ix-font-mono)", fontSize: 12 }}>{row.published || "None yet"}</Box> },
    {
      id: "live", label: "Live in", disableTooltip: true,
      renderCell: (row) => row.live.length
        ? <span className="inline-flex flex-wrap gap-1">{[...new Set(row.live.map((item) => item.environment))].map((env) => <span key={env} title={row.live.filter((item) => item.environment === env).map((item) => `${env}/${item.alias} → ${item.version}${item.revoked ? " (release revoked)" : ""}`).join("\n")}><EnvBadge env={env} size="sm" /></span>)}</span>
        : <Box component="span" sx={{ color: "text.secondary", fontSize: 12 }}>Not released</Box>,
    },
    { id: "labels", label: "Labels", disableTooltip: true, maxWidth: 200, renderCell: (row) => <Labels labels={row.labels} /> },
    { id: "updatedAt", label: "Updated", sortable: true, sortType: "date", renderCell: (row) => <Box component="span" sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>{formatDate(row.updatedAt)}</Box> },
  ];

  const onSort: SortHandler = (field, direction) => { setSort((current) => nextSort(current, field, direction)); setPage(0); };

  return (
    <PageShell>
      <PageHeader title="Agents" subtitle="Governed agent definitions in the Registry: author, review, publish and release." Icon={Bot} />


      <TableToolbar
        search={search} onSearchChange={(value) => { setSearch(value); setPage(0); }} searchPlaceholder="Search agents..."
        filters={filters} activeFilterCount={activeCount} onClearFilters={() => { setChosen({}); setPage(0); }} filterResultCount={loading ? undefined : shown.length}
        onRefreshClick={() => { agents.reload(); aliases.reload(); }} isRefreshing={loading}
        primaryButtonText="Add Agent" primaryButtonMobileText="Add" primaryButtonDisabled={!allows("author")}
        primaryButtonDisabledTooltip="Needs Registry.Author. Switch user in the header." onPrimaryButtonClick={() => router.push("/registry/agents/new")} />

      <DynamicTable<Row>
        isLoading={loading && !agents.error} rows={agents.error ? [] : shown} columns={columns} idField="id" searchTerm={search}
        onRowClick={(row) => router.push(`/registry/agents/${row.id}`)}
        showActions
        renderRowActions={(row) => (
          <>
            <IconAction label={`Open ${row.name}`} tooltip="Open" icon={<Eye aria-hidden="true" />} onClick={() => router.push(`/registry/agents/${row.id}`)} />
            <IconAction label={`New version of ${row.name}`} tooltip={allows("author") ? "New version" : "Needs Registry.Author"} icon={<CopyPlus aria-hidden="true" />} disabled={!allows("author")}
              onClick={() => router.push(`/registry/agents/${row.id}/versions/new`)} />
            {SHOW_ROW_ACTIONS_MENU && (
              <VersionMenu name={row.name} versions={row.versions} deployments={row.live}
                onReview={(version) => router.push(`/registry/agents/${row.id}/versions/${version.version}`)} />
            )}
          </>
        )}
        sortField={sort.field} sortDirection={sort.direction} onSort={onSort}
        emptyState={agents.error ? (
          <LoadErrorState title="Agents are temporarily unavailable" description="Please try again in a moment." onRetry={agents.reload} retrying={agents.loading} />
        ) : needle || activeCount ? (
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 7, px: 2, textAlign: "center" }}>
            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>No agents match your search or filters</Typography>
            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>Try a different search term, or clear the filters.</Typography>
            <AppButton size="sm" className="mt-1.5" onClick={() => { setSearch(""); setChosen({}); }}>Clear filters</AppButton>
          </Box>
        ) : !loading ? (
          <NoRecords icon={<Rocket />} title="No agents found." description="Add your first agent to get started." actionLabel={allows("author") ? "Add Agent" : undefined} onAction={() => router.push("/registry/agents/new")} />
        ) : undefined}
        page={Math.min(page, lastPage)} rowsPerPage={rowsPerPage} totalRows={agents.error ? 0 : shown.length} totalPages={lastPage + 1}
        onPageChange={setPage} onRowsPerPageChange={(value) => { setRowsPerPage(value); setPage(0); }} />
    </PageShell>
  );
}
