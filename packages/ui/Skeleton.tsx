import React from 'react';
import { cn } from './cn';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-slate-200/80', className)}
    />
  );
}

export function StatCardSkeleton() {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <Skeleton className="h-4 w-32" />
      <div className="mt-3 flex items-baseline justify-between">
        <Skeleton className="h-9 w-16" />
        <Skeleton className="h-4 w-20" />
      </div>
      <Skeleton className="mt-2.5 h-3.5 w-40" />
    </div>
  );
}

export function TableRowSkeleton({ columns = 5 }: { columns?: number }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-3.5 last:border-b-0">
      {Array.from({ length: columns }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={cn('h-4', idx === 0 ? 'w-44' : idx === columns - 1 ? 'w-20' : 'w-24')}
        />
      ))}
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
      <Skeleton className="h-5 w-44" />
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-3.5 w-full" />
    </div>
  );
}
