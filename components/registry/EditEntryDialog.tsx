"use client";

import { useState } from "react";
import { TextField } from "@mui/material";
import FieldLabel from "@/app/shared/common/FieldLabel";
import { ActionDialog } from "./ui";

/** PATCH /entries/{entryId}: the descriptive fields of any entry (agent or component). Versions are not changed. */
export function EditEntryDialog({ open, entry, kindLabel, busy, onCancel, onSave }: { open: boolean; kindLabel: string; entry: { displayName?: string; description?: string; owner?: string; labels?: string[]; revision: number }; busy: boolean; onCancel: () => void; onSave: (body: { expectedRevision: number; displayName: string; description: string; owner: string; labels: string[] }) => void }) {
  const [form, setForm] = useState({ displayName: "", description: "", owner: "", labels: "" });
  return (
    <ActionDialog open={open} title={`Edit ${kindLabel} details`} description={<>PATCH /entries/{"{entryId}"} with expectedRevision {entry.revision}. Versions are not changed.</>} confirmLabel="Save" busy={busy}
      onCancel={onCancel} onConfirm={() => onSave({ expectedRevision: entry.revision, displayName: form.displayName, description: form.description, owner: form.owner, labels: form.labels.split(",").map((item) => item.trim()).filter(Boolean) })}>
      <EditFields entry={entry} open={open} onChange={setForm} />
    </ActionDialog>
  );
}

function EditFields({ entry, open, onChange }: { entry: { displayName?: string; description?: string; owner?: string; labels?: string[] }; open: boolean; onChange: (form: { displayName: string; description: string; owner: string; labels: string }) => void }) {
  const [form, setForm] = useState({ displayName: entry.displayName ?? "", description: entry.description ?? "", owner: entry.owner ?? "", labels: (entry.labels ?? []).join(", ") });
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) { const next = { displayName: entry.displayName ?? "", description: entry.description ?? "", owner: entry.owner ?? "", labels: (entry.labels ?? []).join(", ") }; setForm(next); onChange(next); }
  }
  const update = (key: keyof typeof form, value: string) => { const next = { ...form, [key]: value }; setForm(next); onChange(next); };
  return (
    <div className="grid gap-3">
      <div><FieldLabel htmlFor="e-display">Display name</FieldLabel><TextField id="e-display" fullWidth value={form.displayName} onChange={(event) => update("displayName", event.target.value)} /></div>
      <div><FieldLabel htmlFor="e-desc">Description</FieldLabel><TextField id="e-desc" fullWidth multiline minRows={2} value={form.description} onChange={(event) => update("description", event.target.value)} /></div>
      <div><FieldLabel htmlFor="e-owner">Owner</FieldLabel><TextField id="e-owner" fullWidth value={form.owner} onChange={(event) => update("owner", event.target.value)} /></div>
      <div><FieldLabel htmlFor="e-labels" help="Comma separated. key or key=value, lower case.">Labels</FieldLabel><TextField id="e-labels" fullWidth value={form.labels} onChange={(event) => update("labels", event.target.value.toLowerCase())} /></div>
    </div>
  );
}
