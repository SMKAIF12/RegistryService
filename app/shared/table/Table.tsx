import React, { useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Box,
  Select,
  MenuItem,
  Pagination,
  useMediaQuery,
  useTheme,
  Typography,
  Skeleton,
  LinearProgress,
} from "@mui/material";
import { PenLine, SearchX, Trash2 } from "lucide-react";
import { CORAL } from "@/app/constants";
import { IconAction } from "@/app/shared/common/ActionButton";

import { SortHeader, ariaSort, type SortDirection, type SortHandler, type SortType } from "@/app/shared/common/sorting";

export type { SortDirection, SortHandler };

export interface TableColumn<T> {
  id: string;
  label: string;
  sortable?: boolean;
  /** How the column sorts; only changes the wording of the Sort button. */
  sortType?: SortType;
  maxWidth?: number | string;
  minWidth?: number | string;
  width?: number | string;
  disableTooltip?: boolean;
  renderCell?: (
    row: T,
    highlight: (value: string | undefined | null) => React.ReactNode
  ) => React.ReactNode;
}

export type HighlightFn = (value: string | undefined | null) => React.ReactNode;

export interface DynamicTableProps<T> {
  rows: Readonly<T[]>;
  columns: TableColumn<T>[];
  idField: keyof T;
  searchTerm?: string;
  onEdit?: (id: string) => void;
  onDelete?: (id: string, anchorEl: HTMLElement) => void;
  onRowClick?: (row: T) => void;
  deletingId?: string | null;
  sortField?: string | null;
  sortDirection?: SortDirection;
  onSort?: SortHandler;
  emptyMessage?: string;
  /** Replaces the default empty message (e.g. with a "Clear filters" action). */
  emptyState?: React.ReactNode;
  showActions?: boolean;
  isLoading?: boolean;
  /** Extra per-row actions rendered before Edit/Delete (IconAction elements). */
  renderRowActions?: (row: T) => React.ReactNode;

  // Pagination Props
  page?: number;
  rowsPerPage?: number;
  totalRows?: number;
  totalPages?: number;
  onPageChange?: (newPage: number) => void;
  onRowsPerPageChange?: (newRowsPerPage: number) => void;
  hidePagination?: boolean;
  manualPagination?: boolean;
  rowsPerPageOptions?: number[];
}

const HEAD_CELL_SX = {
  px: 2.25,
  py: 1.5,
  fontSize: "12px",
  lineHeight: 1.3,
  fontWeight: 600,
  borderBottom: "1px solid",
  borderColor: "var(--mp-line, #e2e8f0)",
  whiteSpace: "nowrap" as const,
  verticalAlign: "middle" as const,
};

export default function DynamicTable<T extends Record<string, any>>({
  rows,
  columns,
  idField,
  searchTerm = "",
  onEdit,
  onDelete,
  onRowClick,
  deletingId,
  sortField,
  sortDirection = "asc",
  onSort,
  emptyMessage = "No records found.",
  emptyState,
  showActions = true,
  isLoading = false,
  renderRowActions,
  page = 0,
  rowsPerPage = 10,
  totalRows = 0,
  totalPages = 1,
  onPageChange,
  onRowsPerPageChange,
  hidePagination = false,
  manualPagination = false,
  rowsPerPageOptions = [10, 25, 50],
}: Readonly<DynamicTableProps<T>>) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const dark = theme.palette.mode === "dark";

  const paginatedRows = useMemo(() => {
    if (manualPagination) return rows;
    const start = page * rowsPerPage;
    return rows.slice(start, start + rowsPerPage);
  }, [rows, page, rowsPerPage, manualPagination]);

  const renderHighlightedText: HighlightFn = (value) => {
    const text = value != null ? String(value) : "";
    const query = (searchTerm || "").trim();
    if (!query || !text) return text;

    const tokens = query
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (tokens.length === 0) return text;

    const matcher = new RegExp(`(${tokens.join("|")})`, "ig");
    const parts = text.split(matcher);
    return parts.map((part, index) => {
      const isMatch = new RegExp(`^(${tokens.join("|")})$`, "i").test(part);
      if (isMatch) {
        return (
          <Box key={`${part}-${index}`} component="mark"
            sx={{ backgroundColor: dark ? "rgba(255,213,79,0.28)" : "#fff3b0", color: "inherit", borderRadius: "3px", px: 0.25 }}>
            {part}
          </Box>
        );
      }
      return <React.Fragment key={`${part}-${index}`}>{part}</React.Fragment>;
    });
  };

  const fromRow = totalRows === 0 ? 0 : page * rowsPerPage + 1;
  const toRow = Math.min(totalRows, (page + 1) * rowsPerPage);
  const hasRowActions = showActions && Boolean(onEdit || onDelete || renderRowActions);

  const rowActions = (row: T) => {
    const rowId = String(row[idField]);
    return (
      <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }} onClick={(e) => e.stopPropagation()}>
        {renderRowActions?.(row)}
        {onEdit && (
          <IconAction label="Edit" icon={<PenLine strokeWidth={2.1} />} onClick={() => onEdit(rowId)} />
        )}
        {onDelete && (
          // Delete stays disabled in list views, as before this redesign.
          <IconAction label="Delete" tone="danger" icon={<Trash2 />} disabled loading={deletingId === rowId}
            onClick={(e) => onDelete(rowId, e.currentTarget)} />
        )}
      </Box>
    );
  };

  const defaultEmpty = (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1, py: 7, px: 2, textAlign: "center" }}>
      <Box sx={{ display: "grid", placeItems: "center", width: 44, height: 44, borderRadius: "12px", bgcolor: dark ? "#1b222c" : "#f7f9fc", color: dark ? "#a3b1c7" : "#64748b", mb: 0.5 }}>
        <SearchX size={20} aria-hidden="true" />
      </Box>
      <Typography sx={{ fontSize: 13, fontWeight: 600, color: "text.primary" }}>{emptyMessage}</Typography>
      {searchTerm.trim() && (
        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>Try a different search term or clear the filters.</Typography>
      )}
    </Box>
  );

  const pagination = !hidePagination && (
    <Box sx={{
      display: "flex", alignItems: "center", flexWrap: "wrap", justifyContent: { xs: "center", md: "space-between" },
      gap: { xs: 1, md: 2 }, px: { xs: 1.5, sm: 2.5 }, py: 1.25,
      borderTop: "1px solid", borderColor: "var(--mp-line, #e2e8f0)",
    }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>Rows per page</Typography>
        <Select size="small" value={rowsPerPage} disabled={isLoading}
          inputProps={{ "aria-label": "Rows per page" }}
          onChange={(e) => onRowsPerPageChange?.(Number(e.target.value))}
          sx={{ minWidth: 64, height: 30, minHeight: 30, fontSize: 12, borderRadius: "8px", "& .MuiSelect-select": { py: 0.25, pr: 3, fontSize: 12 } }}>
          {rowsPerPageOptions.map((n) => <MenuItem key={n} value={n} sx={{ fontSize: 12 }}>{n}</MenuItem>)}
        </Select>
        <Typography sx={{ fontSize: 12, color: "text.secondary", ml: 1.5 }}>
          {fromRow}–{toRow} of {totalRows}
        </Typography>
      </Box>
      <Pagination
        page={Math.min(page + 1, Math.max(1, totalPages))}
        count={Math.max(1, totalPages)}
        disabled={isLoading}
        onChange={(_event, value) => onPageChange?.(value - 1)}
        shape="rounded"
        size="small"
        siblingCount={isMobile ? 0 : 1}
        boundaryCount={1}
        sx={{
          "& .MuiPaginationItem-root": { fontSize: 12, minWidth: 30, height: 30, borderRadius: "8px", color: "text.secondary", fontWeight: 500 },
          "& .MuiPaginationItem-root:hover": { bgcolor: dark ? "rgba(255,255,255,0.06)" : "#f1f5f9" },
          "& .MuiPaginationItem-root.Mui-selected": { backgroundColor: "#fff0ec", color: CORAL, fontWeight: 700, border: "1px solid rgba(244,81,59,0.35)", "&:hover": { backgroundColor: "#ffe5df" }, "html[data-theme-mode='dark'] &": { backgroundColor: "rgba(244,81,59,0.15)", color: "#ff9c8f", "&:hover": { backgroundColor: "rgba(244,81,59,0.25)" } } },
        }}
      />
    </Box>
  );

  const shellSx = {
    border: "1px solid",
    borderColor: dark ? "#303b4c" : "rgba(226, 232, 240, 0.95)",
    borderRadius: "16px",
    backgroundColor: "background.paper",
    boxShadow: "0 1px 2px rgba(15,30,54,0.04), 0 14px 32px -20px rgba(15,30,54,0.18)",
    overflow: "hidden",
    position: "relative" as const,
    "--mp-line": dark ? "#303b4c" : "#eef2f6",
  };

  /* ── Table view ─────────────────────────────────────────────────────── */
  return (
    <Box sx={shellSx} className={isLoading || paginatedRows.length > 0 ? "mp-floating" : undefined}>
      {isLoading && paginatedRows.length > 0 && (
        <LinearProgress sx={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 10, height: 2, backgroundColor: `${CORAL}26`, "& .MuiLinearProgress-bar": { backgroundColor: CORAL } }} />
      )}
      <TableContainer sx={{ overflowX: "auto", "&::-webkit-scrollbar": { height: 6 }, "&::-webkit-scrollbar-thumb": { backgroundColor: "rgba(148,163,184,0.35)", borderRadius: 8 } }}>
        <Table size="small" sx={{ minWidth: 720 }}>
          <TableHead>
            <TableRow sx={{ background: dark ? "#1b222c" : "linear-gradient(180deg, #fbfcfe 0%, #f5f8fb 100%)" }}>
              {columns.map((col) => {
                const { label, id, sortable } = col;
                const isActiveSort = Boolean(sortable && sortField === id);
                const canSort = Boolean(sortable && onSort && !isLoading);
                return (
                  <TableCell key={id}
                    aria-sort={ariaSort(isActiveSort, sortDirection)}
                    sx={{ ...HEAD_CELL_SX, color: isActiveSort ? CORAL : dark ? "#94a3b8" : "#5b6779", width: col.width, minWidth: col.minWidth, maxWidth: col.maxWidth }}>
                    {sortable && onSort
                      ? <SortHeader label={label} active={isActiveSort} direction={sortDirection} disabled={!canSort} onSort={() => onSort(id)} />
                      : label}
                  </TableCell>
                );
              })}
              {hasRowActions && (
                <TableCell sx={{ ...HEAD_CELL_SX, color: dark ? "#94a3b8" : "#5b6779", width: 112 }}>Actions</TableCell>
              )}
            </TableRow>
          </TableHead>

          <TableBody sx={{ opacity: isLoading && paginatedRows.length > 0 ? 0.6 : 1, pointerEvents: isLoading ? "none" : "auto", transition: "opacity 0.2s ease-in-out" }}>
            {isLoading && paginatedRows.length === 0 ? (
              Array.from(new Array(Math.min(rowsPerPage, 8))).map((_, rowIndex) => (
                <TableRow key={`skeleton-row-${rowIndex}`}>
                  {columns.map((col) => (
                    <TableCell key={`skeleton-col-${col.id}`} sx={{ px: 2, py: 1.5, borderColor: "var(--mp-line)" }}>
                      <Skeleton animation="wave" height={20} width={rowIndex % 2 ? "60%" : "80%"} sx={{ borderRadius: 1 }} />
                    </TableCell>
                  ))}
                  {hasRowActions && (
                    <TableCell sx={{ px: 2, py: 1.5, borderColor: "var(--mp-line)" }}>
                      <Box sx={{ display: "flex", gap: 0.75 }}>
                        <Skeleton variant="rounded" width={32} height={32} sx={{ borderRadius: "9px" }} />
                        <Skeleton variant="rounded" width={32} height={32} sx={{ borderRadius: "9px" }} />
                      </Box>
                    </TableCell>
                  )}
                </TableRow>
              ))
            ) : paginatedRows.length > 0 ? (
              paginatedRows.map((row, rowIndex) => {
                const rowId = String(row[idField]);
                return (
                  <TableRow
                    key={`${rowId}-${rowIndex}`}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    sx={{
                      backgroundColor: "background.paper",
                      cursor: onRowClick ? "pointer" : "default",
                      transition: "background-color 0.15s ease",
                      animation: "mp-rise 300ms cubic-bezier(0.2,0,0,1) backwards",
                      animationDelay: `${Math.min(rowIndex, 10) * 24}ms`,
                      "& td:first-of-type": { position: "relative", fontWeight: 600, color: dark ? "#e4eaf3" : "#0f1e36" },
                      "& td:first-of-type::before": { content: '""', position: "absolute", left: 0, top: 14, bottom: 14, width: 4, borderRadius: "0 4px 4px 0", backgroundColor: CORAL, opacity: 0, transform: "scaleY(0.4)", transition: "opacity .18s ease, transform .18s ease" },
                      "&:hover td:first-of-type::before": { opacity: 1, transform: "none" },
                      "&:last-child td": { borderBottom: 0 },
                      "&:hover": { backgroundColor: dark ? "rgba(244,81,59,0.07)" : "#fffaf8" },
                    }}
                  >
                    {columns.map((col) => {
                      const rawValue = String(row[col.id as keyof T] ?? "-");
                      return (
                        <TableCell key={col.id}
                          sx={{ fontSize: 13, color: dark ? "#cbd5e1" : "#334155", px: 2.25, py: 1.5, height: 56, borderColor: "var(--mp-line)", width: col.width, minWidth: col.minWidth, maxWidth: col.maxWidth || 220, verticalAlign: "middle" }}>
                          <Tooltip title={col.disableTooltip ? "" : rawValue} placement="top" arrow
                            PopperProps={{ modifiers: [{ name: "preventOverflow", enabled: true, options: { altBoundary: true } }] }}>
                            <Typography component="span" noWrap sx={{ display: "block", width: "100%", fontSize: "inherit", color: "inherit", fontVariantNumeric: "tabular-nums" }}>
                              {col.renderCell ? col.renderCell(row, renderHighlightedText) : renderHighlightedText(rawValue)}
                            </Typography>
                          </Tooltip>
                        </TableCell>
                      );
                    })}
                    {hasRowActions && (
                      <TableCell sx={{ px: 2.25, py: 1, borderColor: "var(--mp-line)" }}>{rowActions(row)}</TableCell>
                    )}
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length + (hasRowActions ? 1 : 0)} sx={{ border: 0, p: 0 }}>
                  {emptyState ?? defaultEmpty}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {pagination && (paginatedRows.length > 0 || isLoading ? <Box sx={{ ...shellSx, "& > div": { borderTop: 0 } }}>{pagination}</Box> : pagination)}
    </Box>
  );
}
