import React from 'react';
import { ArrowUpRight, TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from './cn';

export interface StatCardProps {
  label: string;
  value: number | string;
  trend?: string;
  trendTone?: 'positive' | 'negative' | 'neutral';
  detail?: string;
  interactive?: boolean;
  className?: string;
}

export function StatCard({
  label,
  value,
  trend,
  trendTone = 'neutral',
  detail,
  interactive = false,
  className,
}: StatCardProps) {
  const trendColor =
    trendTone === 'positive'
      ? 'text-emerald-700'
      : trendTone === 'negative'
      ? 'text-red-700'
      : 'text-slate-600';

  return (
    <div
      className={cn(
        'group rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-[border-color,box-shadow,background-color] duration-150',
        interactive && 'hover:border-slate-300 hover:shadow-[0_4px_12px_rgba(15,23,42,0.05)]',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        {interactive && (
          <ArrowUpRight
            className="h-4 w-4 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#1E3A5F]"
            aria-hidden="true"
          />
        )}
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-3">
        <p className="text-3xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
          {value}
        </p>
        {trend && (
          <span
            className={cn(
              'inline-flex items-center gap-1 text-xs font-medium font-mono tabular-nums whitespace-nowrap',
              trendColor
            )}
          >
            {trendTone === 'positive' && <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />}
            {trendTone === 'negative' && <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />}
            {trend}
          </span>
        )}
      </div>

      {detail && (
        <p className="mt-2 text-xs text-slate-500 leading-relaxed">{detail}</p>
      )}
    </div>
  );
}
