"use client";

import { useId } from "react";
import { Autocomplete, Popover, TextField } from "@mui/material";
import { Check, SlidersHorizontal, X } from "lucide-react";
import { FIELD_SX } from "@/app/constants";
import { AppButton } from "./ActionButton";

/** "chips" suits a handful of options, "multi-select" a long searchable list. */
export type FilterType = "multi-select" | "chips" | "date-range" | "select";

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterConfig {
  id: string;
  label: string;
  type: FilterType;
  /** Plain strings are used as both value and label; pass { value, label } when they differ. */
  options?: Array<string | FilterOption>;
  value: any;
  onChange: (value: any) => void;
}

/** Smaller than the form fields, so the panel stays compact. */
const COMPACT_FIELD_SX = {
  ...FIELD_SX,
  "& .MuiOutlinedInput-root.MuiInputBase-root": { minHeight: 32, height: 32, borderRadius: "8px", fontSize: "12px", py: 0 },
  "& .MuiInputBase-input.MuiInputBase-input": { py: 0, fontSize: "12px" },
};

interface FilterPanelProps {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  filters: FilterConfig[];
  activeCount: number;
  onClear?: () => void;
  /** Filters wait for Apply when set. Otherwise each choice takes effect at once. */
  onApply?: () => void;
  /** Number of matching rows, shown on the button when choices take effect at once. */
  resultCount?: number;
}

const hasDates = (filter: FilterConfig) => Boolean(filter.value?.start || filter.value?.end);

const toOptions = (filter: FilterConfig): FilterOption[] =>
  (filter.options ?? []).map((option) => (typeof option === "string" ? { value: option, label: option } : option));

function Chips({ filter, options }: Readonly<{ filter: FilterConfig; options: FilterOption[] }>) {
  const selected: string[] = filter.value ?? [];
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(({ value, label }) => {
        const on = selected.includes(value);
        return (
          <button key={value} type="button" aria-pressed={on}
            onClick={() => filter.onChange(on ? selected.filter((item) => item !== value) : [...selected, value])}
            className={`inline-flex h-[26px] cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4513b] ${on
              ? "border-[#f0a597] bg-[#fff0ec] text-[#c8341f] dark:border-[#f4513b]/50 dark:bg-[#f4513b]/15 dark:text-[#ff9c8f]"
              : "border-[#dce4ef] bg-white text-[#475569] hover:border-[#aebbcc] hover:bg-[#f8fafc] dark:border-[#3a4658] dark:bg-transparent dark:text-[#cbd5e1] dark:hover:bg-white/5"}`}>
            {on && <Check size={11} strokeWidth={2.8} aria-hidden="true" />}
            {label}
          </button>
        );
      })}
    </div>
  );
}

function MultiSelect({ filter, options }: Readonly<{ filter: FilterConfig; options: FilterOption[] }>) {
  const selected: string[] = filter.value ?? [];
  const labelFor = (value: string) => options.find((option) => option.value === value)?.label ?? value;
  return (
    <Autocomplete
      multiple
      disableCloseOnSelect
      size="small"
      // A saved choice stays listed even when it is not in the loaded options.
      options={[...options.map((option) => option.value), ...selected.filter((value) => !options.some((option) => option.value === value))]}
      value={selected}
      getOptionLabel={labelFor}
      onChange={(_event, next) => filter.onChange(next)}
      noOptionsText="No matches"
      renderValue={(values) => (
        <span className="ml-1.5 flex min-w-0 max-w-[65%] items-center gap-1 text-[12px]">
          <span className="truncate">{labelFor(values[0])}</span>
          {values.length > 1 && <span className="shrink-0 rounded-full bg-[#fff0ec] px-1.5 text-[11px] font-semibold text-[#c8341f] dark:bg-[#f4513b]/15 dark:text-[#ff9c8f]">+{values.length - 1}</span>}
        </span>
      )}
      renderOption={({ key, ...props }, option, { selected: on }) => (
        <li key={key} {...props}>
          <span aria-hidden="true" className={`grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border ${on ? "border-[#d63d28] bg-[#d63d28] text-white" : "border-[#cbd5e1] text-transparent dark:border-[#475569]"}`}>
            <Check size={12} strokeWidth={3} />
          </span>
          <span className="min-w-0 flex-1 break-words text-[12px] leading-4">{labelFor(option)}</span>
        </li>
      )}
      renderInput={(params) => (
        <TextField {...params} placeholder={selected.length ? "" : "Any"}
          slotProps={{ htmlInput: { ...params.inputProps, "aria-label": filter.label } }}
          sx={{ ...COMPACT_FIELD_SX, "& .MuiAutocomplete-inputRoot.MuiAutocomplete-inputRoot": { flexWrap: "nowrap" }, "& .MuiAutocomplete-input.MuiAutocomplete-input": { py: 0, px: "6px", minWidth: 20 } }} />
      )}
    />
  );
}

function DateRange({ filter }: Readonly<{ filter: FilterConfig }>) {
  const field = (key: "start" | "end", name: string) => (
    <TextField type="date" size="small" value={filter.value?.[key] || ""}
      onChange={(event) => filter.onChange({ ...filter.value, [key]: event.target.value })}
      slotProps={{ htmlInput: {
        "aria-label": name,
        ...(key === "start" && filter.value?.end ? { max: filter.value.end } : {}),
        ...(key === "end" && filter.value?.start ? { min: filter.value.start } : {}),
      } }}
      sx={{ ...COMPACT_FIELD_SX, flex: 1, minWidth: 0, "& .MuiInputBase-input.MuiInputBase-input": { py: 0, px: "8px", fontSize: "12px" }, "& input::-webkit-calendar-picker-indicator": { ml: 0 } }} />
  );
  return (
    <div className="flex items-center gap-1.5">
      {field("start", "Start Date")}
      <span aria-hidden="true" className="text-[12px] text-[#64748b] dark:text-[#8b98ad]">to</span>
      {field("end", "End Date")}
    </div>
  );
}

/** Filters dropdown of the list toolbars. */
export default function FilterPanel({ anchorEl, onClose, filters, activeCount, onClear, onApply, resultCount }: Readonly<FilterPanelProps>) {
  const titleId = useId();
  // Stays below its button; the filters scroll inside when the window is short.
  const maxHeight = anchorEl ? `max(240px, calc(100dvh - ${Math.round(anchorEl.getBoundingClientRect().bottom) + 24}px))` : undefined;
  const applyText = onApply ? "Apply" : resultCount === undefined ? "Done" : `Show ${resultCount} ${resultCount === 1 ? "result" : "results"}`;

  return (
    <Popover
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      transformOrigin={{ vertical: "top", horizontal: "left" }}
      slotProps={{ paper: {
        role: "dialog",
        "aria-labelledby": titleId,
        sx: {
          mt: 1, width: 380, maxWidth: "calc(100vw - 32px)", maxHeight, display: "flex", flexDirection: "column", overflow: "hidden",
          borderRadius: "12px", border: "1px solid", borderColor: "divider", backgroundImage: "none",
          boxShadow: "0 24px 48px -18px rgba(15,30,54,0.3)",
        },
      } }}
    >
      <header className="flex shrink-0 items-center gap-2.5 border-b border-[#eef2f6] px-3.5 py-2 dark:border-[#303b4c]">
        <SlidersHorizontal size={14} className="text-[#f4513b]" aria-hidden="true" />
        <h2 id={titleId} className="mp-display m-0 text-[13px] font-bold text-[#0f1e36] dark:text-[#e4eaf3]">Filters</h2>
        {activeCount > 0 && (
          <span className="rounded-full bg-[#fff0ec] px-1.5 py-px text-[11px] font-semibold text-[#c8341f] dark:bg-[#f4513b]/15 dark:text-[#ff9c8f]">{activeCount} active</span>
        )}
        <button type="button" aria-label="Close filters" onClick={onClose}
          className="ml-auto grid h-6 w-6 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-[#64748b] hover:bg-[#f1f5f9] focus-visible:outline-2 focus-visible:outline-[#f4513b] dark:text-[#a3b1c7] dark:hover:bg-white/10">
          <X size={14} aria-hidden="true" />
        </button>
      </header>

      <div className="grid min-h-0 gap-2.5 overflow-y-auto px-3.5 py-3">
        {filters.map((filter) => {
          const options = toOptions(filter);
          const body = filter.type === "chips" ? <Chips filter={filter} options={options} />
            : filter.type === "multi-select" ? <MultiSelect filter={filter} options={options} />
            : filter.type === "date-range" ? <DateRange filter={filter} /> : null;
          return body && (
            <div key={filter.id} role="group" aria-label={filter.label} className="grid grid-cols-[84px_minmax(0,1fr)] items-start gap-2.5">
              <span className={`flex items-center gap-1 text-[12px] font-medium text-[#475569] dark:text-[#cbd5e1] ${filter.type === "chips" ? "min-h-[26px]" : "min-h-8"}`}>
                <span className="min-w-0 break-words leading-4">{filter.label}</span>
                {filter.type === "date-range" && hasDates(filter) && (
                  <button type="button" aria-label={`Clear ${filter.label}`} title={`Clear ${filter.label}`} onClick={() => filter.onChange({ start: "", end: "" })}
                    className="grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded border-0 bg-transparent p-0 text-[#c8341f] hover:bg-[#fff0ec] focus-visible:outline-2 focus-visible:outline-[#f4513b] dark:text-[#ff9c8f] dark:hover:bg-[#f4513b]/15"><X size={12} aria-hidden="true" /></button>
                )}
              </span>
              <div className="min-w-0">{body}</div>
            </div>
          );
        })}
      </div>

      <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-[#eef2f6] bg-[#fcfdfe] px-3.5 py-2 dark:border-[#303b4c] dark:bg-[#151a20]">
        <AppButton variant="secondary" size="sm" disabled={activeCount === 0} onClick={() => { onClear?.(); if (onApply) onClose(); }}>Clear Filters</AppButton>
        <AppButton variant="primary" size="sm" onClick={() => { onApply?.(); onClose(); }}>{applyText}</AppButton>
      </footer>
    </Popover>
  );
}
