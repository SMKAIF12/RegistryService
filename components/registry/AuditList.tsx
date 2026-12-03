"use client";

import type { AuditEvent } from "@/lib/registry/types";
import { formatDate, person } from "./ui";

export function AuditList({ events }: { events: AuditEvent[] }) {
  if (!events.length) return <p className="m-0 text-xs italic text-[#64748b]">No activity yet.</p>;
  return (
    <ol className="m-0 list-none space-y-0 p-0">
      {events.map((event, index) => (
        <li key={`${event.at}-${index}`} className="flex gap-3 border-b border-[#f1f5f9] py-2.5 text-[13px] last:border-0 dark:border-[#263040]">
          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${event.outcome === "rejected" ? "bg-[#e11d48]" : "bg-[#22c55e]"}`} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <span className="font-mono text-[12px] font-semibold">{event.action}</span> <span className="font-mono text-[12px] text-[#475569] dark:text-[#a3b1c7]">{event.resource}</span>
            {event.outcome === "rejected" && <span className="ml-2 text-[11px] font-semibold text-[#e11d48]">rejected</span>}
            <div className="text-[11.5px] text-[#64748b]">{person(event.actor)} · {formatDate(event.at)}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
