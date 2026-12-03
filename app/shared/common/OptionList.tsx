"use client";

import { useId, useState, type ReactNode } from "react";
import { Skeleton } from "@mui/material";
import { Check, CircleAlert, SearchX } from "lucide-react";
import SearchBar from "./SearchBar";

export interface ListOption {
  value: string;
  label: string;
  /** One line about the option. */
  description?: string;
  /** Short facts shown after the ID, e.g. region. */
  meta?: string;
}

interface OptionListProps {
  /** Plural noun for messages, e.g. "agents". */
  noun: string;
  /** Accessible name of the list. */
  label: string;
  value: string;
  options: ListOption[];
  onChange: (value: string) => void;
  icon: ReactNode;
  loading?: boolean;
  loadError?: string | null;
  /** What to do when there is nothing to choose from. */
  emptyHint?: string;
  error?: string;
}

/** Optional single choice shown as a searchable vertical list instead of a dropdown. */
export default function OptionList({ noun, label, value, options, onChange, icon, loading = false, loadError, emptyHint, error }: Readonly<OptionListProps>) {
  const [query, setQuery] = useState("");
  const name = useId();
  const needle = query.trim().toLowerCase();

  // A saved choice that is no longer offered must stay visible, or it would look like nothing is selected.
  const missing = Boolean(value) && !loading && !options.some((option) => option.value === value);
  const all = missing ? [{ value, label: value, description: loadError ? undefined : `Saved on this bot, but not found in the list of ${noun}.` }, ...options] : options;
  const shown = needle ? all.filter((option) => `${option.label} ${option.value} ${option.description ?? ""} ${option.meta ?? ""}`.toLowerCase().includes(needle)) : all;

  if (loading) {
    return (
      <div aria-busy="true" aria-label={`Loading ${noun}`} className="grid gap-2">
        {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} variant="rounded" height={56} sx={{ borderRadius: "10px" }} />)}
      </div>
    );
  }

  if (all.length === 0) {
    return (
      <div role={loadError ? "alert" : "status"} className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-[#dce4ef] px-6 py-10 text-center dark:border-[#303b4c]">
        <span aria-hidden="true" className="mb-1.5 grid h-10 w-10 place-items-center rounded-xl bg-[#f1f5f9] text-[#64748b] dark:bg-white/10 dark:text-[#a3b1c7] [&_svg]:h-[18px] [&_svg]:w-[18px]">{loadError ? <CircleAlert /> : icon}</span>
        <span className="text-[13px] font-medium text-[#0f1e36] dark:text-[#e4eaf3]">{loadError ?? `No ${noun} available`}</span>
        {!loadError && emptyHint && <span className="text-[12px] text-[#556274] dark:text-[#a3b1c7]">{emptyHint}</span>}
      </div>
    );
  }

  const card = (option: ListOption) => {
    const checked = value === option.value;
    return (
      <label key={option.value}
        className={`relative flex min-w-0 cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-[#f4513b] ${checked
          ? "bg-[#fff8f6] dark:bg-[#f4513b]/10"
          : "bg-white hover:bg-[#f8fafc] dark:bg-[#161b22] dark:hover:bg-white/5"}`}>
        <input type="radio" name={name} className="sr-only" checked={checked} onChange={() => onChange(option.value)}
          onClick={() => { if (checked) onChange(""); }} aria-label={option.label} />
        <span aria-hidden="true" className={`grid h-9 w-9 shrink-0 place-items-center rounded-[10px] [&_svg]:h-[17px] [&_svg]:w-[17px] ${checked ? "bg-[#fff0ec] text-[#f4513b] dark:bg-[#f4513b]/15" : "bg-[#f1f5f9] text-[#64748b] dark:bg-white/10 dark:text-[#a3b1c7]"}`}>{icon}</span>
        <span className="min-w-0 flex-1">
          <span title={option.label} className="block truncate text-[13px] font-medium leading-5 text-[#0f1e36] dark:text-[#e4eaf3]">{option.label}</span>
          {option.description && <span title={option.description} className="block truncate text-[12px] leading-[18px] text-[#556274] dark:text-[#a3b1c7]">{option.description}</span>}
          {option.value && option.value !== option.label && (
            <span title={option.value} className="block truncate text-[11px] leading-4 text-[#64748b] dark:text-[#8b98ad]">
              <span className="font-mono">{option.value}</span>{option.meta ? ` · ${option.meta}` : ""}
            </span>
          )}
        </span>
        <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${checked ? "border-[#d63d28] bg-[#d63d28] text-white" : "border-[#cbd5e1] text-transparent dark:border-[#475569]"}`}><Check size={12} strokeWidth={3} /></span>
      </label>
    );
  };

  return (
    <div>
      {loadError && (
        <p role="alert" className="m-0 mb-3 flex items-center gap-2 text-[12px] text-[#b42318] dark:text-[#ffb4ab]"><CircleAlert size={15} aria-hidden="true" /> {loadError}</p>
      )}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <SearchBar value={query} onChange={setQuery} placeholder={`Search ${noun}...`} className="min-w-0 basis-full sm:max-w-[420px] sm:basis-[300px]" />
        <span className="flex items-center gap-3">
        {value && (
          <button type="button" onClick={() => onChange("")} className="cursor-pointer rounded-md border-0 bg-transparent px-1 text-[12px] font-medium text-[#c8341f] hover:underline focus-visible:outline-2 focus-visible:outline-[#f4513b] dark:text-[#ff9c8f]">Clear selection</button>
        )}
        <span aria-live="polite" className="text-[12px] text-[#556274] dark:text-[#a3b1c7]">
          {needle ? `${shown.length} of ${all.length} ${noun}` : `${options.length} ${noun}`}
        </span>
        </span>
      </div>
      <div role="radiogroup" aria-label={label} className={`max-h-[max(240px,calc(100dvh-425px))] divide-y divide-[#eef2f6] overflow-y-auto rounded-xl border border-[#e2e8f0] dark:divide-[#303b4c] dark:border-[#303b4c] ${needle && shown.length === 0 ? "hidden" : ""}`}>
        {shown.map(card)}
      </div>
      {needle && shown.length === 0 && (
        <p className="m-0 flex flex-col items-center gap-2 py-8 text-[13px] text-[#556274] dark:text-[#a3b1c7]"><SearchX size={20} aria-hidden="true" /> No {noun} match &quot;{query.trim()}&quot;.</p>
      )}
      {error && <p role="alert" className="m-0 mt-3 text-[12px] text-[#d32f2f]">{error}</p>}
    </div>
  );
}
