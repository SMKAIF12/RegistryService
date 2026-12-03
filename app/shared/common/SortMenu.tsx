"use client";

import { ArrowDownWideNarrow } from "lucide-react";
import CustomSelect from "./CustomSelect";

export interface SortOption { value: string; label: string; }

/**
 * Toolbar "Sort" dropdown (same look as the AI Agents list). `defaultValue` is the option that
 * counts as "not sorted" so the button is highlighted only when the user picked something else.
 */
export default function SortMenu({ value, options, onChange, defaultValue, label = "Sort" }: {
  value: string;
  options: SortOption[];
  onChange: (value: string) => void;
  defaultValue?: string;
  label?: string;
}) {
  const baseline = defaultValue ?? options[0]?.value;
  return (
    <CustomSelect
      value={value}
      options={options.map((option) => ({ ...option }))}
      onChange={onChange}
      searchable={false}
      align="right"
      dropdownWidth={220}
      size="sm"
      renderTrigger={(isOpen, toggle) => {
        const active = isOpen || value !== baseline;
        return (
          <button type="button" aria-label={label} aria-expanded={isOpen} onClick={toggle}
            className={`inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3.5 text-[13px] font-semibold shadow-[0_1px_2px_rgba(15,30,54,0.04)] transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4513b] ${
              active ? "border-[#f4513b]/40 bg-[#fff0ec] text-[#f4513b] hover:bg-[#ffe5df] dark:bg-[#f4513b]/15 dark:text-[#ff9c8f] dark:hover:bg-[#f4513b]/25" : "border-[#dce4ef] bg-white text-[#1e293b] hover:bg-[#f7f9fc] dark:border-[#3a4658] dark:bg-transparent dark:text-[#e4eaf3]"
            }`}>
            <ArrowDownWideNarrow size={14} className={active ? "text-[#f4513b]" : "text-slate-500"} aria-hidden="true" />
            {label}
          </button>
        );
      }}
    />
  );
}
