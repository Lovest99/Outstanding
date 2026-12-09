import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Send,
} from 'lucide-react';
import {
  REQUEST_STATUSES,
  type RequestItem,
  type RequestStatus,
  type TeamMember,
} from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import {
  formatAbsoluteDate,
  formatBytes,
  formatRelativeDue,
  formatTimeAgo,
} from '@/packages/core/utils/date';
import {
  Button,
  Drawer,
  REQUEST_STATUS_META,
  Select,
  Skeleton,
  StatusPill,
  Textarea,
  useToast,
} from '@/packages/ui';

function decodeBase64Preview(dataUrl?: string, mimeType?: string): string | null {
  if (!dataUrl || !mimeType) return null;
  if (!mimeType.startsWith('text/')) return null;
  const parts = dataUrl.split(',');
  if (parts.length < 2) return null;
  try {
    const decoded = atob(parts[1]);
    return decoded.slice(0, 320);
  } catch {
    return null;
  }
}

export interface ItemDetailDrawerProps {
  itemId: string | null;
  itemIds?: string[];
  onSelectItem?: (id: string) => void;
  team: TeamMember[];
  onClose: () => void;
  onItemUpdated: (updated: RequestItem) => void;
}

export function ItemDetailDrawer({
  itemId,
  itemIds,
  onSelectItem,
  team,
  onClose,
  onItemUpdated,
}: ItemDetailDrawerProps) {
  const { pushToast } = useToast();
  const [item, setItem] = useState<RequestItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<RequestStatus>('requested');
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState<string | null>(null);
  const [noteBody, setNoteBody] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const [reminding, setReminding] = useState(false);

  useEffect(() => {
    if (!itemId) {
      setItem(null);
      return;
    }
    let active = true;
    setLoading(true);
    setRejectionError(null);
    outstandingApi
      .getRequestItem(itemId)
      .then((data) => {
        if (!active) return;
        setItem(data);
        setPendingStatus(data.status);
        setRejectionReason(data.rejection_reason ?? '');
      })
      .catch(() => {
        if (active) {
          pushToast({
            tone: 'error',
            title: 'Could not load request details',
            description: 'Close and try opening this item again.',
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [itemId, pushToast]);

  const applyStatusChange = async (nextStatus: RequestStatus, reason?: string | null) => {
    if (!item) return;
    if (nextStatus === 'rejected' && !reason?.trim()) {
      setRejectionError('Explain what is missing or needs to be corrected so the client can resubmit.');
      return;
    }
    setRejectionError(null);
    setPendingStatus(nextStatus);
    const previous = item;
    const optimistic: RequestItem = {
      ...item,
      status: nextStatus,
      rejection_reason: nextStatus === 'rejected' ? reason?.trim() ?? null : null,
    };
    setItem(optimistic);
    onItemUpdated(optimistic);

    try {
      const saved = await outstandingApi.updateRequestStatus(item.id, nextStatus, reason);
      setItem(saved);
      setPendingStatus(saved.status);
      onItemUpdated(saved);
      pushToast({
        tone: 'success',
        title: `Marked as ${REQUEST_STATUS_META[nextStatus].label}`,
      });
    } catch (err) {
      setItem(previous);
      setPendingStatus(previous.status);
      onItemUpdated(previous);
      pushToast({
        tone: 'error',
        title: 'Status change reverted',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleSendReminder = async () => {
    if (!item) return;
    setReminding(true);
    try {
      const res = await outstandingApi.remindRequestItem(item.id);
      setItem(res.item);
      onItemUpdated(res.item);
      pushToast({
        tone: 'success',
        title: `Reminder sent to ${item.client_name}`,
        description: `Followed up on "${item.label}".`,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Reminder failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setReminding(false);
    }
  };

  const handleAssigneeChange = async (assigneeId: string) => {
    if (!item) return;
    const previous = item;
    const member = team.find((m) => m.id === assigneeId) ?? null;
    const optimistic: RequestItem = {
      ...item,
      assignee_id: member?.id ?? null,
      assignee_name: member?.name ?? null,
    };
    setItem(optimistic);
    onItemUpdated(optimistic);
    try {
      const saved = await outstandingApi.reassignRequestItem(item.id, assigneeId || null);
      setItem(saved);
      onItemUpdated(saved);
      pushToast({
        tone: 'success',
        title: member ? `Reassigned to ${member.name}` : 'Assignee cleared',
      });
    } catch {
      setItem(previous);
      onItemUpdated(previous);
      pushToast({
        tone: 'error',
        title: 'Reassignment failed',
        description: 'Changes were rolled back. Please try again.',
      });
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    if (!noteBody.trim()) {
      setNoteError('Write a note before posting.');
      return;
    }
    setNoteError(null);
    setSavingNote(true);
    try {
      const note = await outstandingApi.addItemNote(item.id, noteBody.trim());
      const updated: RequestItem = {
        ...item,
        notes: [note, ...(item.notes ?? [])],
      };
      setItem(updated);
      onItemUpdated(updated);
      setNoteBody('');
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : 'Could not save note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDownload = (filename: string, dataUrl?: string) => {
    if (!dataUrl) {
      pushToast({
        tone: 'info',
        title: 'Preview file unavailable',
        description: 'No downloadable payload is attached to this record.',
      });
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const due = item ? formatRelativeDue(item.due_at) : null;
  const currentIdx = itemId && itemIds ? itemIds.indexOf(itemId) : -1;
  const hasPrev = currentIdx > 0 && Boolean(onSelectItem);
  const hasNext =
    currentIdx >= 0 && Boolean(itemIds && currentIdx < itemIds.length - 1) && Boolean(onSelectItem);

  useEffect(() => {
    if (!itemId || !itemIds || !onSelectItem || currentIdx < 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditing =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable;
      if (isEditing) return;

      if ((e.key === '[' || (e.altKey && e.key === 'ArrowLeft')) && hasPrev) {
        e.preventDefault();
        onSelectItem(itemIds[currentIdx - 1]);
      } else if ((e.key === ']' || (e.altKey && e.key === 'ArrowRight')) && hasNext) {
        e.preventDefault();
        onSelectItem(itemIds[currentIdx + 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [itemId, itemIds, onSelectItem, currentIdx, hasPrev, hasNext]);

  return (
    <Drawer
      open={Boolean(itemId)}
      onClose={onClose}
      title={item?.label ?? 'Request details'}
      subtitle={item ? `${item.client_name} · ${item.engagement_name}` : undefined}
    >
      {itemIds && itemIds.length > 1 && currentIdx >= 0 && onSelectItem && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-slate-200/85 bg-[#F7F8FA] px-3 py-1.5 text-xs">
          <span className="font-mono tabular-nums text-slate-600">
            Item {currentIdx + 1} of {itemIds.length}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              disabled={!hasPrev}
              aria-label="Previous request item"
              title="Previous item ([)"
              onClick={() => hasPrev && onSelectItem(itemIds[currentIdx - 1])}
              className="min-h-[32px] px-2 text-xs"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={!hasNext}
              aria-label="Next request item"
              title="Next item (])"
              onClick={() => hasNext && onSelectItem(itemIds[currentIdx + 1])}
              className="min-h-[32px] px-2 text-xs"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}

      {loading || !item ? (
        <div className="space-y-5">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Status & Quick Review Action Bar */}
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusPill status={item.status} />
              {due && (
                <span
                  className={`text-xs font-mono tabular-nums ${
                    due.isOverdue && item.status !== 'complete'
                      ? 'text-red-700 font-medium'
                      : 'text-slate-600'
                  }`}
                >
                  {due.label} · {formatAbsoluteDate(item.due_at)}
                </span>
              )}
            </div>

            {item.description && (
              <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
            )}

            {/* One-click advisory triage actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {item.status !== 'complete' && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void applyStatusChange('complete', null)}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Approve &amp; complete
                </Button>
              )}
              {item.status === 'uploaded' && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void applyStatusChange('in_review', null)}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Start review
                </Button>
              )}
              {(item.status === 'uploaded' || item.status === 'in_review') && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPendingStatus('rejected')}
                  className="text-red-700 hover:text-red-800 hover:bg-red-50 hover:border-red-200"
                >
                  <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Reject
                </Button>
              )}
              {(item.status === 'requested' || item.status === 'rejected') && (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={reminding}
                  onClick={() => void handleSendReminder()}
                >
                  <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                  Send reminder
                </Button>
              )}
            </div>
          </div>

          {/* Workflow Controls */}
          <div className="space-y-3 border-t border-slate-200/90 pt-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Status"
                value={pendingStatus}
                onChange={(e) => {
                  const next = e.target.value as RequestStatus;
                  setPendingStatus(next);
                  if (next !== 'rejected') {
                    void applyStatusChange(next, null);
                  }
                }}
                options={REQUEST_STATUSES.map((s) => ({
                  value: s,
                  label: REQUEST_STATUS_META[s].label,
                }))}
              />
              <Select
                label="Assignee"
                value={item.assignee_id ?? ''}
                onChange={(e) => void handleAssigneeChange(e.target.value)}
                options={[
                  { value: '', label: 'Unassigned' },
                  ...team.map((m) => ({ value: m.id, label: m.name })),
                ]}
              />
            </div>

            {pendingStatus === 'rejected' && (
              <div className="rounded-xl border border-red-200 bg-red-50/60 p-3.5 space-y-3">
                <Textarea
                  label="Rejection reason shown to client"
                  placeholder="Explain clearly what needs to be fixed or re-uploaded"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  error={rejectionError ?? undefined}
                  className="min-h-[76px]"
                />
                <div className="flex items-center gap-2">
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => void applyStatusChange('rejected', rejectionReason)}
                  >
                    Confirm rejection
                  </Button>
                  {item.status !== 'rejected' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setPendingStatus(item.status);
                        setRejectionError(null);
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Attachments Preview & Download */}
          <section className="border-t border-slate-200/90 pt-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Attachments ({item.attachments?.length ?? 0})
            </h3>
            {!item.attachments || item.attachments.length === 0 ? (
              <p className="text-sm text-slate-500">No files uploaded yet.</p>
            ) : (
              <div className="space-y-3">
                {item.attachments.map((att) => {
                  const isImage = att.mime_type.startsWith('image/') && att.data_url;
                  const textPreview = decodeBase64Preview(att.data_url, att.mime_type);
                  return (
                    <div
                      key={att.id}
                      className="rounded-xl border border-slate-200/90 bg-[#F7F8FA] p-3.5 space-y-2.5"
                    >
                      {isImage && (
                        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                          <img
                            src={att.data_url}
                            alt={att.filename}
                            referrerPolicy="no-referrer"
                            className="max-h-48 w-full object-contain bg-slate-100"
                          />
                        </div>
                      )}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <FileText className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">
                              {att.filename}
                            </p>
                            <p className="text-xs text-slate-500 font-mono tabular-nums">
                              {formatBytes(att.size_bytes)} · {att.uploaded_by} ·{' '}
                              {formatTimeAgo(att.uploaded_at)}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleDownload(att.filename, att.data_url)}
                          aria-label={`Download ${att.filename}`}
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Download
                        </Button>
                      </div>
                      {textPreview && (
                        <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-[11px] leading-relaxed text-slate-700 whitespace-pre-wrap">
                          {textPreview}
                        </pre>
                      )}
                      {att.note && (
                        <p className="text-xs text-slate-700 bg-white rounded-md border border-slate-200 px-2.5 py-2 leading-relaxed">
                          Client note: “{att.note}”
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Internal Notes */}
          <section className="border-t border-slate-200/90 pt-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Internal notes</h3>
            <form onSubmit={handleAddNote} className="space-y-2.5">
              <Textarea
                placeholder="Add a private note for your team… (⌘+Enter to post)"
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    void handleAddNote(e);
                  }
                }}
                error={noteError ?? undefined}
                className="min-h-[72px]"
              />
              <Button type="submit" variant="secondary" size="sm" loading={savingNote}>
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Add note
              </Button>
            </form>

            {item.notes && item.notes.length > 0 && (
              <div className="space-y-2.5 pt-1">
                {item.notes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-lg border border-slate-200/90 bg-white p-3 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-800">{note.author}</span>
                      <span className="font-mono tabular-nums">{formatTimeAgo(note.created_at)}</span>
                    </div>
                    <p className="mt-1.5 text-slate-700 leading-relaxed">{note.body}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* History Timeline */}
          <section className="border-t border-slate-200/90 pt-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">History</h3>
            {!item.history || item.history.length === 0 ? (
              <p className="text-sm text-slate-500">No history recorded yet.</p>
            ) : (
              <ol className="relative space-y-3 pl-4 before:absolute before:left-[5px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-slate-200">
                {item.history.map((evt) => (
                  <li key={evt.id} className="relative flex items-baseline justify-between gap-3 text-xs">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[14px] top-1.5 h-2 w-2 rounded-full border border-slate-300 bg-white"
                    />
                    <span className="text-slate-800 leading-snug">{evt.summary}</span>
                    <span className="font-mono tabular-nums text-slate-500 shrink-0">
                      {formatTimeAgo(evt.created_at)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}
