"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MenuItem, Select, Switch, TextField, FormControlLabel } from "@mui/material";
import { Activity, Lock, RefreshCw } from "lucide-react";
import PageHeader from "@/app/shared/common/PageHeader";
import { AppButton } from "@/app/shared/common/ActionButton";
import FieldLabel from "@/app/shared/common/FieldLabel";
import { SharedBadge } from "@/app/shared/common/UIComponents";
import { useMockUser } from "@/context/MockUserContext";
import { registry } from "@/lib/registry/api";
import { MOCK_USERS } from "@/lib/mockUsers";
import { CALLER_CHANGE_EVENT } from "@/lib/registry/hooks";
import type { AuditEvent, AuditQuery, ChangeEvent } from "@/lib/registry/types";
import { Endpoint, PageShell, Panel, RegistryErrorPanel, formatDate, person } from "@/components/registry/ui";

const ACTIONS = ["entry.create", "entry.update", "entry.delete", "version.create", "version.update", "version.validate", "version.approve", "version.publish", "version.deprecate", "version.revoke", "version.retire", "release.create", "release.revoke", "alias.move"];

export default function AuditPage() {
  const [tab, setTab] = useState<"audit" | "changes">("audit");
  return (
    <PageShell>
      <PageHeader title="Audit & Changes" subtitle="Who did what, when, and the event feed other services use to stay in sync." Icon={Activity} />
      <div role="tablist" className="mb-4 inline-flex gap-1 rounded-xl border border-[#e2e8f0] bg-white p-1 dark:border-[#303b4c] dark:bg-[#121517]">
        {([["audit", "Audit trail"], ["changes", "Change events"]] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`cursor-pointer rounded-lg px-4 py-2 text-[13px] font-semibold transition ${tab === id ? "bg-[#fff0ec] text-[#f4513b] dark:bg-[#f4513b]/15" : "text-[#556274] hover:text-[#0f1e36] dark:text-[#a3b1c7]"}`}>{label}</button>
        ))}
      </div>
      {tab === "audit" ? <AuditTrail /> : <ChangeFeed />}
    </PageShell>
  );
}

function AuditTrail() {
  const { allows } = useMockUser();
  const [filters, setFilters] = useState<AuditQuery>({});
  const [items, setItems] = useState<AuditEvent[]>([]);
  const [cursor, setCursor] = useState<string | undefined>();
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (more: boolean, query: AuditQuery, next?: string) => {
    setLoading(true); setError(null);
    try {
      const page = await registry().listAuditEvents({ ...query, limit: 25, ...(more ? { cursor: next } : {}) });
      setItems((current) => (more ? [...current, ...page.items] : page.items));
      setCursor(page.nextCursor);
    } catch (err) { setError(err); if (!more) setItems([]); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(false, filters); }, [filters, load]);
  useEffect(() => {
    const reload = () => load(false, filters);
    window.addEventListener(CALLER_CHANGE_EVENT, reload);
    return () => window.removeEventListener(CALLER_CHANGE_EVENT, reload);
  }, [filters, load]);

  if (!allows("audit")) {
    return (
      <Panel className="flex items-center gap-3"><Lock size={18} className="text-[#64748b]" aria-hidden="true" />
        <p className="m-0 text-[13px]">The audit trail needs <span className="font-mono">Registry.Audit</span> or <span className="font-mono">Registry.Admin</span>. Switch to Kavya (admin) or Ravi (security officer) in the header.</p>
      </Panel>
    );
  }

  const set = (key: keyof AuditQuery, value: string) => setFilters((current) => ({ ...current, [key]: value || undefined }));
  return (
    <Panel>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[180px]"><FieldLabel>Action</FieldLabel><Select fullWidth size="small" value={filters.action ?? ""} displayEmpty onChange={(event) => set("action", String(event.target.value))}><MenuItem value="">All actions</MenuItem>{ACTIONS.map((a) => <MenuItem key={a} value={a}>{a === "alias.move" ? "Live release changed (alias.move)" : a}</MenuItem>)}</Select></div>
        <div className="min-w-[140px]"><FieldLabel>Outcome</FieldLabel><Select fullWidth size="small" value={filters.outcome ?? ""} displayEmpty onChange={(event) => set("outcome", String(event.target.value))}><MenuItem value="">All</MenuItem><MenuItem value="success">success</MenuItem><MenuItem value="rejected">rejected</MenuItem></Select></div>
        <div className="min-w-[180px]"><FieldLabel>Actor</FieldLabel><Select fullWidth size="small" value={filters.actor ?? ""} displayEmpty onChange={(event) => set("actor", String(event.target.value))}><MenuItem value="">Anyone</MenuItem>{MOCK_USERS.map((u) => <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>)}</Select></div>
        <div className="min-w-[220px] flex-1"><FieldLabel>Resource</FieldLabel><TextField fullWidth size="small" placeholder="Agent/invoice-assistant" value={filters.resource ?? ""} onChange={(event) => set("resource", event.target.value)} /></div>
        <Endpoint method="GET" path="/audit-events" />
      </div>
      {error ? <RegistryErrorPanel error={error} /> : null}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-[13px]">
          <thead><tr className="text-left text-[12px] text-[#64748b]"><th className="pb-2 font-semibold">When</th><th className="pb-2 font-semibold">Action</th><th className="pb-2 font-semibold">Resource</th><th className="pb-2 font-semibold">Actor</th><th className="pb-2 font-semibold">Outcome</th><th className="pb-2 font-semibold">Correlation</th></tr></thead>
          <tbody>
            {items.map((event, index) => (
              <tr key={`${event.at}${index}`} className="border-t border-[#f1f5f9] dark:border-[#263040]">
                <td className="whitespace-nowrap py-2.5 pr-3 text-[#556274] dark:text-[#a3b1c7]">{formatDate(event.at)}</td>
                <td className="py-2.5 pr-3 font-mono text-[12px] font-semibold">{event.action}</td>
                <td className="py-2.5 pr-3 font-mono text-[12px]">{event.resource}</td>
                <td className="py-2.5 pr-3">{person(event.actor)} <span className="text-[11px] text-[#64748b]">({event.callerType})</span></td>
                <td className="py-2.5 pr-3"><SharedBadge variant={event.outcome === "success" ? "success" : "destructive"} size="sm">{event.outcome}</SharedBadge></td>
                <td className="py-2.5 font-mono text-[11px] text-[#64748b]">{event.correlationId}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && !items.length && <p className="m-0 py-8 text-center text-[13px] text-[#64748b]">No audit lines match.</p>}
      </div>
      <div className="mt-4 flex items-center justify-between text-[12px] text-[#64748b]">
        <span>Newest first · cursor pages expire after 15 minutes</span>
        {cursor && <AppButton size="sm" loading={loading} onClick={() => load(true, filters, cursor)}>Load more</AppButton>}
      </div>
    </Panel>
  );
}

function ChangeFeed() {
  const [items, setItems] = useState<ChangeEvent[]>([]);
  const [cursor, setCursor] = useState<string | undefined>();
  const [auto, setAuto] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const cursorRef = useRef<string | undefined>(undefined);

  /** Polls with the stored cursor; an empty page hands the same cursor back. */
  const poll = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const page = await registry().listChanges({ cursor: cursorRef.current, limit: 200 });
      cursorRef.current = page.nextCursor;
      setCursor(page.nextCursor);
      if (page.items.length) setItems((current) => [...page.items.slice().reverse(), ...current]);
    } catch (err) { setError(err); } finally { setLoading(false); }
  }, []);

  useEffect(() => { poll(); }, [poll]);
  useEffect(() => {
    if (!auto) return;
    const timer = window.setInterval(poll, 5000);
    return () => window.clearInterval(timer);
  }, [auto, poll]);

  return (
    <Panel>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-[12px] text-[#556274] dark:text-[#a3b1c7]">
          CloudEvents 1.0, oldest first, only events older than 5 seconds. The same events go to Service Bus topic <span className="font-mono">registry-events</span>.
          <div className="mt-1 font-mono text-[11px]">stored cursor: {cursor ?? "none"}</div>
        </div>
        <div className="flex items-center gap-2">
          <FormControlLabel control={<Switch size="small" checked={auto} onChange={(event) => setAuto(event.target.checked)} />} label="Poll every 5 s" />
          <AppButton size="sm" icon={<RefreshCw size={13} aria-hidden="true" />} loading={loading} onClick={poll}>Poll now</AppButton>
          <Endpoint method="GET" path="/changes" />
        </div>
      </div>
      {error ? <RegistryErrorPanel error={error} /> : null}
      <ol className="m-0 list-none space-y-2 p-0">
        {items.map((event) => (
          <li key={event.id} className="rounded-xl border border-[#eef2f6] p-3 dark:border-[#263040]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[12px] font-semibold text-[#f4513b]">{event.type}</span>
              <span className="text-[11px] text-[#64748b]">{formatDate(event.time)}</span>
            </div>
            <div className="mt-1 font-mono text-[12px]">{event.subject}</div>
            <div className="mt-1 truncate font-mono text-[11px] text-[#64748b]" title={JSON.stringify(event.data)}>{JSON.stringify(event.data)}</div>
          </li>
        ))}
      </ol>
      {!items.length && !loading && <p className="m-0 py-8 text-center text-[13px] text-[#64748b]">No events yet.</p>}
    </Panel>
  );
}
