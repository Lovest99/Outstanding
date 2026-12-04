import React from 'react';
import { FolderOpen } from 'lucide-react';
import { Button } from './Button';
import { cn } from './cn';

export interface EmptyStateProps {
  title: string;
  description: string;
  ctaLabel?: string;
  onCtaClick?: () => void;
  secondaryAction?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  ctaLabel,
  onCtaClick,
  secondaryAction,
  icon,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border border-slate-200/90 bg-white px-6 py-12 sm:py-14 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]',
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-dot-subtle opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_72%)]"
      />
      <div className="relative z-10 flex flex-col items-center">
        <div
          aria-hidden="true"
          className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200/90 bg-slate-50 text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
        >
          {icon ?? <FolderOpen className="h-5 w-5" />}
        </div>
        <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
        <p className="mt-2 mx-auto max-w-md text-base sm:text-sm text-slate-600 leading-relaxed">
          {description}
        </p>
        {(ctaLabel || secondaryAction) && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {ctaLabel && onCtaClick && (
              <Button variant="primary" onClick={onCtaClick}>
                {ctaLabel}
              </Button>
            )}
            {secondaryAction}
          </div>
        )}
      </div>
    </div>
  );
}
