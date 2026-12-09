import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Bell,
  CheckCircle2,
  ExternalLink,
  PauseCircle,
  PlayCircle,
  Plus,
  RotateCcw,
  Send,
} from 'lucide-react';
import type { ClientDetail, Retainer } from '@/packages/core/schemas/outstanding';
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
  CardSkeleton,
  EmptyState,
  ProgressBar,
  Skeleton,
  StatusPill,
  useToast,
} from '@/packages/ui';
import { useOrg } from '@/src/context/OrgContext';
import { NewEngagementModal } from '@/src/components/NewEngagementModal';
import { NewRetainerModal } from '@/src/components/NewRetainerModal';
import { RetainerReminderDialog } from '@/src/components/RetainerReminderDialog';
import { ShareLinkDialog } from '@/src/components/ShareLinkDialog';

export function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { pushToast } = useToast();
  const { org } = useOrg();

  const [detail, setDetail] = useState<ClientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [newEngagementOpen, setNewEngagementOpen] = useState(false);
  const [newRetainerOpen, setNewRetainerOpen] = useState(false);
  const [reminderTarget, setReminderTarget] = useState<Retainer | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const res = await outstandingApi.getClient(id);
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load client.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-28" />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-80" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-28" />
            <Skeleton className="h-10 w-36" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-3">
            <CardSkeleton />
            <CardSkeleton />
          </div>
          <div className="lg:col-span-5">
            <CardSkeleton />
          </div>
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <EmptyState
        title="Client not found"
        description={error ?? 'This client record may have been removed.'}
        ctaLabel="Back to clients"
        onCtaClick={() => window.history.back()}
      />
    );
  }

  const { client, engagements, retainers, activity } = detail;
  const totalCompleted = engagements.reduce((sum, e) => sum + e.completed_items, 0);
  const totalOpen = engagements.reduce((sum, e) => sum + e.outstanding_items, 0);
  const monthlyRecurringCents = retainers
    .filter((r) => !r.reminders_paused)
    .reduce((sum, r) => {
      if (r.cadence === 'monthly') return sum + r.amount_cents;
      if (r.cadence === 'quarterly') return sum + Math.round(r.amount_cents / 3);
      return sum + Math.round(r.amount_cents / 12);
    }, 0);

  const handleRetainerRemind = async (retainer: Retainer) => {
    try {
      await outstandingApi.remindRetainer(retainer.id);
      pushToast({
        tone: 'success',
        title: `Payment reminder sent to ${retainer.client_name}`,
        description: retainer.title,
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

  const handleMarkRetainerPaid = async (retainer: Retainer) => {
    try {
      const res = await outstandingApi.markRetainerPaid(retainer.id);
      pushToast({
        tone: 'success',
        title: 'Retainer marked paid',
        description: `Next cycle scheduled for ${formatAbsoluteDate(res.retainer.next_due_at)}.`,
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

  const handleToggleRetainerPause = async (retainer: Retainer) => {
    const nextPaused = !retainer.reminders_paused;
    try {
      await outstandingApi.updateRetainer(retainer.id, { reminders_paused: nextPaused });
      pushToast({
        tone: 'success',
        title: nextPaused ? 'Billing reminders paused' : 'Billing reminders resumed',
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

  const handleToggleClientReminders = async () => {
    const nextPaused = !client.reminders_paused;
    try {
      await outstandingApi.updateClient(client.id, { reminders_paused: nextPaused });
      pushToast({
        tone: 'success',
        title: nextPaused ? `Paused reminders for ${client.name}` : `Resumed reminders for ${client.name}`,
      });
      void load();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not update client',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleToggleArchiveClient = async () => {
    const nextStatus = client.status === 'active' ? 'archived' : 'active';
    try {
      await outstandingApi.updateClient(client.id, { status: nextStatus });
      pushToast({
        tone: 'success',
        title: nextStatus === 'archived' ? `Archived ${client.name}` : `Restored ${client.name}`,
      });
      void load();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not update client status',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  return (
    <div className="space-y-7">
      <div>
        <Link
          to="/app/clients"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-4"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Clients
        </Link>

        {/* Client Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900">
                {client.name}
              </h1>
              <StatusPill status={client.status} kind="client" />
            </div>
            <p className="mt-1.5 text-base sm:text-sm text-slate-600">
              {client.contact_name}
              <span aria-hidden="true"> · </span>
              <a href={`mailto:${client.email}`} className="hover:underline text-slate-800">
                {client.email}
              </a>
              {client.phone && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono">{client.phone}</span>
                </>
              )}
              {client.reminders_paused && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-slate-500">Reminders paused</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-2 shrink-0">
            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
              <Button variant="secondary" onClick={() => setShareOpen(true)}>
                <Send className="h-4 w-4" aria-hidden="true" />
                Send link
              </Button>
              <Button variant="primary" onClick={() => setNewEngagementOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add engagement
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {client.primary_upload_token && (
                <Link
                  to={`/p/${client.primary_upload_token}`}
                  className="inline-flex min-h-[38px] sm:min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-slate-50 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Portal
                </Link>
              )}
              <Button variant="secondary" size="sm" onClick={() => void handleToggleClientReminders()}>
                {client.reminders_paused ? (
                  <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {client.reminders_paused ? 'Resume reminders' : 'Pause reminders'}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void handleToggleArchiveClient()}>
                {client.status === 'active' ? (
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {client.status === 'active' ? 'Archive' : 'Restore'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Client Summary Strip */}
      <div className="surface-card grid grid-cols-2 sm:grid-cols-4 gap-px bg-slate-200/85 overflow-hidden rounded-xl">
        <div className="bg-white px-4 sm:px-5 py-3.5">
          <p className="text-xs text-slate-500">Engagements</p>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {engagements.length}
          </p>
        </div>
        <div className="bg-white px-4 sm:px-5 py-3.5">
          <p className="text-xs text-slate-500">Outstanding</p>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {totalOpen}
          </p>
        </div>
        <div className="bg-white px-4 sm:px-5 py-3.5">
          <p className="text-xs text-slate-500">Completed</p>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-emerald-700">
            {totalCompleted}
          </p>
        </div>
        <div className="bg-white px-4 sm:px-5 py-3.5">
          <p className="text-xs text-slate-500">Monthly retainer</p>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-gradient-brand">
            {formatCurrency(monthlyRecurringCents, org?.currency ?? 'USD')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Engagements List */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">
                Engagements ({engagements.length})
              </h2>
              <Button variant="secondary" size="sm" onClick={() => setNewEngagementOpen(true)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add engagement
              </Button>
            </div>

            {engagements.length === 0 ? (
              <EmptyState
                title="No engagements for this client yet"
                description="Start an engagement to request documents and generate a client upload link."
                ctaLabel="Add engagement"
                onCtaClick={() => setNewEngagementOpen(true)}
              />
            ) : (
              <div className="space-y-3">
                {engagements.map((eng) => (
                  <Link
                    key={eng.id}
                    to={`/app/engagements/${eng.id}`}
                    className="surface-card-interactive block rounded-xl p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">{eng.name}</h3>
                        <p className="mt-0.5 text-sm text-slate-500">
                          {eng.type} · {eng.period}
                          {eng.last_used_at && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono text-xs text-slate-400">
                                Portal visited {formatTimeAgo(eng.last_used_at)}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono tabular-nums text-slate-600">
                          {eng.outstanding_items} outstanding
                        </span>
                        <StatusPill status={eng.status} kind="engagement" />
                      </div>
                    </div>
                    <div className="mt-4">
                      <ProgressBar completed={eng.completed_items} total={eng.total_items} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Recurring Revenue Retainers */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Recurring retainers ({retainers.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Scheduled advisory fees and payment reminder cadence
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setNewRetainerOpen(true)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add retainer
              </Button>
            </div>

            {retainers.length === 0 ? (
              <EmptyState
                title="No recurring retainers yet"
                description="Add a monthly, quarterly, or annual retainer to track renewals and send payment reminders."
                ctaLabel="Add retainer"
                onCtaClick={() => setNewRetainerOpen(true)}
              />
            ) : (
              <div className="space-y-3">
                {retainers.map((r) => {
                  const due = formatRelativeDue(r.next_due_at);
                  return (
                    <article key={r.id} className="surface-card rounded-xl p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-semibold text-slate-900">{r.title}</h3>
                          <p className="mt-0.5 text-sm text-slate-600">
                            <span className="font-mono tabular-nums font-semibold text-slate-900">
                              {formatCurrency(r.amount_cents, r.currency)}
                            </span>
                            <span className="text-slate-500">
                              {formatCadenceShort(r.cadence)}
                            </span>
                            {r.invoice_note && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="text-xs text-slate-500">{r.invoice_note}</span>
                              </>
                            )}
                          </p>
                        </div>
                        <StatusPill status={r.status} kind="retainer" />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100">
                        <p
                          className={`text-xs font-mono tabular-nums ${
                            due.isOverdue && !r.reminders_paused
                              ? 'text-red-700 font-medium'
                              : 'text-slate-500'
                          }`}
                        >
                          {due.label} · {formatAbsoluteDate(r.next_due_at)}
                          {r.last_reminded_at
                            ? ` · Reminded ${formatTimeAgo(r.last_reminded_at)}`
                            : ''}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5">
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
                            onClick={() => void handleMarkRetainerPaid(r)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Mark paid
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={r.reminders_paused ? 'Resume reminders' : 'Pause reminders'}
                            onClick={() => void handleToggleRetainerPause(r)}
                          >
                            {r.reminders_paused ? (
                              <PlayCircle className="h-4 w-4 text-emerald-700" />
                            ) : (
                              <PauseCircle className="h-4 w-4 text-slate-500" />
                            )}
                          </Button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Activity Timeline */}
        <section className="lg:col-span-5 surface-card rounded-xl overflow-hidden">
          <div className="border-b border-slate-200/85 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Activity timeline</h2>
          </div>
          {activity.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              No client activity recorded yet.
            </div>
          ) : (
            <div className="px-5 py-4">
              <ol className="relative space-y-4 pl-5 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                {activity.map((evt) => (
                  <li key={evt.id} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[19px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-slate-300 ring-1 ring-slate-200"
                    />
                    <p className="text-sm text-slate-800 leading-snug">{evt.humanized}</p>
                    <p className="mt-1 text-xs font-mono tabular-nums text-slate-500">
                      {formatTimeAgo(evt.created_at)}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      </div>

      <ShareLinkDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        clientName={client.name}
        contactEmail={client.email}
        contactPhone={client.phone}
        engagementName={engagements[0]?.name}
        token={client.primary_upload_token}
      />

      <NewEngagementModal
        open={newEngagementOpen}
        onClose={() => setNewEngagementOpen(false)}
        defaultClientId={client.id}
        onCreated={() => void load()}
      />

      <NewRetainerModal
        open={newRetainerOpen}
        onClose={() => setNewRetainerOpen(false)}
        defaultClientId={client.id}
        onCreated={() => void load()}
      />

      <RetainerReminderDialog
        retainer={reminderTarget}
        onClose={() => setReminderTarget(null)}
        onConfirmRemind={handleRetainerRemind}
      />
    </div>
  );
}
