"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Clock, Inbox, ListTodo, TriangleAlert } from "lucide-react";
import PageHeader from "@/app/shared/common/PageHeader";
import { AppButton } from "@/app/shared/common/ActionButton";
import { SharedBadge } from "@/app/shared/common/UIComponents";
import { useMockUser } from "@/context/MockUserContext";
import { VersionActions } from "@/components/registry/lifecycle";
import { EnvBadge, KindBadge, PageShell, Panel, RegistryErrorPanel, StateBadge, person, shortId } from "@/components/registry/ui";
import { useMyTasks, waitingFor, type TaskItem, type TaskSection } from "@/components/registry/tasks";
import { withBack } from "@/components/registry/backLink";

const roleText = (roles: string[]) => roles.filter((r) => r !== "Registry.TenantContext" && r !== "Registry.Read").map((r) => r.replace("Registry.", "")).join(", ") || "Read only";

/** One place per person: what their roles let them do next, so nobody has to search the lists. */
export default function MyTasksPage() {
  return <Suspense fallback={null}><MyTasks /></Suspense>;
}

function MyTasks() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, allows, settings } = useMockUser();
  const { sections, count, loading, error, data } = useMyTasks(user, allows);
  const ordered = [...sections.filter((s) => s.actionable), ...sections.filter((s) => !s.actionable)];
  const waiting = loading && !data;
  // The tab in the URL, else the first tab with work in it, else the first tab.
  const requested = params.get("tab");
  const selected = ordered.find((s) => s.id === requested) ?? ordered.find((s) => s.actionable && s.items.length) ?? ordered[0];
  const choose = (id: string) => router.replace(`/registry/tasks?tab=${id}`, { scroll: false });

  return (
    <PageShell>
      <PageHeader title="My tasks" Icon={ListTodo}
        subtitle={`What needs ${user.name} (${user.title}) now. Roles: ${roleText(user.roles)}.`} />

      {!settings.enforceRoles && (
        <div className="mb-4 rounded-xl border border-[#fedf89] bg-[#fffaeb] px-4 py-3 text-[12.5px] text-[#b54708] dark:border-[#5c4416] dark:bg-[#2d2210] dark:text-[#fcd34d]">
          Roles are not enforced (Mock settings), so every section is shown. The separate-approver rule still applies.
        </div>
      )}
      {error ? <RegistryErrorPanel error={error} /> : null}

      {/* One tab per section; only the selected section is shown. */}
      {ordered.length > 0 && (
        <div role="tablist" aria-label="Task lists" className="mb-5 flex flex-nowrap gap-0.5 overflow-x-auto rounded-2xl border border-[#e2e8f0] bg-white p-1.5 [scrollbar-width:thin] dark:border-[#303b4c] dark:bg-[#121517]">
          {ordered.map((section) => {
            const active = section.id === selected?.id;
            const hot = section.actionable && section.items.length > 0;
            return (
              <button key={section.id} type="button" role="tab" id={`tab-${section.id}`} aria-selected={active} aria-controls="task-panel" onClick={() => choose(section.id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border-0 px-3 py-2 text-[12.5px] font-semibold transition ${active
                  ? "bg-[#fff0ec] text-[#c8341f] shadow-[inset_0_0_0_1px_#f8c9c1] dark:bg-[#f4513b]/15 dark:text-[#ffa48d] dark:shadow-none"
                  : "bg-transparent text-[#556274] hover:bg-[#f8fafc] hover:text-[#0f1e36] dark:text-[#a3b1c7] dark:hover:bg-white/5"}`}>
                {section.title}
                <span className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] ${hot ? "bg-[#f4513b] text-white" : "bg-[#f1f5f9] text-[#64748b] dark:bg-white/10"}`}>{waiting ? "…" : section.items.length}</span>
              </button>
            );
          })}
        </div>
      )}

      {!loading && sections.length === 0 && (
        <Panel className="flex items-center gap-3">
          <Inbox size={18} className="text-[#64748b]" aria-hidden="true" />
          <p className="m-0 text-[13px]">{user.name} has no author, reviewer or release-manager role, so there is nothing to act on here. Switch user in the header.</p>
        </Panel>
      )}

      {!loading && sections.length > 0 && count === 0 && (
        <Panel className="mb-5 flex items-center gap-3">
          <CheckCircle2 size={20} className="text-[#16a34a]" aria-hidden="true" />
          <p className="m-0 text-[13px]"><strong>All caught up.</strong> Nothing needs {user.name} right now.</p>
        </Panel>
      )}

      {selected && <div id="task-panel" role="tabpanel" aria-labelledby={`tab-${selected.id}`}><Section section={selected} loading={waiting} /></div>}
    </PageShell>
  );
}

function Section({ section, loading }: { section: TaskSection; loading: boolean }) {
  return (
    <Panel>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="m-0 text-[16px] font-semibold text-[#0f1e36] dark:text-[#e4eaf3]">{section.title}</h2>
            <SharedBadge variant={section.actionable && section.items.length ? "default" : "secondary"} size="sm">{loading ? "…" : section.items.length}</SharedBadge>
          </div>
          <p className="m-0 mt-0.5 text-xs text-[#556274] dark:text-[#a3b1c7]">{section.description}</p>
        </div>
        <SharedBadge variant="outline" size="sm">{section.role}</SharedBadge>
      </div>
      {loading ? <p className="m-0 text-[12.5px] text-[#64748b]">Loading…</p>
        : section.items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-[#d5dde8] px-4 py-10 text-center dark:border-[#3a4658]">
            <CheckCircle2 size={22} className="text-[#16a34a]" aria-hidden="true" />
            <p className="m-0 text-[13px] font-semibold text-[#0f1e36] dark:text-[#e4eaf3]">Nothing here</p>
            <p className="m-0 text-[12px] text-[#64748b]">Nothing in this list needs you right now.</p>
          </div>
        )
          : <ul className="m-0 list-none divide-y divide-[#f1f5f9] p-0 dark:divide-[#263040]">{section.items.map((item) => <TaskRow key={item.key} item={item} back={`/registry/tasks?tab=${section.id}`} />)}</ul>}
    </Panel>
  );
}

/** Every link carries ?back=…, so Back on the opened page returns to this tab. */
function TaskRow({ item, back }: { item: TaskItem; back: string }) {
  const v = item.version;
  const href = withBack(item.href, back);
  return (
    <li className="flex flex-col gap-3 py-3.5 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {v ? <KindBadge kind={v.kind} /> : item.release && <EnvBadge env={item.release.environment} size="sm" />}
          <Link href={href} className="font-mono text-[13px] font-semibold text-[#0f1e36] hover:text-[#f4513b] dark:text-[#e4eaf3]">
            {v ? `${v.name}@${v.version}` : `Release ${shortId(item.release?.releaseId)}`}
          </Link>
          {v && <StateBadge state={v.state} size="sm" />}
        </div>
        <p className="m-0 mt-1 text-[12px] text-[#556274] dark:text-[#a3b1c7]">
          {item.release ? item.release.items.filter((i) => i.kind === "Agent").map((i) => `${i.name}@${i.version}`).join(", ") : item.note || "No change note"}
          {v && <> · by {person(v.authoredBy)}</>}
          <span className="ml-1 inline-flex items-center gap-1 text-[#64748b]"><Clock size={11} aria-hidden="true" /> waiting {waitingFor(item.since)}</span>
        </p>
        {item.blockers.length > 0 && (
          <ul className="m-0 mt-1.5 list-none space-y-0.5 p-0">
            {item.blockers.map((text) => <li key={text} className="flex items-start gap-1.5 text-[11.5px] text-[#b54708] dark:text-[#fcd34d]"><TriangleAlert size={12} className="mt-0.5 shrink-0" aria-hidden="true" />{text}</li>)}
          </ul>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Link href={href}><AppButton size="sm" variant="secondary">{item.action === "approve" ? "Review" : "Open"}</AppButton></Link>
        {v && item.action && <VersionActions version={v} only={[item.action]} compact />}
        {item.link && <Link href={withBack(item.link.href, back)}><AppButton size="sm" variant="primary" trailingIcon={<ArrowRight size={13} aria-hidden="true" />}>{item.link.label}</AppButton></Link>}
      </div>
    </li>
  );
}
