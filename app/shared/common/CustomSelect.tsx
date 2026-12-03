'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Search, ChevronDown, Check, Loader, LucideIcon } from 'lucide-react';
import { useTheme } from '@mui/material/styles';
import styles from './CustomSelect.module.css';

export interface SelectOption {
  value: string;
  label: string;
  icon?: LucideIcon;
  description?: string;
  endElement?: React.ReactNode;
  disabled?: boolean;
}

export interface ActionItem {
  label: string;
  icon?: React.ElementType<{ size?: number; className?: string }>;
  onClick: () => void;
  variant?: 'default' | 'destructive';
}

interface CustomSelectProps {
  label?: string;
  name?: string;
  value?: string;
  options?: SelectOption[];
  onChange?: (value: string) => void;
  placeholder?: string;
  searchable?: boolean;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  loading?: boolean;
  error?: boolean;
  helperTextId?: string;
  loadingText?: string;
  size?: 'sm' | 'md';
  pyClass?: string;
  // Multi-select
  multi?: boolean;
  values?: string[];
  onMultiChange?: (values: string[]) => void;
  // Custom rendering
  renderTrigger?: (isOpen: boolean, toggle: () => void) => React.ReactNode;
  headerSlot?: React.ReactNode;
  actionItems?: ActionItem[];
  // Positioning
  align?: 'left' | 'right';
  dropdownWidth?: number;
  noOptionsScroll?: boolean;
  emptyMessage?: string;
  /** Keep portaled options within a parent modal's focus boundary. */
  portalContainer?: HTMLElement | null;
}

interface DropdownPosition {
  top: number;
  left: number;
  width: number;
  openUpward: boolean;
}

const CustomSelect: React.FC<CustomSelectProps> = ({
  label,
  name,
  value,
  options = [],
  onChange,
  placeholder = 'Select option',
  searchable = true,
  className = '',
  disabled = false,
  required = false,
  loading = false,
  error = false,
  helperTextId,
  loadingText = 'Loading folders...',
  size = 'md',
  multi = false,
  values = [],
  onMultiChange,
  renderTrigger,
  headerSlot,
  actionItems,
  align = 'left',
  dropdownWidth,
  noOptionsScroll = false,
  pyClass,
  emptyMessage = 'No options available',
  portalContainer,
}) => {
  const theme = useTheme();
  // The menu is portaled, so apply the same theme variables to both elements.
  const themeStyles = {
    '--select-accent': theme.palette.primary.main,
    '--select-hover': theme.palette.action.hover,
    '--select-focus-border': '#f05742',
    '--select-surface': theme.palette.background.paper,
    '--select-border': theme.palette.divider,
    '--select-text': theme.palette.text.primary,
    '--select-muted': theme.palette.text.secondary,
  } as React.CSSProperties;
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownPos, setDropdownPos] = useState<DropdownPosition>({ top: 0, left: 0, width: 0, openUpward: false });

  const selectedOption = !multi ? options.find(opt => opt.value === value) : undefined;
  const selectedOptions = multi ? options.filter(opt => values?.includes(opt.value)) : [];
  const SelectedIcon = selectedOption?.icon;

  const filteredOptions = searchable
    ? options.filter(option =>
      (option.label || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      option.description?.toLowerCase().includes(searchQuery.toLowerCase())
    )
    : options;

  const filteredOptionCount = filteredOptions.length;
  const actionItemCount = actionItems?.length ?? 0;
  const hasHeaderSlot = Boolean(headerSlot);

  const updatePosition = useCallback(() => {
    if (!wrapperRef.current) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    const resolvedWidth = dropdownWidth ?? rect.width;

    const actualDropdownHeight = dropdownRef.current?.offsetHeight;
    const estimatedHeight = Math.min(
      (hasHeaderSlot ? 80 : 0) +
      filteredOptionCount * 48 +
      (searchable ? 56 : 0) +
      (actionItemCount * 48),
      400
    );
    const dropdownHeight = actualDropdownHeight || estimatedHeight;

    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const openUpward = spaceBelow < dropdownHeight && rect.top > dropdownHeight;

    const initialLeft = align === 'right'
      ? rect.right - resolvedWidth
      : rect.left;

    const viewportLeft = 8;
    const viewportRight = window.innerWidth - 8;
    const clampedLeft = Math.min(
      Math.max(initialLeft, viewportLeft),
      Math.max(viewportRight - resolvedWidth, viewportLeft)
    );

    setDropdownPos({
      top: openUpward ? rect.top - dropdownHeight - 4 : rect.bottom + 4,
      left: clampedLeft,
      width: resolvedWidth,
      openUpward,
    });
  }, [filteredOptionCount, searchable, align, dropdownWidth, hasHeaderSlot, actionItemCount]);

  useEffect(() => {
    if (isOpen && dropdownRef.current) {
      const frameId = requestAnimationFrame(() => {
        updatePosition();
      });
      return () => cancelAnimationFrame(frameId);
    }
  }, [isOpen, updatePosition]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
      setSearchQuery('');
      wrapperRef.current?.querySelector('button')?.focus();
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (
        wrapperRef.current && !wrapperRef.current.contains(event.target as Node) &&
        dropdownRef.current && !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setSearchQuery('');
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape, true);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    let lastLeft = 0;
    let animationFrameId: number;

    const checkPosition = () => {
      if (wrapperRef.current) {
        const rect = wrapperRef.current.getBoundingClientRect();
        if (rect.left !== lastLeft) {
          lastLeft = rect.left;
          updatePosition();
        }
      }
      animationFrameId = requestAnimationFrame(checkPosition);
    };

    animationFrameId = requestAnimationFrame(checkPosition);

    const handleScrollOrResize = () => updatePosition();
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen, updatePosition]);

  const handleSelect = (optionValue: string) => {
    if (multi) {
      const next = values.includes(optionValue)
        ? values.filter(v => v !== optionValue)
        : [...values, optionValue];
      onMultiChange?.(next);
      // keep open for multi-select
    } else {
      onChange?.(optionValue);
      setIsOpen(false);
      setSearchQuery('');
    }
  };

  const handleToggle = () => {
    if (disabled || loading) return;
    setIsOpen(open => !open);
  };

  const dropdownContent = isOpen && !loading && (
    <div
      ref={dropdownRef}
      className={`${styles.dropdown} border rounded-xl overflow-hidden`}
      style={{
        ...themeStyles,
        fontSize: size === 'sm' ? 13 : undefined,
        lineHeight: size === 'sm' ? '18px' : undefined,
        position: 'fixed',
        top: `${dropdownPos.top}px`,
        left: `${dropdownPos.left}px`,
        width: `${dropdownPos.width}px`,
        minWidth: `${dropdownPos.width}px`,
        zIndex: 2147483647,
        boxShadow: '0 10px 40px rgba(0, 0, 0, 0.12), 0 2px 10px rgba(0, 0, 0, 0.06)',
        animation: `dropdownSlideIn 150ms ease-out`,
        pointerEvents: 'auto',
        transform: 'none',
      }}
    >
      {/* Header Slot */}
      {headerSlot && (
        <div className="border-b border-gray-100 dark:border-gray-700">
          {headerSlot}
        </div>
      )}

      {/* Search Input - Only show if there are options */}
      {searchable && options.length > 0 && (
        <div className="p-3 border-b border-gray-100 dark:border-gray-700">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search options..."
              className={`${styles.search} w-full pl-10 pr-4 py-2 border rounded-lg ${size === 'sm' ? 'text-[13px]' : 'text-[13px]'} placeholder:text-gray-400`}
              autoFocus
            />
          </div>
        </div>
      )}

      {/* Empty State - Show when no options */}
      {options.length === 0 && (
        <div className={`${styles.muted} p-4 text-center ${size === 'sm' ? 'text-[13px]' : 'text-[13px]'}`}>
          {emptyMessage}
        </div>
      )}

      {/* Options List */}
      {options.length > 0 && (
        <div className={noOptionsScroll ? '' : 'max-h-64 overflow-y-auto'}>
          {filteredOptions.length === 0 ? (
            <div className={`${styles.muted} px-4 py-8 text-center ${size === 'sm' ? 'text-[13px]' : 'text-[13px]'}`}>
              No options found
            </div>
          ) : (
            filteredOptions.map((option) => {
              const OptionIcon = option.icon;
              const isSelected = multi ? values.includes(option.value) : option.value === value;
              const isDisabled = option.disabled || false;

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => !isDisabled && handleSelect(option.value)}
                  disabled={isDisabled}
                  data-selected={isSelected}
                  className={`${styles.option} w-full px-4 transition-colors flex items-center justify-between group/item ${
                    size === 'sm' ? 'py-2' : 'py-3'
                  } ${isDisabled
                    ? 'opacity-50 cursor-not-allowed'
                    : 'cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    {/* Checkbox for multi-select */}
                    {multi && (
                      <div data-selected={isSelected} className={`${styles.checkbox} w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-colors`}>
                        {isSelected && <Check className="w-3 h-3" />}
                      </div>
                    )}
                    {OptionIcon && (
                      <div className={`${styles.optionIcon} rounded-lg flex items-center justify-center transition-colors flex-shrink-0 ${
                        size === 'sm' ? 'w-7 h-7' : 'w-8 h-8'
                      }`}>
                        <OptionIcon className={`transition-colors ${
                          size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'
                        }`} />
                      </div>
                    )}
                    <div className="text-left flex-1 min-w-0">
                      <span className={`${styles.optionLabel} transition-colors block ${
                        size === 'sm' ? 'text-[13px] whitespace-nowrap' : 'text-[13px] font-normal'
                      }`}>
                        {option.label}
                      </span>
                      {option.description && (
                        <span className={`${styles.muted} block mt-0.5 text-xs`}>
                          {option.description}
                        </span>
                      )}
                    </div>
                  </div>
                  {!multi && (
                    <div className="flex items-center gap-3 flex-shrink-0 ml-2">
                      {option.endElement}
                      {isSelected && (
                        <Check className={`${styles.accent} flex-shrink-0 ${
                          size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'
                        }`} />
                      )}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}

      {/* Action Items */}
      {actionItems && actionItems.length > 0 && (
        <div className={options.length > 0 ? 'border-t border-gray-100 dark:border-gray-700' : ''}>
          {actionItems.map((item, idx) => {
            const ItemIcon = item.icon;
            const isDestructive = item.variant === 'destructive';
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  item.onClick();
                  setIsOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 text-left ${size === 'sm' ? 'text-[13px]' : 'text-[13px]'} transition-colors ${
                  isDestructive
                    ? 'text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20'
                    : styles.option
                }`}
              >
                {ItemIcon && (
                  <ItemIcon
                    size={16}
                    className={isDestructive ? 'text-red-600' : undefined}
                  />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
 
  const isDisabledOrLoading = disabled || loading;

  return (
    <div ref={wrapperRef} className={`relative ${className}`} style={themeStyles}>
      {label && <span className={`${styles.label} font-medium ${size === 'sm' ? 'text-xs leading-[18px]' : 'text-[13px]'}`}>{label}{required && <span className={styles.required} aria-hidden="true"> *</span>}</span>}
      {name && (multi
        ? values.map(selectedValue => <input key={selectedValue} type="hidden" name={name} value={selectedValue} />)
        : <input type="hidden" name={name} value={value ?? ''} />)}
      {/* Default Trigger Button (used when renderTrigger is not provided) */}
      {renderTrigger ? (
        renderTrigger(isOpen, handleToggle)
      ) : (
        <button
          type="button"
          onClick={handleToggle}
          disabled={isDisabledOrLoading}
          aria-label={label}
          aria-expanded={isOpen}
          data-invalid={error || undefined}
          aria-describedby={helperTextId}
          style={size === 'sm' ? { fontSize: 12, lineHeight: '18px', minHeight: 36 } : undefined}
          className={`${styles.trigger} w-full ${size === 'sm' ? 'px-3 rounded-lg' : 'px-4 rounded-xl'} border text-left transition-all duration-200 flex items-center justify-between ${
            pyClass ? pyClass : size === 'sm' ? 'py-2' : 'py-2.5'
          } ${isDisabledOrLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <span className="flex items-center gap-2 min-w-0 flex-1">
            {loading ? (
              <Loader className={`${styles.accent} w-5 h-5 animate-spin flex-shrink-0`} />
            ) : SelectedIcon ? (
              <SelectedIcon className={`${styles.accent} flex-shrink-0 ${
                size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'
              }`} />
            ) : null}
            <span
              className={`${
                size === 'sm' ? ' text-[13px] leading-[18px] truncate animate-in fade-in duration-200' : ' text-[13px] animate-in fade-in duration-200'
              } ${loading ? `${styles.accent} font-medium` : (multi ? selectedOptions.length > 0 : !!selectedOption) ? 'font-normal' : styles.muted}`}
            >
              {loading ? (
                loadingText
              ) : multi ? (
                selectedOptions.length > 0 
                  ? selectedOptions.map(o => o.label).join(', ') 
                  : placeholder
              ) : (
                selectedOption?.label || placeholder
              )}
            </span>
          </span>
          <ChevronDown
            className={`w-4 h-4 text-gray-400 transition-transform duration-200 flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>
      )}

      {typeof document !== 'undefined' && dropdownContent
        ? createPortal(dropdownContent, portalContainer ?? document.body)
        : null}

      <style>{`
        @keyframes dropdownSlideIn {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default CustomSelect;
