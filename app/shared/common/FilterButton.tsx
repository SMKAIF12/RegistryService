"use client";
import React from "react";
import { Filter } from "lucide-react";

interface FilterButtonProps {
  open?: boolean;
  count?: number;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  label?: string;
}

export default function FilterButton({
  open = false,
  count = 0,
  onClick,
  label = "Filters",
}: FilterButtonProps) {
  const isActive = open || count > 0;
  return (
    <button
      type="button"
      className={`inline-flex h-9 items-center gap-1.5 px-3.5 text-[13px] font-semibold rounded-[10px] border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4513b] shadow-[0_1px_2px_0_rgba(0,0,0,0.04)] cursor-pointer ${
        isActive
          ? "bg-[#fff0ec] text-[#f4513b] border-[#f4513b]/40 hover:bg-[#ffe5df] dark:bg-[#f4513b]/15 dark:text-[#ff9c8f] dark:hover:bg-[#f4513b]/25"
          : "bg-white text-[#1e293b] border-[#dce4ef] hover:bg-[#f7f9fc] dark:bg-transparent dark:border-[#3a4658] dark:text-[#e4eaf3]"
      }`}
      onClick={onClick}
      aria-label="Toggle filters"
      aria-pressed={isActive}
    >
      <Filter
        size={14}
        className={isActive ? "text-[#f4513b]" : "text-slate-500"}
      />
      <span>{label}</span>
      {count > 0 && (
        <span className="w-4 h-4 rounded-full bg-[#f4513b] text-white text-[11px] font-bold flex items-center justify-center leading-none">
          {count}
        </span>
      )}
    </button>
  );
}
