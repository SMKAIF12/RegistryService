"use client";

import { useId, type ReactNode } from "react";
import { Dialog } from "@mui/material";
import { TriangleAlert } from "lucide-react";
import { AppButton } from "./ActionButton";

/** Small yes/no question, for example before unsaved changes are dropped. */
export default function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = "Cancel", icon, onConfirm, onCancel }: Readonly<{
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  icon?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}>) {
  const titleId = useId();
  return (
    <Dialog open={open} onClose={onCancel} aria-labelledby={titleId}
      slotProps={{ paper: { sx: { width: 420, maxWidth: "calc(100vw - 32px)", borderRadius: "20px", backgroundImage: "none", boxShadow: "0 30px 70px -20px rgba(15,30,54,0.5)" } } }}>
      <div className="flex items-start gap-4 px-6 pb-5 pt-6">
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] bg-[#fff0ec] text-[#d63d28] dark:bg-[#f4513b]/15 dark:text-[#ff9c8f] [&_svg]:h-5 [&_svg]:w-5">{icon ?? <TriangleAlert />}</span>
        <div className="min-w-0">
          <h2 id={titleId} className="mp-display m-0 text-[18px] font-bold text-[#0f1e36] dark:text-[#e4eaf3]">{title}</h2>
          <div className="mt-1 text-[13px] leading-5 text-[#556274] dark:text-[#a3b1c7]">{children}</div>
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-[#eef2f6] bg-[#fcfdfe] px-6 py-3.5 dark:border-[#303b4c] dark:bg-white/[0.02]">
        <AppButton variant="secondary" autoFocus onClick={onCancel}>{cancelLabel}</AppButton>
        <AppButton variant="primary" onClick={onConfirm}>{confirmLabel}</AppButton>
      </div>
    </Dialog>
  );
}
