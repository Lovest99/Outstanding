import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  Mail,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Retainer, RetainerSummary } from '@/packages/core/schemas/outstanding';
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
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Input,
  SegmentedControl,
  StatCard,
  StatCardSkeleton,
  StatusPill,
  TableRowSkeleton,
  useToast,
} from '@/packages/ui';
import { useOrg } from '@/src/context/OrgContext';
import { NewRetainerModal } from '@/src/components/NewRetainerModal';
import { RetainerReminderDialog } from '@/src/components/RetainerReminderDialog';

type RetainerFilter = 'all' | 'needs_reminder' | 'overdue' | 'due' | 'upcoming' | 'paused';

export function RetainersPage() {
  const { pushToast } = useToast();
  const { org } = useOrg();

  const [retainers, setRetainers] = useState<Retainer[]>([]);
  const [summary, setSummary] = useState<RetainerSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RetainerFilter>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const [newOpen, setNewOpen] = useState(false);
  const [reminderTarget, setReminderTarget] = useState<Retainer | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Retainer | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await outstandingApi.getRetainers();
      setRetainers(res.retainers);
      setSummary(res.summary);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not load recurring retainers',
        description: err instanceof Error ? err.message : 'Please try refreshing the page.',
      });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    return {
      all: retainers.length,
      needs_reminder: retainers.filter(
        (r) => r.status === 'overdue' || r.status === 'due' || r.status === 'reminded'
      ).length,
      overdue: retainers.filter((r) => r.status === 'overdue').length,
      due: retainers.filter((r) => r.status === 'due').length,
      upcoming: retainers.filter((r) => r.status === 'upcoming').length,
      paused: retainers.filter((r) => r.status === 'paused').length,
    };
  }, [retainers]);

  const visibleRetainers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return retainers.filter((r) => {
      if (filter === 'needs_reminder') {
        if (r.status !== 'overdue' && r.status !== 'due' && r.status !== 'reminded') return false;
      } else if (filter !== 'all' && r.status !== filter) {
        return false;
      }
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.client_name.toLowerCase().includes(q) ||
        r.client_contact_name.toLowerCase().includes(q) ||
        r.invoice_note.toLowerCase().includes(q)
      );
    });
  }, [retainers, search, filter]);

  const handleQuickRemind = async (retainer: Retainer) => {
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
        title: 'Reminder failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleMarkPaid = async (retainer: Retainer) => {
    try {
      const res = await outstandingApi.markRetainerPaid(retainer.id);
      pushToast({
        tone: 'success',
        title: `Marked paid — ${retainer.client_name}`,
        description: `Next billing cycle scheduled for ${formatAbsoluteDate(res.retainer.next_due_at)}.`,
      });
      void load();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not mark paid',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleTogglePause = async (retainer: Retainer) => {
    const nextPaused = !retainer.reminders_paused;
    try {
      await outstandingApi.updateRetainer(retainer.id, { reminders_paused: nextPaused });
      pushToast({
        tone: 'success',
        title: nextPaused ? 'Billing reminders paused' : 'Billing reminders resumed',
        description: `${retainer.client_name} — ${retainer.title}`,
      });
      void load();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    try {
      await outstandingApi.deleteRetainer(target.id);
      pushToast({
        tone: 'success',
        title: `Removed "${target.title}"`,
      });
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(target.id);
        return next;
      });
      void load();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not delete retainer',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected =
    visibleRetainers.length > 0 && visibleRetainers.every((r) => selectedIds.has(r.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const r of visibleRetainers) next.delete(r.id);
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const r of visibleRetainers) next.add(r.id);
        return next;
      });
    }
  };

  const runBulk = async (action: 'remind' | 'pause' | 'resume') => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      await outstandingApi.bulkUpdateRetainers({ retainer_ids: ids, action });
      setSelectedIds(new Set());
      pushToast({
        tone: 'success',
        title:
          action === 'remind'
            ? `Sent payment reminders for ${ids.length} retainers`
            : action === 'pause'
            ? `Paused billing reminders for ${ids.length} retainers`
            : `Resumed billing reminders for ${ids.length} retainers`,
      });
      void load();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Bulk update failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBulkBusy(false);
    }
  };

  const currency = org?.currency ?? 'USD';
  const hasFilters = search.trim().length > 0 || filter !== 'all';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900">
            Recurring <span className="text-gradient-brand">revenue</span>
          </h1>
          <p className="mt-1 text-base sm:text-sm text-slate-600">
            Track consulting retainers, send payment reminders before and after due dates, and record renewals.
          </p>
        </div>

        <Button variant="primary" onClick={() => setNewOpen(true)} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden="true" />
          New retainer
        </Button>
      </div>

      {/* KPI Summary Strip */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : (
        summary && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              label="Monthly recurring revenue"
              value={formatCurrency(summary.monthly_recurring_cents, currency)}
              trend={`${summary.active_count} active`}
              trendTone="positive"
              detail="Normalized monthly run-rate across active retainers"
            />
            <StatCard
              label="Due or overdue to collect"
              value={formatCurrency(summary.due_or_overdue_cents, currency)}
              trend={
                summary.overdue_count > 0
                  ? `${summary.overdue_count} overdue`
                  : summary.due_soon_count > 0
                  ? `${summary.due_soon_count} due soon`
                  : 'All current'
              }
              trendTone={summary.overdue_count > 0 ? 'negative' : 'positive'}
              detail="Retainers needing client payment follow-up"
            />
            <StatCard
              label="Automated reminders"
              value={`${summary.active_count} / ${retainers.length}`}
              detail="Active client billing schedules with follow-ups enabled"
            />
          </div>
        )
      )}

      {/* Search & Status Filters */}
      {!loading && retainers.length > 0 && (
        <div className="surface-card p-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex-1 max-w-md">
              <Input
                aria-label="Search recurring retainers"
                placeholder="Search by client, retainer, or invoice note…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leadingIcon={<Search className="h-4 w-4" />}
              />
            </div>

            <SegmentedControl
              ariaLabel="Filter retainers by status"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All', count: counts.all },
                { value: 'needs_reminder', label: 'Needs follow-up', count: counts.needs_reminder },
                { value: 'overdue', label: 'Overdue', count: counts.overdue },
                { value: 'due', label: 'Due soon', count: counts.due },
                { value: 'upcoming', label: 'Upcoming', count: counts.upcoming },
                { value: 'paused', label: 'Paused', count: counts.paused },
              ]}
            />
          </div>
        </div>
      )}

      {/* Retainers List */}
      {loading ? (
        <div className="surface-card overflow-hidden">
          <TableRowSkeleton columns={5} />
          <TableRowSkeleton columns={5} />
          <TableRowSkeleton columns={5} />
        </div>
      ) : retainers.length === 0 ? (
        <EmptyState
          title="No recurring retainers scheduled yet"
          description="Add monthly, quarterly, or annual consulting retainers so your team can send timely payment reminders."
          ctaLabel="New retainer"
          onCtaClick={() => setNewOpen(true)}
        />
      ) : visibleRetainers.length === 0 ? (
        <EmptyState
          title="No retainers match these filters"
          description="Reset your search or switch back to All to inspect every recurring revenue schedule."
          ctaLabel={hasFilters ? 'Reset filters' : undefined}
          onCtaClick={
            hasFilters
              ? () => {
                  setSearch('');
                  setFilter('all');
                }
              : undefined
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block surface-card overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-medium text-slate-600">
                  <th className="px-4 py-3 w-10">
                    <Checkbox
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      ariaLabel="Select all retainers"
                      className="min-h-[24px]"
                    />
                  </th>
                  <th className="px-4 py-3">Client / Retainer</th>
                  <th className="px-4 py-3 text-right">Fee</th>
                  <th className="px-4 py-3">Next due</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {visibleRetainers.map((r) => {
                  const due = formatRelativeDue(r.next_due_at);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5">
                        <Checkbox
                          checked={selectedIds.has(r.id)}
                          onChange={() => toggleSelect(r.id)}
                          ariaLabel={`Select ${r.title}`}
                          className="min-h-[24px]"
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/app/clients/${r.client_id}`}
                          className="font-semibold text-slate-900 hover:text-[#1E3A5F] hover:underline"
                        >
                          {r.client_name}
                        </Link>
                        <p className="text-sm text-slate-700">{r.title}</p>
                        {r.invoice_note && (
                          <p className="mt-0.5 text-xs text-slate-500">{r.invoice_note}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-slate-900">
                          {formatCurrency(r.amount_cents, r.currency)}
                        </span>
                        <span className="text-xs text-slate-500">
                          {formatCadenceShort(r.cadence)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-xs whitespace-nowrap">
                        <span
                          className={
                            due.isOverdue && !r.reminders_paused
                              ? 'font-semibold text-red-700'
                              : 'text-slate-700'
                          }
                        >
                          {due.label}
                        </span>
                        <span className="block text-slate-400">
                          {formatAbsoluteDate(r.next_due_at)}
                        </span>
                        {r.last_reminded_at && (
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            Reminded {formatTimeAgo(r.last_reminded_at)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusPill status={r.status} kind="retainer" />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={r.reminders_paused}
                            onClick={() => setReminderTarget(r)}
                          >
                            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                            Remind
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleMarkPaid(r)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Mark paid
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={r.reminders_paused ? 'Resume reminders' : 'Pause reminders'}
                            onClick={() => void handleTogglePause(r)}
                          >
                            {r.reminders_paused ? (
                              <PlayCircle className="h-4 w-4 text-emerald-700" />
                            ) : (
                              <PauseCircle className="h-4 w-4 text-slate-500" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${r.title}`}
                            onClick={() => setPendingDelete(r)}
                            className="text-red-700 hover:bg-red-50 hover:text-red-800 px-2"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards (375px optimized) */}
          <div className="md:hidden space-y-3">
            {visibleRetainers.map((r) => {
              const due = formatRelativeDue(r.next_due_at);
              return (
                <article key={r.id} className="surface-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/app/clients/${r.client_id}`}
                        className="text-xs font-medium text-slate-500 hover:underline"
                      >
                        {r.client_name}
                      </Link>
                      <h2 className="text-base font-semibold text-slate-900">{r.title}</h2>
                    </div>
                    <StatusPill status={r.status} kind="retainer" />
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-mono tabular-nums text-base font-semibold text-slate-900">
                      {formatCurrency(r.amount_cents, r.currency)}
                      <span className="text-xs font-normal text-slate-500">
                        {formatCadenceShort(r.cadence)}
                      </span>
                    </span>
                    <span
                      className={`font-mono tabular-nums ${
                        due.isOverdue && !r.reminders_paused
                          ? 'font-semibold text-red-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {due.label} · {formatAbsoluteDate(r.next_due_at)}
                    </span>
                  </div>

                  {r.invoice_note && (
                    <p className="text-xs text-slate-500">{r.invoice_note}</p>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={r.reminders_paused}
                      onClick={() => setReminderTarget(r)}
                      className="flex-1"
                    >
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      Remind
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleMarkPaid(r)}
                      className="flex-1"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Mark paid
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={r.reminders_paused ? 'Resume reminders' : 'Pause reminders'}
                      onClick={() => void handleTogglePause(r)}
                      className="min-w-[40px] px-2"
                    >
                      {r.reminders_paused ? (
                        <PlayCircle className="h-4 w-4 text-emerald-700" />
                      ) : (
                        <PauseCircle className="h-4 w-4 text-slate-500" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${r.title}`}
                      onClick={() => setPendingDelete(r)}
                      className="min-w-[40px] px-2 text-red-700 hover:bg-red-50 hover:text-red-800"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Sticky Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div
          role="region"
          aria-label="Bulk retainer actions"
          className="fixed bottom-20 md:bottom-6 inset-x-4 md:left-[284px] md:right-8 z-30 mx-auto max-w-3xl rounded-xl border border-slate-800 bg-slate-900 text-white px-4 py-3 shadow-2xl flex flex-wrap items-center justify-between gap-3"
        >
          <span className="text-sm font-medium font-mono tabular-nums">
            {selectedIds.size} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={bulkBusy}
              onClick={() => void runBulk('remind')}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              Send reminders
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={bulkBusy}
              onClick={() => void runBulk('pause')}
            >
              Pause
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={bulkBusy}
              onClick={() => void runBulk('resume')}
            >
              Resume
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds(new Set())}
              className="text-slate-300 hover:text-white hover:bg-slate-800"
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      <NewRetainerModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={() => void load()}
      />

      <RetainerReminderDialog
        retainer={reminderTarget}
        onClose={() => setReminderTarget(null)}
        onConfirmRemind={handleQuickRemind}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => void handleDelete()}
        danger
        confirmLabel="Delete retainer"
        title="Delete recurring retainer?"
        description={`Remove "${pendingDelete?.title ?? 'this retainer'}" for ${pendingDelete?.client_name ?? 'this client'}? Existing audit logs will remain.`}
      />
    </div>
  );
}
