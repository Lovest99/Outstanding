import React, { useEffect, useState } from 'react';
import { Download, FileText, Send } from 'lucide-react';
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

export interface ItemDetailDrawerProps {
  itemId: string | null;
  team: TeamMember[];
  onClose: () => void;
  onItemUpdated: (updated: RequestItem) => void;
}

export function ItemDetailDrawer({
  itemId,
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

  return (
    <Drawer
      open={Boolean(itemId)}
      onClose={onClose}
      title={item?.label ?? 'Request details'}
      subtitle={item ? `${item.client_name} · ${item.engagement_name}` : undefined}
    >
      {loading || !item ? (
        <div className="space-y-5">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Status & Meta */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusPill status={item.status} />
              {due && (
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  {due.label} · {formatAbsoluteDate(item.due_at)}
                </span>
              )}
            </div>
            {item.description && (
              <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
            )}
          </div>

          {/* Workflow Controls */}
          <div className="space-y-3 border-t border-slate-200 pt-5">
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
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => void applyStatusChange('rejected', rejectionReason)}
                >
                  Confirm rejection
                </Button>
              </div>
            )}
          </div>

          {/* Attachments Preview & Download */}
          <section className="border-t border-slate-200 pt-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Attachments ({item.attachments?.length ?? 0})
            </h3>
            {!item.attachments || item.attachments.length === 0 ? (
              <p className="text-sm text-slate-500">No files uploaded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {item.attachments.map((att) => {
                  const isImage = att.mime_type.startsWith('image/') && att.data_url;
                  return (
                    <div
                      key={att.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2.5"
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
                      {att.note && (
                        <p className="text-xs text-slate-700 bg-white rounded-md border border-slate-200 px-2.5 py-2">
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
          <section className="border-t border-slate-200 pt-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Internal notes</h3>
            <form onSubmit={handleAddNote} className="space-y-2.5">
              <Textarea
                placeholder="Add a private note for your team…"
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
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
                    className="rounded-lg border border-slate-200 bg-white p-3 text-sm"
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

          {/* History */}
          <section className="border-t border-slate-200 pt-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">History</h3>
            {!item.history || item.history.length === 0 ? (
              <p className="text-sm text-slate-500">No history recorded yet.</p>
            ) : (
              <ol className="space-y-2.5 text-xs text-slate-600">
                {item.history.map((evt) => (
                  <li key={evt.id} className="flex items-baseline justify-between gap-3">
                    <span className="text-slate-800">{evt.summary}</span>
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
