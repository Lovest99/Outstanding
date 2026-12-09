import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Plus, ArrowRight, CheckCircle2, Eye, Repeat } from 'lucide-react';
import type { DashboardSummary, RequestItem, Retainer, TeamMember } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import {
  formatAbsoluteDate,
  formatCadenceShort,
  formatCurrency,
  formatRelativeDue,
  formatTimeAgo,
} from '@/packages/core/utils/date';
import {
  Button,
  EmptyState,
  Skeleton,
  StatCard,
  StatCardSkeleton,
  StatusPill,
  TableRowSkeleton,
  useToast,
} from '@/packages/ui';
import { useOrg } from '@/src/context/OrgContext';
import { ItemDetailDrawer } from '@/src/components/ItemDetailDrawer';
import { NewEngagementModal } from '@/src/components/NewEngagementModal';
import { RetainerReminderDialog } from '@/src/components/RetainerReminderDialog';

export function DashboardPage() {
  const { pushToast } = useToast();
  const { org } = useOrg();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newEngagementOpen, setNewEngagementOpen] = useState(false);
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);
  const [remindedIds, setRemindedIds] = useState<Set<string>>(new Set());
  const [retainerReminderTarget, setRetainerReminderTarget] = useState<Retainer | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [summary, settings] = await Promise.all([
        outstandingApi.getDashboard(),
        outstandingApi.getSettings(),
      ]);
      setData(summary);
      setTeam(settings.team);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleQuickRemind = async (item: RequestItem) => {
    setRemindedIds((prev) => new Set(prev).add(item.id));
    try {
      await outstandingApi.remindRequestItem(item.id);
      pushToast({
        tone: 'success',
        title: `Reminder sent to ${item.client_name}`,
        description: `Followed up on "${item.label}".`,
      });
      void load();
    } catch (err) {
      setRemindedIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
      pushToast({
        tone: 'error',
        title: 'Reminder not sent',
        description: err instanceof Error ? err.message : 'Check your connection and try again.',
      });
    }
  };

  const handleRetainerRemind = async (retainer: Retainer) => {
    try {
      await outstandingApi.remindRetainer(retainer.id);
      pushToast({
        tone: 'success',
        title: `Payment reminder sent to ${retainer.client_name}`,
        description: `${formatCurrency(retainer.amount_cents, retainer.currency)}${formatCadenceShort(retainer.cadence)} — ${retainer.title}`,
      });
      void load();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Payment reminder not sent',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleRetainerPaid = async (retainer: Retainer) => {
    try {
      const res = await outstandingApi.markRetainerPaid(retainer.id);
      pushToast({
        tone: 'success',
        title: `Marked paid — ${retainer.client_name}`,
        description: `Next due date advanced to ${formatAbsoluteDate(res.retainer.next_due_at)}.`,
      });
      void load();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not record payment',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  if (loading) {
    return (
      <div className="space-y-8">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-72" />
          </div>
          <Skeleton className="h-10 w-36" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4">
              <Skeleton className="h-5 w-36" />
            </div>
            <TableRowSkeleton columns={3} />
            <TableRowSkeleton columns={3} />
            <TableRowSkeleton columns={3} />
          </div>
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4">
              <Skeleton className="h-5 w-32" />
            </div>
            <TableRowSkeleton columns={2} />
            <TableRowSkeleton columns={2} />
            <TableRowSkeleton columns={2} />
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <EmptyState
        title="Could not load your workspace"
        description={error ?? 'There was a problem reaching the server. Refresh to try again.'}
        ctaLabel="Try again"
        onCtaClick={() => {
          setLoading(true);
          void load();
        }}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Editorial Practice Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-1">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {org?.name ?? 'Alder & Reid Advisory'} · {todayFormatted}
          </p>
          <h1 className="mt-1 text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900">
            Practice <span className="text-gradient-brand">overview</span>
          </h1>
          <p className="mt-1.5 text-base sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
            {data.needs_attention.length > 0 ? (
              <>
                <span className="font-semibold text-slate-900 font-mono tabular-nums">
                  {data.needs_attention.length}
                </span>{' '}
                {data.needs_attention.length === 1 ? 'document is' : 'documents are'} overdue past 3 days across{' '}
                <span className="font-semibold text-slate-900 font-mono tabular-nums">
                  {data.stats.clients_needing_attention}
                </span>{' '}
                {data.stats.clients_needing_attention === 1 ? 'client' : 'clients'}
                {data.stats.retainers_needing_reminder > 0 ? (
                  <>
                    , and{' '}
                    <span className="font-semibold text-slate-900 font-mono tabular-nums">
                      {data.stats.retainers_needing_reminder}
                    </span>{' '}
                    recurring {data.stats.retainers_needing_reminder === 1 ? 'retainer needs' : 'retainers need'} payment follow-up.
                  </>
                ) : (
                  '.'
                )}
              </>
            ) : data.stats.retainers_needing_reminder > 0 ? (
              <>
                All client document checklists are on track, with{' '}
                <span className="font-semibold text-slate-900 font-mono tabular-nums">
                  {data.stats.retainers_needing_reminder}
                </span>{' '}
                recurring {data.stats.retainers_needing_reminder === 1 ? 'retainer' : 'retainers'} due for a payment reminder.
              </>
            ) : (
              'Every active client checklist and recurring retainer is on schedule.'
            )}
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex items-center gap-2.5 shrink-0">
          <Link
            to="/app/requests?status=uploaded"
            className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-2 rounded-lg border border-slate-200/90 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            Review uploads
          </Link>
          <Button variant="primary" onClick={() => setNewEngagementOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New engagement
          </Button>
        </div>
      </div>

      {!data.has_engagements ? (
        <EmptyState
          title="Create your first engagement"
          description="Set up a client document checklist, apply a reusable template, and share a single passwordless upload link."
          ctaLabel="Create your first engagement"
          onCtaClick={() => setNewEngagementOpen(true)}
        />
      ) : (
        <>
          {/* 3 Interactive StatCards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Link
              to="/app/requests"
              className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2"
            >
              <StatCard
                interactive
                label="Outstanding items"
                value={data.stats.outstanding_items}
                trend={
                  data.stats.outstanding_trend_7d === 0
                    ? 'Flat · 7d'
                    : `${data.stats.outstanding_trend_7d > 0 ? '+' : ''}${data.stats.outstanding_trend_7d} vs 7d`
                }
                trendTone={data.stats.outstanding_trend_7d <= 0 ? 'positive' : 'negative'}
                detail="Requested, uploaded, in review, or rejected"
              />
            </Link>

            <Link
              to="/app/requests?due_range=overdue"
              className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2"
            >
              <StatCard
                interactive
                label="Clients needing attention"
                value={data.stats.clients_needing_attention}
                trend={data.stats.clients_needing_attention > 0 ? '>3d overdue' : 'All current'}
                trendTone={data.stats.clients_needing_attention > 0 ? 'negative' : 'positive'}
                detail="Clients with items past due by more than 3 days"
              />
            </Link>

            <Link
              to="/app/requests?status=uploaded"
              className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2"
            >
              <StatCard
                interactive
                label="Uploads this week"
                value={data.stats.uploads_this_week}
                trend={`+${data.stats.uploads_trend_7d} vs 7d`}
                trendTone="positive"
                detail="Files submitted through client upload portals"
              />
            </Link>
          </div>

          {/* Needs Attention + Recurring Revenue + Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-6">
              {/* Needs attention (>3d overdue sorted by due_at asc) */}
              <section className="surface-card rounded-xl overflow-hidden">
                <div className="flex items-center justify-between gap-4 border-b border-slate-200/85 px-5 py-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Needs attention</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Documents overdue by more than 3 days, oldest due date first
                    </p>
                  </div>
                  <Link
                    to="/app/requests?due_range=overdue"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0"
                  >
                    All overdue
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {data.needs_attention.length === 0 ? (
                  <div className="px-5 py-12 text-center space-y-2">
                    <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-600" aria-hidden="true" />
                    <p className="text-sm font-medium text-slate-900">Nothing overdue past 3 days</p>
                    <p className="text-sm text-slate-500">
                      All client deliverables are currently within schedule.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {data.needs_attention.map((item) => {
                      const due = formatRelativeDue(item.due_at);
                      const wasReminded = remindedIds.has(item.id);
                      return (
                        <li
                          key={item.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 px-5 py-4 hover:bg-slate-50/75 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                variant="ghost"
                                onClick={() => setDrawerItemId(item.id)}
                                className="px-0 py-0 min-h-0 h-auto text-left whitespace-normal font-semibold text-base sm:text-sm text-slate-900 hover:bg-transparent hover:text-[#1E3A5F]"
                              >
                                {item.label}
                              </Button>
                              <StatusPill status={item.status} />
                            </div>
                            <p className="mt-1 text-sm sm:text-xs text-slate-600">
                              <Link
                                to={`/app/clients/${item.client_id}`}
                                className="font-medium text-slate-700 hover:text-[#1E3A5F] hover:underline"
                              >
                                {item.client_name}
                              </Link>
                              <span aria-hidden="true"> · </span>
                              <Link
                                to={`/app/engagements/${item.engagement_id}`}
                                className="hover:text-[#1E3A5F] hover:underline"
                              >
                                {item.engagement_name}
                              </Link>
                            </p>
                            <p className="mt-1.5 text-xs font-mono tabular-nums text-red-700 font-medium">
                              {due.label} · Due {formatAbsoluteDate(item.due_at)}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDrawerItemId(item.id)}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              Inspect
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={wasReminded}
                              onClick={() => void handleQuickRemind(item)}
                            >
                              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                              {wasReminded ? 'Reminded' : 'Remind'}
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* Recurring Revenue Retainers Due */}
              <section className="surface-card rounded-xl overflow-hidden">
                <div className="flex items-center justify-between gap-4 border-b border-slate-200/85 px-5 py-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Recurring revenue reminders
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {formatCurrency(data.stats.monthly_recurring_cents, org?.currency ?? 'USD')}/mo active run-rate · Retainers due or overdue
                    </p>
                  </div>
                  <Link
                    to="/app/retainers"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0"
                  >
                    All retainers
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {data.retainer_alerts.length === 0 ? (
                  <div className="px-5 py-10 text-center space-y-2">
                    <Repeat className="mx-auto h-5 w-5 text-emerald-600" aria-hidden="true" />
                    <p className="text-sm font-medium text-slate-900">
                      All recurring retainers are current
                    </p>
                    <p className="text-xs text-slate-500">
                      No overdue or upcoming retainer invoices need a reminder right now.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {data.retainer_alerts.map((retainer) => {
                      const due = formatRelativeDue(retainer.next_due_at);
                      return (
                        <li
                          key={retainer.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 px-5 py-4 hover:bg-slate-50/75 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to={`/app/clients/${retainer.client_id}`}
                                className="font-semibold text-base sm:text-sm text-slate-900 hover:text-[#1E3A5F] hover:underline"
                              >
                                {retainer.client_name}
                              </Link>
                              <StatusPill status={retainer.status} kind="retainer" />
                            </div>
                            <p className="mt-1 text-sm sm:text-xs text-slate-600">
                              {retainer.title}
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono tabular-nums font-semibold text-slate-800">
                                {formatCurrency(retainer.amount_cents, retainer.currency)}
                                {formatCadenceShort(retainer.cadence)}
                              </span>
                            </p>
                            <p
                              className={`mt-1.5 text-xs font-mono tabular-nums ${
                                due.isOverdue ? 'text-red-700 font-medium' : 'text-slate-600'
                              }`}
                            >
                              {due.label} · Due {formatAbsoluteDate(retainer.next_due_at)}
                              {retainer.last_reminded_at
                                ? ` · Reminded ${formatTimeAgo(retainer.last_reminded_at)}`
                                : ''}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void handleRetainerPaid(retainer)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Mark paid
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setRetainerReminderTarget(retainer)}
                            >
                              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                              Remind
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>

            {/* Recent activity (last 10 audit_log entries as vertical timeline) */}
            <section className="lg:col-span-5 surface-card rounded-xl overflow-hidden">
              <div className="border-b border-slate-200/85 px-5 py-4">
                <h2 className="text-base font-semibold text-slate-900">Recent activity</h2>
                <p className="text-xs text-slate-500 mt-0.5">Last 10 workspace updates</p>
              </div>

              {data.recent_activity.length === 0 ? (
                <div className="px-5 py-10 text-center text-sm text-slate-500">
                  No activity recorded yet.
                </div>
              ) : (
                <div className="px-5 py-4">
                  <ol className="relative space-y-4 pl-5 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                    {data.recent_activity.map((entry) => (
                      <li key={entry.id} className="relative">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[19px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-slate-300 ring-1 ring-slate-200"
                        />
                        <p className="text-sm text-slate-800 leading-snug">
                          {entry.humanized}
                        </p>
                        <p className="mt-1 text-xs font-mono tabular-nums text-slate-500">
                          {formatTimeAgo(entry.created_at)}
                        </p>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      <ItemDetailDrawer
        itemId={drawerItemId}
        itemIds={data.needs_attention.map((i) => i.id)}
        onSelectItem={setDrawerItemId}
        team={team}
        onClose={() => setDrawerItemId(null)}
        onItemUpdated={() => void load()}
      />

      <NewEngagementModal
        open={newEngagementOpen}
        onClose={() => setNewEngagementOpen(false)}
      />

      <RetainerReminderDialog
        retainer={retainerReminderTarget}
        onClose={() => setRetainerReminderTarget(null)}
        onConfirmRemind={handleRetainerRemind}
      />
    </div>
  );
}
