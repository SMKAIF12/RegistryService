import React from 'react';
import { LucideIcon } from 'lucide-react';


interface PageHeaderProps {
  title: string;
  subtitle?: string;
  Icon?: LucideIcon;
  actions?: React.ReactNode;      // Action buttons or controls on the right side
  breadcrumbs?: React.ReactNode;  // Breadcrumb elements displayed above the title
  border?: boolean;               // Adds a subtle bottom border separator
  className?: string;             // Custom style overrides
}

const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  Icon,
  actions,
  breadcrumbs,
  border = false,
  className = '',
}) => {
  return (
    <div
      className={`
        flex flex-col gap-3 lg:gap-4
        ${border ? 'pb-4 mb-4 border-b border-slate-200/60 dark:border-slate-800' : 'mb-4 lg:mb-5'}
        ${className}
      `}
    >
      {/* Optional Breadcrumb Slot */}
      {breadcrumbs && (
        <div className="w-full text-xs text-muted-foreground">
          {breadcrumbs}
        </div>
      )}

      {/* Main Content Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
        
        {/* Left Side: Icon & Title Metadata */}
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          {Icon && (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#fbd9d1] bg-gradient-to-br from-[#fff3ef] to-[#ffe3db] text-[#f4513b] shadow-[0_6px_16px_-8px_rgba(244,81,59,0.5)] dark:border-[#f4513b]/30 dark:from-[#f4513b]/15 dark:to-[#f4513b]/10 sm:h-10 sm:w-10 lg:h-11 lg:w-11">
              <Icon className="h-4.5 w-4.5 sm:h-5 sm:w-5 lg:h-5.5 lg:w-5.5" />
            </div>
          )}

          <div className="flex-1 min-w-0 space-y-0.5">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground break-words leading-snug">
              {title}
            </h1>
            {subtitle && (
              <p className="text-[13px] font-normal text-slate-500 leading-relaxed m-0 mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Right Side: Quick Page Actions */}
        {actions && (
          <div className="flex shrink-0 items-center gap-2 sm:self-center">
            {actions}
          </div>
        )}
        
      </div>
    </div>
  );
};

export default PageHeader;
