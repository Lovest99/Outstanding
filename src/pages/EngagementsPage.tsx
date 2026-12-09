import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, Clock, PauseCircle, Plus, Search, Send } from 'lucide-react';
import type { Engagement, EngagementStatus } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import { formatTimeAgo } from '@/packages/core/utils/date';
import {
  Button,
  CardSkeleton,
  EmptyState,
  Input,
  ProgressBar,
  SegmentedControl,
  StatusPill,
  useToast,
} from '@/packages/ui';
import { NewEngagementModal } from '@/src/components/NewEngagementModal';
import { ShareLinkDialog } from '@/src/components/ShareLinkDialog';

type StatusFilter = 'all' | EngagementStatus;

export function EngagementsPage() {
  const { pushToast } = useToast();
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [newOpen, setNewOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<Engagement | null>(null);
  const [remindedIds, setRemindedIds] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      const list = await outstandingApi.getEngagements();
      setEngagements(list);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not load engagements',
        description: err instanceof Error ? err.message : 'Please try refreshing the page.',
      });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(
    () => ({
      all: engagements.length,
      active: engagements.filter((e) => e.status === 'active').length,
      in_review: engagements.filter((e) => e.status === 'in_review').length,
      paused: engagements.filter((e) => e.status === 'paused').length,
      completed: engagements.filter((e) => e.status === 'completed').length,
    }),
    [engagements]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return engagements.filter((eng) => {
      if (statusFilter !== 'all' && eng.status !== statusFilter) return false;
      if (!q) return true;
      return (
        eng.name.toLowerCase().includes(q) ||
        eng.client_name.toLowerCase().includes(q) ||
        eng.type.toLowerCase().includes(q) ||
        eng.period.toLowerCase().includes(q)
      );
    });
  }, [engagements, search, statusFilter]);

  const handleQuickRemind = async (eng: Engagement) => {
    setRemindedIds((prev) => new Set(prev).add(eng.id));
    try {
      await outstandingApi.sendEngagementReminder(eng.id);
      pushToast({
        tone: 'success',
        title: `Reminder sent to ${eng.client_name}`,
        description: `Included upload link for ${eng.name}.`,
      });
    } catch (err) {
      setRemindedIds((prev) => {
        const next = new Set(prev);
        next.delete(eng.id);
        return next;
      });
      pushToast({
        tone: 'error',
        title: 'Reminder failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const hasFilters = search.trim().length > 0 || statusFilter !== 'all';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900">
            Engagements
          </h1>
          <p className="mt-1 text-base sm:text-sm text-slate-600">
            Track active client checklists, portal activity, and outstanding deliverables across the firm.
          </p>
        </div>

        <Button variant="primary" onClick={() => setNewOpen(true)} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden="true" />
          New engagement
        </Button>
      </div>

      {!loading && engagements.length > 0 && (
        <div className="surface-card p-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex-1 max-w-md">
              <Input
                aria-label="Search engagements"
                placeholder="Search by engagement, client, type, or period…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leadingIcon={<Search className="h-4 w-4" />}
              />
            </div>

            <SegmentedControl
              ariaLabel="Filter engagements by status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'All', count: counts.all },
                { value: 'active', label: 'Active', count: counts.active },
                { value: 'in_review', label: 'In review', count: counts.in_review },
                { value: 'paused', label: 'Paused', count: counts.paused },
                { value: 'completed', label: 'Complete', count: counts.completed },
              ]}
            />
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : engagements.length === 0 ? (
        <EmptyState
          title="No engagements yet"
          description="Create your first client engagement to apply a checklist template and share a secure upload link."
          ctaLabel="New engagement"
          onCtaClick={() => setNewOpen(true)}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching engagements"
          description="Try a different search term or reset your status filter."
          ctaLabel={hasFilters ? 'Reset filters' : undefined}
          onCtaClick={
            hasFilters
              ? () => {
                  setSearch('');
                  setStatusFilter('all');
                }
              : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((eng) => {
            const wasReminded = remindedIds.has(eng.id);
            return (
              <article key={eng.id} className="surface-card p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/app/clients/${eng.client_id}`}
                        className="text-xs font-medium text-slate-500 hover:text-[#1E3A5F] hover:underline"
                      >
                        {eng.client_name}
                      </Link>
                      <h2 className="mt-0.5 text-base font-semibold text-slate-900">
                        <Link
                          to={`/app/engagements/${eng.id}`}
                          className="hover:text-[#1E3A5F] transition-colors"
                        >
                          {eng.name}
                        </Link>
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {eng.type} · {eng.period}
                      </p>
                    </div>

                    <StatusPill status={eng.status} kind="engagement" />
                  </div>

                  <ProgressBar completed={eng.completed_items} total={eng.total_items} />

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="font-mono tabular-nums text-slate-700 font-medium">
                      {eng.outstanding_items} outstanding
                    </span>
                    {eng.last_used_at && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                          Portal visited {formatTimeAgo(eng.last_used_at)}
                        </span>
                      </>
                    )}
                    {eng.reminders_paused && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
                          <PauseCircle className="h-3 w-3 text-amber-700" aria-hidden="true" />
                          Reminders paused
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={wasReminded}
                      onClick={() => void handleQuickRemind(eng)}
                    >
                      <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                      {wasReminded ? 'Reminded' : 'Remind'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShareTarget(eng)}
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      Share link
                    </Button>
                  </div>

                  <Link
                    to={`/app/engagements/${eng.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                  >
                    Open checklist
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <NewEngagementModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={() => void load()}
      />

      <ShareLinkDialog
        open={Boolean(shareTarget)}
        onClose={() => setShareTarget(null)}
        clientName={shareTarget?.client_name ?? ''}
        engagementName={shareTarget?.name}
        token={shareTarget?.public_token ?? null}
      />
    </div>
  );
}
