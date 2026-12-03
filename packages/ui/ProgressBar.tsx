import React from 'react';
import { cn } from './cn';

export interface ProgressBarProps {
  completed: number;
  total: number;
  brandColor?: string;
  showLabel?: boolean;
  className?: string;
}

export function ProgressBar({
  completed,
  total,
  brandColor,
  showLabel = true,
  className,
}: ProgressBarProps) {
  const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;

  return (
    <div className={cn('w-full', className)}>
      {showLabel && (
        <div className="mb-1.5 flex items-center justify-between text-xs text-slate-600">
          <span className="font-medium font-mono tabular-nums">
            {completed} of {total} complete
          </span>
          <span className="font-mono tabular-nums text-slate-500">{pct}%</span>
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={completed}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label={`${completed} of ${total} complete`}
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80"
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${pct}%`,
            backgroundColor: brandColor || '#1E3A5F',
          }}
        />
      </div>
    </div>
  );
}
