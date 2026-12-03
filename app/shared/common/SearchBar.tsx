"use client";
import React from "react";
import { Search, X } from "lucide-react";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  placeholder?: string;
  className?: string;
}

export default function SearchBar({
  value,
  onChange,
  onClear,
  placeholder = "Search...",
  className = "",
}: SearchBarProps) {
  return (
    <div className={`relative flex-1 ${className}`}>
      <Search
        size={16}
        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
      />
      <input
        type="text"
        className="w-full h-9 pl-10 pr-9 text-[13px] bg-white border border-[#dce4ef] rounded-[10px] dark:bg-transparent dark:border-[#3a4658] dark:text-[#e4eaf3] focus:outline-none focus:ring-2 focus:ring-[#f4513b]/20 focus:border-[#f4513b] transition shadow-[0_1px_2px_0_rgba(0,0,0,0.04)] placeholder:text-[#7b8796] text-[#1e293b]"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={placeholder}
      />
      {value && (
        <button
          type="button"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
          onClick={() => { onClear ? onClear() : onChange(""); }}
          aria-label="Clear search"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
