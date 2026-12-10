"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Box } from "@mui/material";
import { Package } from "lucide-react";
import PageHeader from "@/app/shared/common/PageHeader";
import DynamicTable, { type TableColumn } from "@/app/shared/table/Table";
import TableToolbar, { type FilterConfig } from "@/app/shared/table/TableToolbar";
import NoRecords from "@/app/shared/common/NoRecords";
import { useMockUser } from "@/context/MockUserContext";
import { registry } from "@/lib/registry/api";
import { useRegistryQuery } from "@/lib/registry/hooks";
import type { Release } from "@/lib/registry/types";
import { SharedBadge } from "@/app/shared/common/UIComponents";
import { Digest, EnvBadge, PageShell, RegistryErrorPanel, RevokedBadge, SectionTitle, formatDate, person, shortId } from "@/components/registry/ui";
import { loadAliases } from "@/components/registry/data";
import { LiveAliases } from "@/components/registry/LiveAliases";
import type { Environment } from "@/lib/registry/types";

type Row = Release & Record<string, unknown> & { aliasNames: string[]; roots: string };

export default function ReleasesPage() {
  const router = useRouter();
  const { allows } = useMockUser();
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<Record<string, string[]>>({});
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const query = useRegistryQuery(async () => {
    const [releases, aliases] = await Promise.all([registry().listReleases({ limit: 100 }), loadAliases()]);
    return { releases: releases.items, aliases };
  }, []);

  const rows: Row[] = useMemo(() => (query.data?.releases ?? []).map((release) => ({
    ...release,
    aliasNames: (query.data?.aliases ?? []).filter((item) => item.alias.releaseId === release.releaseId).map((item) => item.alias.environment.toUpperCase()),
    roots: release.items.filter((item) => item.kind === "Agent").map((item) => `${item.name}@${item.version}`).join(", "),
  })), [query.data]);

  const needle = search.trim().toLowerCase();
  const shown = rows.filter((row) =>
    (!chosen.env?.length || chosen.env.includes(row.environment)) &&
    (!chosen.status?.length || chosen.status.includes(row.revokedAt ? "revoked" : row.aliasNames.length ? "live" : "sealed")) &&
    (!needle || [row.releaseId, row.roots, row.notes ?? "", row.manifestDigest].some((text) => text.toLowerCase().includes(needle))));
  const filters: FilterConfig[] = [
    { id: "env", label: "Environment", type: "chips", options: ["dev", "test", "stg", "prod"].map((value) => ({ value, label: value.toUpperCase() })), value: chosen.env ?? [], onChange: (value: string[]) => setChosen((c) => ({ ...c, env: value })) },
    { id: "status", label: "Status", type: "chips", options: [{ value: "live", label: "Live" }, { value: "sealed", label: "Not live" }, { value: "revoked", label: "Revoked" }], value: chosen.status ?? [], onChange: (value: string[]) => setChosen((c) => ({ ...c, status: value })) },
  ];
  const lastPage = Math.max(0, Math.ceil(shown.length / rowsPerPage) - 1);

  const columns: TableColumn<Row>[] = [
    { id: "releaseId", label: "Release", disableTooltip: true, renderCell: (row) => <Box><span className="block font-mono text-[12.5px] font-semibold">{shortId(row.releaseId)}</span><span className="block max-w-[260px] truncate text-[11px] text-[#64748b]">{row.notes}</span></Box> },
    { id: "environment", label: "Environment", disableTooltip: true, renderCell: (row) => <EnvBadge env={row.environment} size="sm" /> },
    { id: "roots", label: "Agents", maxWidth: 280, renderCell: (row, highlight) => <span className="font-mono text-[12px]">{highlight(row.roots || "-")}</span> },
    { id: "items", label: "Items", renderCell: (row) => <span className="text-[#475569]">{row.items.length}</span> },
    { id: "manifestDigest", label: "Manifest", disableTooltip: true, renderCell: (row) => <Digest value={row.manifestDigest} /> },
    { id: "status", label: "Status", disableTooltip: true, renderCell: (row) => (row.revokedAt ? <RevokedBadge /> : row.aliasNames.length
      ? <SharedBadge variant="success" size="sm">Live</SharedBadge>
      : <SharedBadge variant="secondary" size="sm">Not live</SharedBadge>) },
    { id: "createdAt", label: "Created", renderCell: (row) => <Box component="span" sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>{formatDate(row.createdAt)}<br /><span className="text-[11px]">{person(row.createdBy)}</span></Box> },
  ];

  return (
    <PageShell>
      <PageHeader title="Releases" subtitle="Sealed sets of exact published versions for one environment. Never edited, only revoked." Icon={Package} />
      <div className="mb-9 mt-1">
        <SectionTitle title="Live now" description="The release each environment is running. Click a card to show only that environment's releases." />
        <LiveAliases selected={chosen.env as Environment[] | undefined}
          onSelect={(environment) => { setPage(0); setChosen((c) => ({ ...c, env: c.env?.length === 1 && c.env[0] === environment ? [] : [environment] })); }} />
      </div>
      <SectionTitle title="All releases" description="Every sealed release, newest first." />
      {query.error ? <RegistryErrorPanel error={query.error} /> : null}
      <TableToolbar search={search} onSearchChange={(value) => { setSearch(value); setPage(0); }} searchPlaceholder="Search releases..."
        filters={filters} activeFilterCount={Object.values(chosen).filter((v) => v.length).length} onClearFilters={() => setChosen({})} filterResultCount={shown.length}
        onRefreshClick={query.reload} isRefreshing={query.loading}
        primaryButtonText="Create Release" primaryButtonMobileText="Create" primaryButtonDisabled={!allows("publish")} primaryButtonDisabledTooltip="Needs Registry.Publish"
        onPrimaryButtonClick={() => router.push("/registry/releases/new")} />
      <DynamicTable<Row> isLoading={query.loading} rows={shown} columns={columns} idField="releaseId" searchTerm={search}
        onRowClick={(row) => router.push(`/registry/releases/${row.releaseId}`)}
        emptyState={!query.loading ? <NoRecords icon={<Package />} title="No releases found." description="Publish an agent, then seal it into a release." /> : undefined}
        page={Math.min(page, lastPage)} rowsPerPage={rowsPerPage} totalRows={shown.length} totalPages={lastPage + 1}
        onPageChange={setPage} onRowsPerPageChange={(value) => { setRowsPerPage(value); setPage(0); }} />
    </PageShell>
  );
}
