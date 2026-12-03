"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Box, Drawer, IconButton } from "@mui/material";
import { Boxes, X } from "lucide-react";
import PageHeader from "@/app/shared/common/PageHeader";
import DynamicTable, { type TableColumn } from "@/app/shared/table/Table";
import TableToolbar from "@/app/shared/table/TableToolbar";
import { registry } from "@/lib/registry/api";
import { useRegistryQuery } from "@/lib/registry/hooks";
import type { Entry, Kind, Version } from "@/lib/registry/types";
import { LifecycleStepper, NextStepNotice, VersionActions } from "@/components/registry/lifecycle";
import { Digest, JsonBlock, KIND_ICON, KIND_LABEL, Labels, Notice, PageShell, StateBadge, formatDate } from "@/components/registry/ui";

const KINDS: Kind[] = ["ModelProfile", "Tool", "Policy", "Connector", "PoolPolicy"];
type Row = Record<string, unknown> & { entry: Entry; versions: Version[]; id: string; name: string };

function Components() {
  const params = useSearchParams();
  const [kind, setKind] = useState<Kind>("ModelProfile");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(params.get("entry"));
  const [selectedVersion, setSelectedVersion] = useState<string | null>(null);

  const query = useRegistryQuery(async () => {
    const api = registry();
    const lists = await Promise.all(KINDS.map(async (k) => {
      const entries = (await api.listEntries({ kind: k, limit: 100 })).items;
      return Promise.all(entries.map(async (entry) => {
        const summaries = (await api.listVersions(entry.entryId)).items;
        return { entry, versions: await Promise.all(summaries.map((s) => api.getVersion(entry.entryId, s.version))) };
      }));
    }));
    return lists.flat();
  }, []);

  const all = query.data ?? [];
  const open = all.find((item) => item.entry.entryId === openId);
  useEffect(() => { if (open && open.entry.kind !== kind) setKind(open.entry.kind); }, [open, kind]);

  const rows: Row[] = useMemo(() => all.filter((item) => item.entry.kind === kind)
    .filter((item) => !search || [item.entry.name, item.entry.displayName ?? "", item.entry.owner ?? ""].some((t) => t.toLowerCase().includes(search.toLowerCase())))
    .map((item) => ({ ...item, id: item.entry.entryId, name: item.entry.name })), [all, kind, search]);

  const columns: TableColumn<Row>[] = [
    { id: "name", label: "Name", disableTooltip: true, renderCell: (row, highlight) => <Box><span className="block font-semibold">{highlight(row.entry.displayName || row.entry.name)}</span><span className="block font-mono text-[11px] text-[#64748b]">{highlight(row.entry.name)}</span></Box> },
    { id: "owner", label: "Owner", renderCell: (row) => <span className="text-[#556274]">{row.entry.owner || "-"}</span> },
    { id: "versions", label: "Versions", disableTooltip: true, renderCell: (row) => <span className="inline-flex flex-wrap gap-1.5">{row.versions.map((v) => <span key={v.version} className="inline-flex items-center gap-1"><span className="font-mono text-[12px]">{v.version}</span><StateBadge state={v.state} size="sm" /></span>)}</span> },
    { id: "labels", label: "Labels", disableTooltip: true, renderCell: (row) => <Labels labels={row.entry.labels} /> },
    { id: "updated", label: "Updated", renderCell: (row) => <span className="whitespace-nowrap text-[#556274]">{formatDate(row.entry.updatedAt)}</span> },
  ];

  const version = open?.versions.find((v) => v.version === selectedVersion) ?? open?.versions[0];

  return (
    <PageShell>
      <PageHeader title="Components" subtitle="What agents are built from: model profiles, tools, policies and connectors. An agent can only be validated when everything it pins is PUBLISHED." Icon={Boxes} />
      <Notice tone="info">Read-only catalogue for the Agents module, with lifecycle actions so a dependency can be published. Authoring these kinds belongs to their own modules.</Notice>

      <div role="tablist" className="mb-4 flex flex-wrap gap-1 rounded-xl border border-[#e2e8f0] bg-white p-1 dark:border-[#303b4c] dark:bg-[#121517]">
        {KINDS.map((k) => {
          const Icon = KIND_ICON[k];
          return (
            <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold transition ${kind === k ? "bg-[#fff0ec] text-[#f4513b] dark:bg-[#f4513b]/15" : "text-[#556274] hover:text-[#0f1e36] dark:text-[#a3b1c7]"}`}>
              <Icon size={14} aria-hidden="true" /> {KIND_LABEL[k]}s <span className="text-[11px] opacity-70">{all.filter((item) => item.entry.kind === k).length}</span>
            </button>
          );
        })}
      </div>

      <TableToolbar search={search} onSearchChange={setSearch} searchPlaceholder={`Search ${KIND_LABEL[kind].toLowerCase()}s...`} onRefreshClick={query.reload} isRefreshing={query.loading} />
      <DynamicTable<Row> isLoading={query.loading} rows={rows} columns={columns} idField="id" searchTerm={search} hidePagination
        onRowClick={(row) => { setOpenId(row.id); setSelectedVersion(null); }} emptyMessage={`No ${KIND_LABEL[kind].toLowerCase()}s.`} />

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
              <div className="my-4"><VersionActions version={version} compact /></div>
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

export default function ComponentsPage() {
  return <Suspense fallback={null}><Components /></Suspense>;
}
