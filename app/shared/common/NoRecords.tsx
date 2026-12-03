"use client";

import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import { AppButton } from "./ActionButton";

/** Shown inside an empty list: icon, a short message and, when allowed, the Add button. */
export default function NoRecords({ icon, title, description, actionLabel, onAction, actionDisabled = false, actionTooltip }: Readonly<{
  icon: ReactNode;
  /** Such as "No bots found." */
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionDisabled?: boolean;
  actionTooltip?: string;
}>) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">
      <span aria-hidden="true" className="mb-1 grid h-11 w-11 place-items-center rounded-xl bg-[#f1f5f9] text-[#556274] dark:bg-white/5 dark:text-[#a3b1c7] [&_svg]:h-5 [&_svg]:w-5">{icon}</span>
      <p className="m-0 text-[14px] font-semibold text-[#0f1e36] dark:text-[#e4eaf3]">{title}</p>
      {description && <p className="m-0 max-w-md text-[13px] leading-relaxed text-[#556274] dark:text-[#a3b1c7]">{description}</p>}
      {actionLabel && onAction && (
        <AppButton variant="primary" className="mt-2" icon={<Plus size={15} aria-hidden="true" />} disabled={actionDisabled}
          tooltip={actionDisabled ? actionTooltip : undefined} onClick={onAction}>
          {actionLabel}
        </AppButton>
      )}
    </div>
  );
}
