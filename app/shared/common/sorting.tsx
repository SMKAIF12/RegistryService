"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

/**
 * List sorting, the same on every page:
 * click a column header (ascending, then descending, then the default order).
 */
export type SortDirection = "asc" | "desc";
export type SortType = "text" | "date" | "number";

/** `direction` is set by the Sort button: a direction to use, or null for the default order. Headers leave it out. */
export type SortHandler = (field: string, direction?: SortDirection | null) => void;

export interface SortState<F extends string = string> { field: F | null; direction: SortDirection }


/** The sort after a header click, or after a choice in the Sort button. */
export function nextSort<F extends string>(current: SortState<F>, field: F, direction?: SortDirection | null): SortState<F> {
  if (direction === null) return { field: null, direction: "asc" };
  if (direction) return { field, direction };
  if (current.field !== field) return { field, direction: "asc" };
  return current.direction === "asc" ? { field, direction: "desc" } : { field: null, direction: "asc" };
}

/** Orders two values. Empty values always come last, whatever the direction. */
export function compareValues(a: unknown, b: unknown, direction: SortDirection, type: SortType = "text"): number {
  const read = (value: unknown): string | number | null => {
    if (value === null || value === undefined || value === "" || value === "-" || value === "—") return null;
    if (type !== "date") return typeof value === "number" ? value : String(value);
    const time = new Date(value as string).getTime();
    return isNaN(time) ? null : time;
  };
  const x = read(a);
  const y = read(b);
  if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
  const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" });
  return direction === "asc" ? order : -order;
}

export const ariaSort = (active: boolean, direction: SortDirection) => (active ? (direction === "asc" ? "ascending" as const : "descending" as const) : undefined);

/** Clickable column header. */
export function SortHeader({ label, active, direction, onSort, disabled = false }: Readonly<{
  label: string; active: boolean; direction: SortDirection; onSort: () => void; disabled?: boolean;
}>) {
  return (
    <button type="button" disabled={disabled} onClick={onSort}
      className="group/sort -mx-1 inline-flex items-center gap-1 rounded border-0 bg-transparent px-1 py-0 text-inherit [font:inherit] enabled:cursor-pointer enabled:hover:text-[#d63d28] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4513b] dark:enabled:hover:text-[#ff9c8f]">
      {label}
      {active
        ? (direction === "asc" ? <ArrowUp size={13} aria-hidden="true" /> : <ArrowDown size={13} aria-hidden="true" />)
        : <ChevronsUpDown size={13} aria-hidden="true" className="opacity-35 transition-opacity group-hover/sort:opacity-80" />}
    </button>
  );
}
