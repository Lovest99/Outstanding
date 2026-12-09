import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ReportsData } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import { formatCurrency } from '@/packages/core/utils/date';
import { useOrg } from '@/src/context/OrgContext';
import {
  Button,
  EmptyState,
  ProgressBar,
  Skeleton,
  StatCard,
  StatCardSkeleton,
  TableRowSkeleton,
  useToast,
} from '@/packages/ui';

interface TurnaroundTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: {
      client_name: string;
      avg_days_to_complete: number;
      completed_count: number;
    };
  }>;
}

function TurnaroundTooltip({ active, payload }: TurnaroundTooltipProps) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-[0_8px_24px_rgba(15,23,42,0.10)] text-xs space-y-1">
      <p className="font-semibold text-slate-900">{row.client_name}</p>
      <div className="flex items-center justify-between gap-4 text-slate-600">
        <span>Avg turnaround</span>
        <span className="font-mono tabular-nums font-semibold text-[#1E3A5F]">
          {row.avg_days_to_complete} days
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-slate-500">
        <span>Approved items</span>
        <span className="font-mono tabular-nums">{row.completed_count}</span>
      </div>
    </div>
  );
}

export function ReportsPage() {
  const { org } = useOrg();
  const { pushToast } = useToast();
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);
  const currency = org?.currency ?? 'USD';

  useEffect(() => {
    let active = true;
    outstandingApi
      .getReports()
      .then((report) => {
        if (active) setData(report);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load reports.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const triggerExport = async (format: 'csv' | 'json') => {
    try {
      await outstandingApi.downloadOrgExport(format);
      pushToast({
        tone: 'success',
        title: `Exported ${format.toUpperCase()} report`,
        description: 'Your download has started.',
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Export failed',
        description: err instanceof Error ? err.message : 'Could not export report.',
      });
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-7 w-36" />
            <Skeleton className="h-4 w-72" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-28" />
            <Skeleton className="h-10 w-28" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <Skeleton className="h-5 w-60 mb-4" />
          <Skeleton className="h-64 w-full" />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <TableRowSkeleton columns={5} />
          <TableRowSkeleton columns={5} />
          <TableRowSkeleton columns={5} />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <EmptyState
        title="Could not load reports"
        description={error ?? 'Try refreshing the page to load turnaround metrics.'}
        ctaLabel="Reload page"
        onCtaClick={() => window.location.reload()}
      />
    );
  }

  const rows = data.clients_by_outstanding;
  const avgTurnaroundNum =
    rows.length > 0
      ? Number(
          (rows.reduce((sum, r) => sum + r.avg_days_to_complete, 0) / rows.length).toFixed(1)
        )
      : 0;
  const avgTurnaround = avgTurnaroundNum.toFixed(1);
  const totalOutstanding = rows.reduce((sum, r) => sum + r.outstanding_count, 0);
  const totalOverdue = rows.reduce((sum, r) => sum + r.overdue_count, 0);
  const avgCompletion =
    rows.length > 0
      ? Math.round(rows.reduce((sum, r) => sum + r.completion_rate, 0) / rows.length)
      : 0;

  const recurring = data.recurring_revenue ?? {
    monthly_recurring_cents: 0,
    due_or_overdue_cents: 0,
    overdue_count: 0,
    due_soon_count: 0,
    active_count: 0,
  };
  const retainersNeedingFollowup = recurring.overdue_count + recurring.due_soon_count;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900">
            Reports
          </h1>
          <p className="mt-1 text-base sm:text-sm text-slate-600">
            Turnaround speed, outstanding workload, and recurring retainer revenue by client.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex items-center gap-2.5 shrink-0">
          <Button variant="secondary" onClick={() => triggerExport('json')}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export JSON
          </Button>
          <Button variant="primary" onClick={() => triggerExport('csv')}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
        </div>
      </div>

      {data.avg_days_by_client.length === 0 ? (
        <EmptyState
          title="No reporting data yet"
          description="Once clients receive and complete document requests, turnaround times will appear here."
        />
      ) : (
        <>
          {/* Executive KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Avg turnaround"
              value={`${avgTurnaround}d`}
              detail="Mean days from request to approved review"
            />
            <StatCard
              label="Total outstanding"
              value={totalOutstanding}
              trend={totalOverdue > 0 ? `${totalOverdue} overdue` : 'None overdue'}
              trendTone={totalOverdue > 0 ? 'negative' : 'positive'}
              detail="Across all active client engagements"
            />
            <StatCard
              label="Avg completion rate"
              value={`${avgCompletion}%`}
              detail="Mean checklist completion across active clients"
            />
            <StatCard
              label="Monthly recurring"
              value={formatCurrency(recurring.monthly_recurring_cents, currency)}
              trend={
                retainersNeedingFollowup > 0
                  ? `${formatCurrency(recurring.due_or_overdue_cents, currency)} due`
                  : 'All current'
              }
              trendTone={recurring.overdue_count > 0 ? 'negative' : 'neutral'}
              detail={`${recurring.active_count} active retainer${recurring.active_count === 1 ? '' : 's'}`}
            />
          </div>

          {/* Bar Chart: Avg days to complete per client */}
          <section className="surface-card p-5 sm:p-6">
            <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Average days to complete per client
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Measured from request creation to completed review
                </p>
              </div>
              {avgTurnaroundNum > 0 && (
                <span className="inline-flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
                  <span className="inline-block w-4 border-t border-dashed border-slate-400" aria-hidden="true" />
                  Practice avg: {avgTurnaround}d
                </span>
              )}
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.avg_days_by_client}
                  margin={{ top: 12, right: 16, left: -12, bottom: 8 }}
                  onMouseLeave={() => setHoveredBarIndex(null)}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="client_name"
                    tick={{ fill: '#475569', fontSize: 12 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                    tickFormatter={(val: string) =>
                      val.length > 14 ? `${val.slice(0, 13)}…` : val
                    }
                  />
                  <YAxis
                    tick={{ fill: '#475569', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    unit="d"
                  />
                  {avgTurnaroundNum > 0 && (
                    <ReferenceLine
                      y={avgTurnaroundNum}
                      stroke="#94A3B8"
                      strokeDasharray="4 4"
                      strokeWidth={1.25}
                    />
                  )}
                  <Tooltip
                    cursor={{ fill: 'rgba(241, 245, 249, 0.7)' }}
                    content={<TurnaroundTooltip />}
                  />
                  <Bar
                    dataKey="avg_days_to_complete"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={52}
                    onMouseEnter={(_, index) => setHoveredBarIndex(index)}
                  >
                    {data.avg_days_by_client.map((entry, idx) => {
                      const slow = entry.avg_days_to_complete >= 4;
                      const baseFill = slow ? '#D97706' : '#1E3A5F';
                      const hoverFill = slow ? '#B45309' : '#152B47';
                      return (
                        <Cell
                          key={entry.client_id}
                          fill={
                            hoveredBarIndex === null
                              ? baseFill
                              : hoveredBarIndex === idx
                              ? hoverFill
                              : '#CBD5E1'
                          }
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Desktop Table: Clients by outstanding count */}
          <section className="hidden md:block surface-card overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Clients by outstanding count
              </h2>
              <Link
                to="/app/retainers"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline"
              >
                Manage retainers
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                    <th className="px-5 py-3">Client</th>
                    <th className="px-5 py-3 text-right">Active engagements</th>
                    <th className="px-5 py-3 text-right">Monthly retainer</th>
                    <th className="px-5 py-3 text-right">Outstanding</th>
                    <th className="px-5 py-3 text-right">Overdue</th>
                    <th className="px-5 py-3 text-right">Avg days</th>
                    <th className="px-5 py-3 w-44">Completion</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {rows.map((row) => (
                    <tr key={row.client_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/app/clients/${row.client_id}`}
                          className="font-medium text-slate-900 hover:text-[#1E3A5F] hover:underline"
                        >
                          {row.client_name}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        {row.active_engagements}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        {(row.monthly_recurring_cents ?? 0) > 0
                          ? formatCurrency(row.monthly_recurring_cents ?? 0, currency)
                          : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {row.outstanding_count}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums">
                        <span
                          className={
                            row.overdue_count > 0 ? 'font-medium text-red-700' : 'text-slate-400'
                          }
                        >
                          {row.overdue_count}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        {row.avg_days_to_complete}d
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <ProgressBar
                            completed={row.completion_rate}
                            total={100}
                            showLabel={false}
                            className="flex-1"
                          />
                          <span className="font-mono tabular-nums text-xs text-slate-600 w-9 text-right">
                            {row.completion_rate}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Mobile Stacked Client Cards (375px optimized) */}
          <section className="md:hidden space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-base font-semibold text-slate-900">
                Clients by outstanding count
              </h2>
              <Link
                to="/app/retainers"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline"
              >
                Retainers
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            {rows.map((row) => (
              <Link
                key={row.client_id}
                to={`/app/clients/${row.client_id}`}
                className="block surface-card-interactive p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-base font-semibold text-slate-900">{row.client_name}</p>
                  <span className="text-xs font-mono tabular-nums font-semibold text-slate-800 shrink-0">
                    {row.outstanding_count} open
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-600">
                  <span>{row.active_engagements} active</span>
                  {(row.monthly_recurring_cents ?? 0) > 0 && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>{formatCurrency(row.monthly_recurring_cents ?? 0, currency)}/mo</span>
                    </>
                  )}
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className={row.overdue_count > 0 ? 'text-red-700 font-medium' : ''}>
                    {row.overdue_count} overdue
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span>{row.avg_days_to_complete}d avg</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <ProgressBar
                    completed={row.completion_rate}
                    total={100}
                    showLabel={false}
                    className="flex-1"
                  />
                  <span className="font-mono tabular-nums text-xs text-slate-600">
                    {row.completion_rate}%
                  </span>
                </div>
              </Link>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
