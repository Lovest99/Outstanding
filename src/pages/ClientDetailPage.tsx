import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Plus, Send } from 'lucide-react';
import type { ClientDetail } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import { formatTimeAgo } from '@/packages/core/utils/date';
import {
  Button,
  CardSkeleton,
  EmptyState,
  ProgressBar,
  Skeleton,
  StatusPill,
} from '@/packages/ui';
import { NewEngagementModal } from '@/src/components/NewEngagementModal';
import { ShareLinkDialog } from '@/src/components/ShareLinkDialog';

export function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<ClientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [newEngagementOpen, setNewEngagementOpen] = useState(false);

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

  const { client, engagements, activity } = detail;
  const totalCompleted = engagements.reduce((sum, e) => sum + e.completed_items, 0);
  const totalOpen = engagements.reduce((sum, e) => sum + e.outstanding_items, 0);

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

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {client.primary_upload_token && (
              <Link
                to={`/p/${client.primary_upload_token}`}
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-slate-50 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Portal
              </Link>
            )}
            <Button variant="secondary" onClick={() => setShareOpen(true)}>
              <Send className="h-4 w-4" aria-hidden="true" />
              Send link
            </Button>
            <Button variant="primary" onClick={() => setNewEngagementOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add engagement
            </Button>
          </div>
        </div>
      </div>

      {/* Compact Client Summary Strip */}
      <div className="surface-card grid grid-cols-3 divide-x divide-slate-200/85 rounded-xl">
        <div className="px-4 sm:px-5 py-3.5">
          <p className="text-xs text-slate-500">Engagements</p>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {engagements.length}
          </p>
        </div>
        <div className="px-4 sm:px-5 py-3.5">
          <p className="text-xs text-slate-500">Outstanding</p>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {totalOpen}
          </p>
        </div>
        <div className="px-4 sm:px-5 py-3.5">
          <p className="text-xs text-slate-500">Completed</p>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-emerald-700">
            {totalCompleted}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Engagements List */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Engagements ({engagements.length})
            </h2>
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
    </div>
  );
}
