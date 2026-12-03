import React from 'react';
import { Button } from './Button';
import { cn } from './cn';

export interface EmptyStateProps {
  title: string;
  description: string;
  ctaLabel?: string;
  onCtaClick?: () => void;
  secondaryAction?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  ctaLabel,
  onCtaClick,
  secondaryAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center',
        className
      )}
    >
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
  );
}
