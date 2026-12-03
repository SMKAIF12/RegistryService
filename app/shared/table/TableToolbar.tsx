"use client";
import React, { useState } from "react";
import { Box } from "@mui/material";
import { Download, Plus, RefreshCw } from "lucide-react";
import SearchBar from "@/app/shared/common/SearchBar";
import FilterButton from "@/app/shared/common/FilterButton";
import FilterPanel, { type FilterConfig } from "@/app/shared/common/FilterPanel";
import { AppButton, IconAction } from "@/app/shared/common/ActionButton";

export type { FilterConfig, FilterOption, FilterType } from "@/app/shared/common/FilterPanel";

export interface TableToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  
  // Dynamic Filter Props
  filters?: FilterConfig[];
  activeFilterCount?: number;
  onClearFilters?: () => void;
  /** Called when the filter popover opens, before any edits are made. */
  onFilterPopoverOpen?: () => void;
  /** Called when the user clicks Apply; filter values only need to take effect at this point. */
  onApplyFilters?: () => void;
  /** Number of rows that match, shown in the filter panel when filters take effect at once. */
  filterResultCount?: number;

  onExportClick?: () => void;
  onRefreshClick?: () => void;
  isRefreshing?: boolean;
  
  // Primary Button Props
  primaryButtonText?: string;
  primaryButtonMobileText?: string;
  primaryButtonDisabled?: boolean; // Controls disabled state while keeping it visible
  primaryButtonDisabledTooltip?: string; // Tooltip shown while the button is disabled
  onPrimaryButtonClick?: () => void;
  
  // Custom injections (like dropdowns before the button)
  children?: React.ReactNode;
  /** Rendered before the search box (e.g. a client selector). */
  leading?: React.ReactNode;
  /** Sort control rendered after the filter button. */
  sortControl?: React.ReactNode;
}

export default function TableToolbar({
  search,
  onSearchChange,
  searchPlaceholder = "Search...",
  filters = [],
  activeFilterCount = 0,
  onClearFilters,
  onFilterPopoverOpen,
  onApplyFilters,
  filterResultCount,
  onExportClick,
  onRefreshClick,
  isRefreshing = false,
  primaryButtonText,
  primaryButtonMobileText = "Add",
  primaryButtonDisabled = false,
  primaryButtonDisabledTooltip,
  onPrimaryButtonClick,
  children,
  leading,
  sortControl,
}: Readonly<TableToolbarProps>) {
  // Toolbar manages its own Popover open/close state
  const [filterAnchorEl, setFilterAnchorEl] = useState<HTMLElement | null>(null);

  const hasFilters = filters.length > 0;

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        mb: 2,
        flexWrap: "wrap",
      }}
    >
      {/* Leading injections (e.g. a client selector) */}
      {leading && <div className="min-w-0 max-sm:w-full">{leading}</div>}

      {/* Search */}
      <SearchBar
        value={search}
        onChange={onSearchChange}
        placeholder={searchPlaceholder}
        className="min-w-0 basis-full sm:basis-[300px] sm:max-w-[420px]"
      />

      {/* Filter Button */}
      {hasFilters && (
        <FilterButton
          open={Boolean(filterAnchorEl)}
          count={activeFilterCount}
          onClick={(e) => {
            onFilterPopoverOpen?.();
            setFilterAnchorEl(e.currentTarget);
          }}
        />
      )}

      {sortControl}

      <FilterPanel anchorEl={filterAnchorEl} onClose={() => setFilterAnchorEl(null)} filters={filters} activeCount={activeFilterCount}
        onClear={onClearFilters} onApply={onApplyFilters} resultCount={filterResultCount} />

      {/* Spacer */}
      <Box sx={{ flex: 1, display: { xs: "none", sm: "block" } }} />

      {/* Children injection (Dropdowns, specific UI, etc.) */}
      {children}

      {/* Export */}
      {onExportClick && (
        <IconAction label="Export" className="!h-9 !w-9" icon={<Download />} onClick={onExportClick} />
      )}

      {/* Refresh */}
      {onRefreshClick && (
        <IconAction label="Refresh" className="!h-9 !w-9" disabled={isRefreshing}
          icon={<RefreshCw className={isRefreshing ? "animate-spin" : ""} />} onClick={onRefreshClick} />
      )}

      {/* Primary Action Button */}
      {primaryButtonText && (
        <AppButton
          variant="primary"
          data-tour="create"
          icon={<Plus size={15} aria-hidden="true" />}
          onClick={onPrimaryButtonClick}
          disabled={primaryButtonDisabled || !onPrimaryButtonClick}
          tooltip={primaryButtonDisabled && primaryButtonDisabledTooltip ? primaryButtonDisabledTooltip : undefined}
          className="max-sm:w-full"
        >
          <span className="hidden sm:inline">{primaryButtonText}</span>
          <span className="sm:hidden">{primaryButtonMobileText}</span>
        </AppButton>
      )}
    </Box>
  );
}
