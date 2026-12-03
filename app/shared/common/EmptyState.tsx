"use client";

import type { ReactNode } from "react";
import { FileQuestion } from "lucide-react";

/** Bordered placeholder used when a list has nothing to show yet (for example no client selected). */
export default function EmptyState({ title, description, icon, action }: {
  title: string; description?: string; icon?: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-[#e2e8f0] bg-white px-4 py-14 text-center shadow-[0_1px_2px_rgba(15,30,54,0.04)] dark:border-[#303b4c] dark:bg-[#121517]">
      <span aria-hidden="true" className="mb-2 grid h-11 w-11 place-items-center rounded-xl bg-[#f1f5f9] text-[#556274] dark:bg-white/5 dark:text-[#a3b1c7] [&_svg]:h-5 [&_svg]:w-5">{icon ?? <FileQuestion />}</span>
      <p className="m-0 text-[13px] font-semibold text-[#0f1e36] dark:text-[#e4eaf3]">{title}</p>
      {description && <p className="m-0 text-xs text-[#556274] dark:text-[#a3b1c7]">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
