import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown, ChevronRight, FileCheck2, AlertCircle, Clock, CheckCircle2 } from 'lucide-react';
import type { PublicPortalPayload, RequestItem } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import { formatAbsoluteDate, formatBytes, formatRelativeDue, formatTimeAgo } from '@/packages/core/utils/date';
import {
  Button,
  FileUpload,
  Input,
  ProgressBar,
  Skeleton,
  StatusPill,
  useToast,
  type FileUploadSubmitPayload,
} from '@/packages/ui';
import { PublicLinkShell } from '@/src/shells/PublicLinkShell';

export function PublicPortalPage() {
  const { token = '' } = useParams<{ token: string }>();
  const { pushToast } = useToast();
  const prefersReducedMotion = useReducedMotion();

  const [portal, setPortal] = useState<PublicPortalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [completedExpanded, setCompletedExpanded] = useState(false);

  // Expired state request-new-link form
  const [requestEmail, setRequestEmail] = useState('');
  const [requestingLink, setRequestingLink] = useState(false);
  const [linkRequestedMsg, setLinkRequestedMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    outstandingApi
      .getPublicPortal(token)
      .then((data) => {
        if (!active) return;
        setPortal(data);
        if (data.client?.email) setRequestEmail(data.client.email);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'We could not load your document checklist right now.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleRequestNewLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestingLink(true);
    try {
      const res = await outstandingApi.requestNewPublicLink(token, requestEmail.trim() || undefined);
      setLinkRequestedMsg(res.message);
      pushToast({
        tone: 'success',
        title: 'New link requested',
        description: res.message,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Request could not be sent',
        description: err instanceof Error ? err.message : 'Please email your advisor directly below.',
      });
    } finally {
      setRequestingLink(false);
    }
  };

  const handleUploadSubmit = async (
    item: RequestItem,
    payload: FileUploadSubmitPayload,
    onProgress: (pct: number) => void
  ) => {
    if (!portal) return;
    const previousItems = portal.items;

    // Optimistic flip to 'uploaded' immediately
    onProgress(65);
    const optimisticItem: RequestItem = {
      ...item,
      status: 'uploaded',
      rejection_reason: null,
      upload_count: item.upload_count + 1,
      attachments: [
        {
          id: `temp_${Date.now()}`,
          request_item_id: item.id,
          filename: payload.filename,
          mime_type: payload.mimeType,
          size_bytes: payload.sizeBytes,
          uploaded_by: portal.client?.contact_name ?? 'You',
          uploaded_at: new Date().toISOString(),
          note: payload.note || undefined,
        },
        ...(item.attachments ?? []),
      ],
    };

    setPortal((curr) =>
      curr
        ? {
            ...curr,
            items: curr.items.map((i) => (i.id === item.id ? optimisticItem : i)),
          }
        : curr
    );

    try {
      const res = await outstandingApi.publicUpload({
        token: portal.token,
        request_item_id: item.id,
        filename: payload.filename,
        mime_type: payload.mimeType,
        size_bytes: payload.sizeBytes,
        data_url: payload.dataUrl,
        note: payload.note || undefined,
      });
      onProgress(100);
      setPortal((curr) =>
        curr
          ? {
              ...curr,
              items: curr.items.map((i) => (i.id === res.item.id ? res.item : i)),
            }
          : curr
      );
      pushToast({
        tone: 'success',
        title: 'Document uploaded',
        description: `"${item.label}" is now with ${portal.org.name} for review.`,
      });
    } catch (err) {
      // Rollback optimistic update on failure
      setPortal((curr) => (curr ? { ...curr, items: previousItems } : curr));
      pushToast({
        tone: 'error',
        title: 'Upload failed — reverted',
        description:
          err instanceof Error
            ? err.message
            : 'Please check your internet connection and try uploading again.',
      });
      throw err;
    }
  };

  if (loading) {
    return (
      <PublicLinkShell
        orgName="Loading portal…"
        contactEmail="support@outstanding.app"
        brandColor="#1E3A5F"
      >
        <div className="space-y-5 pt-2">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      </PublicLinkShell>
    );
  }

  if (loadError || !portal) {
    return (
      <PublicLinkShell
        orgName="Document Portal"
        contactEmail="requests@alderreid.com"
        brandColor="#1E3A5F"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center space-y-4">
          <h1 className="text-xl font-semibold text-slate-900">Unable to open this page</h1>
          <p className="text-base sm:text-sm text-slate-600">
            {loadError ?? 'Please refresh or contact your advisor for assistance.'}
          </p>
          <Button variant="primary" onClick={() => window.location.reload()}>
            Try again
          </Button>
        </div>
      </PublicLinkShell>
    );
  }

  // Invalid or expired link — calm expired page with "Request a new link"
  if (portal.expired || portal.invalid || !portal.engagement || !portal.client) {
    return (
      <PublicLinkShell
        orgName={portal.org.name}
        contactEmail={portal.org.contact_email}
        brandColor={portal.org.brand_color}
        logoUrl={portal.org.logo_url}
      >
        <div className="mt-4 surface-card p-6 sm:p-7 space-y-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-700">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-semibold text-slate-900">
              This upload link has expired
            </h1>
            <p className="text-base sm:text-sm text-slate-600 leading-relaxed">
              For your security, document links expire automatically. Request a fresh link below and{' '}
              {portal.org.name} will send a new one to your inbox.
            </p>
          </div>

          {linkRequestedMsg ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{linkRequestedMsg}</span>
            </div>
          ) : (
            <form onSubmit={handleRequestNewLink} className="space-y-3.5 pt-1">
              <Input
                label="Your email address (optional)"
                type="email"
                placeholder="you@company.com"
                value={requestEmail}
                onChange={(e) => setRequestEmail(e.target.value)}
              />
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={requestingLink}
                style={{ backgroundColor: portal.org.brand_color }}
              >
                Request a new link
              </Button>
            </form>
          )}
        </div>
      </PublicLinkShell>
    );
  }

  const rejectedItems = portal.items.filter((i) => i.status === 'rejected');
  const neededItems = portal.items.filter((i) => i.status === 'requested');
  const inReviewItems = portal.items.filter(
    (i) => i.status === 'uploaded' || i.status === 'in_review'
  );
  const completeItems = portal.items.filter((i) => i.status === 'complete');
  const actionRequiredCount = rejectedItems.length + neededItems.length;

  return (
    <PublicLinkShell
      orgName={portal.org.name}
      contactEmail={portal.org.contact_email}
      brandColor={portal.org.brand_color}
      logoUrl={portal.org.logo_url}
    >
      <div className="space-y-7">
        {/* Heading + Progress Card */}
        <div className="surface-card p-5 sm:p-6 space-y-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {portal.engagement.type} · {portal.engagement.period}
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 leading-snug">
              Documents for {portal.client.name} — {portal.engagement.name}
            </h1>
          </div>

          <ProgressBar
            completed={completeItems.length}
            total={portal.items.length}
            brandColor={portal.org.brand_color}
          />

          <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200/75 bg-slate-50/75 p-2.5 text-center">
            <div>
              <p className="font-mono tabular-nums text-base font-semibold text-slate-900">
                {actionRequiredCount}
              </p>
              <p className="text-[11px] text-slate-500">Needs upload</p>
            </div>
            <div className="border-x border-slate-200/75">
              <p className="font-mono tabular-nums text-base font-semibold text-slate-900">
                {inReviewItems.length}
              </p>
              <p className="text-[11px] text-slate-500">In review</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-base font-semibold text-emerald-700">
                {completeItems.length}
              </p>
              <p className="text-[11px] text-slate-500">Complete</p>
            </div>
          </div>

          {actionRequiredCount > 0 ? (
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-slate-900 font-mono tabular-nums">
                {actionRequiredCount}
              </span>{' '}
              {actionRequiredCount === 1 ? 'document needs' : 'documents need'} your upload below.
            </p>
          ) : (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3.5 py-3 text-sm text-emerald-900"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                You are all caught up. Every requested document has been received by{' '}
                {portal.org.name}.
              </span>
            </div>
          )}
        </div>

        {/* 1. Rejected, please resubmit */}
        {rejectedItems.length > 0 && (
          <section aria-labelledby="section-rejected" className="space-y-3">
            <h2 id="section-rejected" className="text-base font-semibold text-red-800 px-0.5">
              Rejected, please resubmit ({rejectedItems.length})
            </h2>
            {rejectedItems.map((item) => {
              const due = formatRelativeDue(item.due_at);
              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-red-300 bg-white p-5 shadow-[0_1px_2px_rgba(185,28,28,0.06)] space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">{item.label}</h3>
                      {item.description && (
                        <p className="mt-1 text-base sm:text-sm text-slate-600 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                      <p className="mt-1.5 text-xs font-mono tabular-nums text-red-700">
                        {due.label} · Due {formatAbsoluteDate(item.due_at)}
                      </p>
                    </div>
                    <StatusPill status={item.status} />
                  </div>

                  {item.rejection_reason && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-900"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                      <div>
                        <p className="font-medium">Needs resubmission</p>
                        <p className="mt-0.5 leading-relaxed">{item.rejection_reason}</p>
                      </div>
                    </div>
                  )}

                  <FileUpload
                    acceptedTypes={item.accepted_types}
                    brandColor={portal.org.brand_color}
                    submitLabel="Resubmit document"
                    onSubmit={(payload, onProgress) =>
                      handleUploadSubmit(item, payload, onProgress)
                    }
                  />
                </article>
              );
            })}
          </section>
        )}

        {/* 2. Still needed */}
        <section aria-labelledby="section-needed" className="space-y-3">
          <h2 id="section-needed" className="text-base font-semibold text-slate-900 px-0.5">
            Still needed ({neededItems.length})
          </h2>
          {neededItems.length === 0 ? (
            <div className="surface-card px-5 py-7 text-center space-y-1.5">
              <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-600" aria-hidden="true" />
              <p className="text-base sm:text-sm font-medium text-slate-900">
                All requested items have been uploaded
              </p>
              <p className="text-sm text-slate-500">
                Thank you — we will email you if anything else is needed.
              </p>
            </div>
          ) : (
            neededItems.map((item) => {
              const due = formatRelativeDue(item.due_at);
              return (
                <article
                  key={item.id}
                  className="surface-card p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">{item.label}</h3>
                      {item.description && (
                        <p className="mt-1 text-base sm:text-sm text-slate-600 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                      <p
                        className={`mt-1.5 text-xs font-mono tabular-nums ${
                          due.isOverdue ? 'text-red-700 font-medium' : 'text-slate-500'
                        }`}
                      >
                        {due.label} · Due {formatAbsoluteDate(item.due_at)}
                      </p>
                    </div>
                    <StatusPill status={item.status} />
                  </div>

                  <FileUpload
                    acceptedTypes={item.accepted_types}
                    brandColor={portal.org.brand_color}
                    submitLabel="Submit document"
                    onSubmit={(payload, onProgress) =>
                      handleUploadSubmit(item, payload, onProgress)
                    }
                  />
                </article>
              );
            })
          )}
        </section>

        {/* 3. Uploaded, in review */}
        {inReviewItems.length > 0 && (
          <section aria-labelledby="section-review" className="space-y-3">
            <h2 id="section-review" className="text-base font-semibold text-slate-900 px-0.5">
              Uploaded, in review ({inReviewItems.length})
            </h2>
            {inReviewItems.map((item) => {
              const latest = item.attachments?.[0];
              return (
                <article
                  key={item.id}
                  className="surface-card p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-medium text-slate-900">{item.label}</h3>
                      {item.description && (
                        <p className="mt-0.5 text-sm text-slate-500">{item.description}</p>
                      )}
                    </div>
                    <StatusPill status={item.status} />
                  </div>
                  {latest && (
                    <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-700">
                        <span className="inline-flex items-center gap-2 min-w-0 font-medium">
                          <FileCheck2 className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
                          <span className="truncate">{latest.filename}</span>
                        </span>
                        <span className="font-mono tabular-nums text-slate-500 shrink-0">
                          {formatBytes(latest.size_bytes)} · {formatTimeAgo(latest.uploaded_at)}
                        </span>
                      </div>
                      {latest.note && (
                        <p className="text-xs text-slate-600 pl-6">Note: “{latest.note}”</p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {/* 4. Complete (collapsed by default) */}
        {completeItems.length > 0 && (
          <section aria-labelledby="section-complete" className="space-y-3">
            <Button
              variant="ghost"
              fullWidth
              aria-expanded={completedExpanded}
              onClick={() => setCompletedExpanded((v) => !v)}
              className="justify-between px-4 py-3.5 surface-card hover:bg-slate-50 text-slate-900"
            >
              <span id="section-complete" className="text-base sm:text-sm font-semibold">
                Complete ({completeItems.length})
              </span>
              {completedExpanded ? (
                <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
              )}
            </Button>

            <AnimatePresence initial={false}>
              {completedExpanded && (
                <motion.div
                  key="complete-list"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: 'easeOut' }}
                  className="space-y-2.5"
                >
                  {completeItems.map((item) => (
                    <article
                      key={item.id}
                      className="surface-card px-5 py-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <h3 className="text-base sm:text-sm font-medium text-slate-800 truncate">
                          {item.label}
                        </h3>
                        <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                          Approved · {formatAbsoluteDate(item.completed_at ?? item.updated_at)}
                        </p>
                      </div>
                      <StatusPill status="complete" />
                    </article>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        )}
      </div>
    </PublicLinkShell>
  );
}
