"use client";

import { Dialog } from "@mui/material";
import { CircleCheck, CircleSlash } from "lucide-react";
import { AppButton } from "@/app/shared/common/ActionButton";

/**
 * Header button for a detail view: "Activate" when the record is off, otherwise "Deactivate"
 * (or another word, such as "Suspend" for deployments).
 */
export function StatusActionButton({ active, busy = false, onClick, offLabel = "Deactivate" }: Readonly<{
  active: boolean;
  busy?: boolean;
  onClick: () => void;
  /** Word for turning it off. */
  offLabel?: string;
}>) {
  return active ? (
    <AppButton variant="danger" loading={busy} icon={<CircleSlash size={14} aria-hidden="true" />} onClick={onClick}>{offLabel}</AppButton>
  ) : (
    <AppButton variant="secondary" loading={busy} icon={<CircleCheck size={14} aria-hidden="true" />} onClick={onClick}>Activate</AppButton>
  );
}

/** Confirms activating or deactivating a record (client, partner, resource, bot, ...). */
export default function StatusChangeDialog({ name, activate, busy, onCancel, onConfirm, entity = "client", note = "Its configuration and products are kept", offLabel = "Deactivate", offState = "inactive" }: Readonly<{
  name: string;
  /** What is being changed, e.g. "partner". */
  entity?: string;
  /** What stays unchanged, shown before "and you can ... again at any time". */
  note?: string;
  activate: boolean;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  /** Word for turning it off, e.g. "Suspend". */
  offLabel?: string;
  /** What it becomes when turned off, e.g. "suspended". */
  offState?: string;
}>) {
  const verb = activate ? "Activate" : offLabel;
  return (
    <Dialog open onClose={() => { if (!busy) onCancel(); }} aria-labelledby="status-change-title"
      slotProps={{ paper: { sx: { width: 440, maxWidth: "calc(100vw - 32px)", borderRadius: "20px", backgroundImage: "none", boxShadow: "0 30px 70px -20px rgba(15,30,54,0.5)" } } }}>
      <div className="flex items-start gap-4 px-6 pb-5 pt-6">
        <span aria-hidden="true" className={`grid h-11 w-11 shrink-0 place-items-center rounded-[13px] text-white ${activate ? "bg-gradient-to-br from-[#54c09a] to-[#278a7f]" : "bg-gradient-to-br from-[#ff8a70] to-[#d63d28]"}`}>
          {activate ? <CircleCheck size={20} /> : <CircleSlash size={20} />}
        </span>
        <div className="min-w-0">
          <h2 id="status-change-title" className="mp-display m-0 text-[18px] font-bold text-[#0f1e36] dark:text-[#e4eaf3]">{verb} {entity}?</h2>
          <p className="m-0 mt-1 text-[13px] leading-5 text-[#556274] dark:text-[#a3b1c7]">
            <b className="text-[#0f1e36] dark:text-[#e4eaf3]">{name}</b> will be marked {activate ? "active" : offState}. {note}, and you can {activate ? offLabel.toLowerCase() : "activate"} it again at any time.
          </p>
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-[#eef2f6] bg-[#fcfdfe] px-6 py-4 dark:border-[#303b4c] dark:bg-white/[0.02]">
        <AppButton variant="secondary" disabled={busy} onClick={onCancel}>Cancel</AppButton>
        <AppButton variant="primary" loading={busy} onClick={onConfirm}>
          {busy ? "Saving..." : verb}
        </AppButton>
      </div>
    </Dialog>
  );
}
