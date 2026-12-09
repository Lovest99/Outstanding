import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Clock,
  Download,
  FileStack,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Send,
  UserCheck,
} from 'lucide-react';
import type {
  Engagement,
  EngagementStatus,
  RequestItem,
  TeamMember,
  Template,
} from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import { formatAbsoluteDate, formatRelativeDue, formatTimeAgo } from '@/packages/core/utils/date';
import {
  Button,
  Checkbox,
  EmptyState,
  Modal,
  ProgressBar,
  SegmentedControl,
  Select,
  Skeleton,
  StatusPill,
  TableRowSkeleton,
  useToast,
} from '@/packages/ui';
import { BulkActionsBar } from '@/src/components/BulkActionsBar';
import { ItemDetailDrawer } from '@/src/components/ItemDetailDrawer';
import { ShareLinkDialog } from '@/src/components/ShareLinkDialog';

type ChecklistFilter = 'all' | 'open' | 'in_review' | 'rejected' | 'complete';

export function EngagementDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { pushToast } = useToast();

  const [engagement, setEngagement] = useState<Engagement | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filter, setFilter] = useState<ChecklistFilter>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [applyingTemplate, setApplyingTemplate] = useState(false);
  const [reassignItem, setReassignItem] = useState<RequestItem | null>(null);
  const [reassignMemberId, setReassignMemberId] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const [eng, tplList, settings] = await Promise.all([
        outstandingApi.getEngagement(id),
        outstandingApi.getTemplates(),
        outstandingApi.getSettings(),
      ]);
      setEngagement(eng);
      setTemplates(tplList);
      setTeam(settings.team);
      if (tplList.length > 0 && !selectedTemplateId) {
        setSelectedTemplateId(tplList[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Engagement could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [id, selectedTemplateId]);

  useEffect(() => {
    void load();
  }, [load]);

  const items = engagement?.items ?? [];

  const counts = useMemo(() => {
    return {
      all: items.length,
      open: items.filter((i) => i.status === 'requested' || i.status === 'rejected').length,
      in_review: items.filter((i) => i.status === 'uploaded' || i.status === 'in_review').length,
      rejected: items.filter((i) => i.status === 'rejected').length,
      complete: items.filter((i) => i.status === 'complete').length,
    };
  }, [items]);

  const visibleItems = useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'open') return items.filter((i) => i.status === 'requested' || i.status === 'rejected');
    if (filter === 'in_review') return items.filter((i) => i.status === 'uploaded' || i.status === 'in_review');
    if (filter === 'rejected') return items.filter((i) => i.status === 'rejected');
    return items.filter((i) => i.status === 'complete');
  }, [items, filter]);

  const updateLocalItem = (updated: RequestItem) => {
    setEngagement((prev) => {
      if (!prev) return prev;
      const nextItems = (prev.items ?? []).map((item) =>
        item.id === updated.id ? updated : item
      );
      const completed = nextItems.filter((i) => i.status === 'complete').length;
      return {
        ...prev,
        items: nextItems,
        total_items: nextItems.length,
        completed_items: completed,
        outstanding_items: nextItems.length - completed,
      };
    });
  };

  const handleTogglePauseReminders = async () => {
    if (!engagement) return;
    const previous = engagement;
    const nextPaused = !engagement.reminders_paused;
    setEngagement({ ...engagement, reminders_paused: nextPaused });
    try {
      const saved = await outstandingApi.toggleEngagementReminders(engagement.id, nextPaused);
      setEngagement(saved);
      pushToast({
        tone: 'success',
        title: nextPaused ? 'Reminders paused' : 'Reminders resumed',
        description: nextPaused
          ? `Automated follow-ups are paused for ${engagement.name}.`
          : `Automated follow-ups are active for ${engagement.name}.`,
      });
    } catch (err) {
      setEngagement(previous);
      pushToast({
        tone: 'error',
        title: 'Could not update reminders',
        description: err instanceof Error ? err.message : 'Reverted to previous state.',
      });
    }
  };

  const handleSendEngagementReminder = async () => {
    if (!engagement) return;
    try {
      await outstandingApi.sendEngagementReminder(engagement.id);
      pushToast({
        tone: 'success',
        title: `Reminder sent to ${engagement.client_name}`,
        description: 'Included their direct portal link and remaining open items.',
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Reminder not sent',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleApplyTemplate = async () => {
    if (!engagement || !selectedTemplateId) return;
    setApplyingTemplate(true);
    try {
      const updated = await outstandingApi.applyTemplateToEngagement(
        engagement.id,
        selectedTemplateId
      );
      setEngagement(updated);
      setApplyModalOpen(false);
      pushToast({
        tone: 'success',
        title: 'Template applied',
        description: 'Checklist items were added to this engagement.',
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not apply template',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setApplyingTemplate(false);
    }
  };

  const handleRowComplete = async (item: RequestItem) => {
    if (item.status === 'complete') return;
    const previous = item;
    updateLocalItem({ ...item, status: 'complete', rejection_reason: null });
    try {
      const saved = await outstandingApi.updateRequestStatus(item.id, 'complete', null);
      updateLocalItem(saved);
      pushToast({
        tone: 'success',
        title: `Completed "${item.label}"`,
      });
    } catch (err) {
      updateLocalItem(previous);
      pushToast({
        tone: 'error',
        title: 'Update rolled back',
        description: err instanceof Error ? err.message : 'Could not mark item complete.',
      });
    }
  };

  const handleRowRemind = async (item: RequestItem) => {
    try {
      await outstandingApi.remindRequestItem(item.id);
      pushToast({
        tone: 'success',
        title: `Reminder sent for "${item.label}"`,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Reminder failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleConfirmReassign = async () => {
    if (!reassignItem) return;
    const previous = reassignItem;
    const member = team.find((m) => m.id === reassignMemberId) ?? null;
    updateLocalItem({
      ...reassignItem,
      assignee_id: member?.id ?? null,
      assignee_name: member?.name ?? null,
    });
    setReassignItem(null);

    try {
      const saved = await outstandingApi.reassignRequestItem(
        previous.id,
        member?.id ?? null
      );
      updateLocalItem(saved);
      pushToast({
        tone: 'success',
        title: member ? `Reassigned to ${member.name}` : 'Assignee cleared',
      });
    } catch {
      updateLocalItem(previous);
      pushToast({
        tone: 'error',
        title: 'Reassignment rolled back',
        description: 'Please try again.',
      });
    }
  };

  const handleExportPdf = () => {
    if (!engagement) return;
    window.print();
    pushToast({
      tone: 'info',
      title: 'Print / Save as PDF opened',
      description: `Use "Save as PDF" to export the checklist for ${engagement.name}.`,
    });
  };

  const handleExportCsv = async () => {
    if (!engagement) return;
    try {
      await outstandingApi.downloadEngagementExport(engagement.id, 'csv');
      pushToast({
        tone: 'success',
        title: 'Exported engagement checklist CSV',
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Export failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleStatusChange = async (nextStatus: EngagementStatus) => {
    if (!engagement || nextStatus === engagement.status) return;
    const previous = engagement;
    setEngagement({ ...engagement, status: nextStatus });
    try {
      const saved = await outstandingApi.updateEngagement(engagement.id, { status: nextStatus });
      setEngagement(saved);
      pushToast({
        tone: 'success',
        title: `Engagement marked ${nextStatus.replace('_', ' ')}`,
      });
    } catch (err) {
      setEngagement(previous);
      pushToast({
        tone: 'error',
        title: 'Status update failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleRotatePortalLink = async () => {
    if (!engagement) return;
    try {
      const updated = await outstandingApi.rotateEngagementLink(engagement.id);
      setEngagement(updated);
      pushToast({
        tone: 'success',
        title: 'Issued fresh 30-day upload link',
        description: 'Previous portal link is now replaced.',
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not rotate link',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const toggleSelect = (itemId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  };

  const allVisibleSelected =
    visibleItems.length > 0 && visibleItems.every((i) => selectedIds.has(i.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const item of visibleItems) next.delete(item.id);
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const item of visibleItems) next.add(item.id);
        return next;
      });
    }
  };

  const runBulkAction = async (
    action: 'remind' | 'complete' | 'reassign',
    assigneeId?: string | null
  ) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0 || !engagement) return;
    const previous = engagement;

    if (action === 'complete') {
      const nextItems = items.map((item) =>
        selectedIds.has(item.id)
          ? { ...item, status: 'complete' as const, rejection_reason: null }
          : item
      );
      const completed = nextItems.filter((i) => i.status === 'complete').length;
      setEngagement({
        ...engagement,
        items: nextItems,
        completed_items: completed,
        outstanding_items: nextItems.length - completed,
      });
    } else if (action === 'reassign') {
      const member = team.find((m) => m.id === assigneeId) ?? null;
      const nextItems = items.map((item) =>
        selectedIds.has(item.id)
          ? { ...item, assignee_id: member?.id ?? null, assignee_name: member?.name ?? null }
          : item
      );
      setEngagement({ ...engagement, items: nextItems });
    }

    setBulkBusy(true);
    try {
      const res = await outstandingApi.bulkUpdateRequests({
        item_ids: ids,
        action,
        assignee_id: assigneeId,
      });
      const updatedMap = new Map(res.updated.map((u) => [u.id, u]));
      setEngagement((curr) => {
        if (!curr) return curr;
        const nextItems = (curr.items ?? []).map((i) => updatedMap.get(i.id) ?? i);
        const completed = nextItems.filter((i) => i.status === 'complete').length;
        return {
          ...curr,
          items: nextItems,
          completed_items: completed,
          outstanding_items: nextItems.length - completed,
        };
      });
      setSelectedIds(new Set());
      pushToast({
        tone: 'success',
        title:
          action === 'complete'
            ? `Marked ${ids.length} items complete`
            : action === 'remind'
            ? `Sent reminders for ${ids.length} items`
            : `Reassigned ${ids.length} items`,
      });
    } catch (err) {
      setEngagement(previous);
      pushToast({
        tone: 'error',
        title: 'Bulk action rolled back',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBulkBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-32" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-8 w-72" />
            <Skeleton className="h-4 w-56" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <TableRowSkeleton columns={5} />
          <TableRowSkeleton columns={5} />
          <TableRowSkeleton columns={5} />
        </div>
      </div>
    );
  }

  if (error || !engagement) {
    return (
      <EmptyState
        title="Engagement not found"
        description={error ?? 'This engagement could not be found.'}
        ctaLabel="Back to dashboard"
        onCtaClick={() => window.history.back()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to={`/app/clients/${engagement.client_id}`}
          className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-4"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {engagement.client_name}
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900">
                {engagement.name}
              </h1>
              <StatusPill status={engagement.status} kind="engagement" />
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-base sm:text-sm text-slate-600">
              <span>
                {engagement.client_name} · {engagement.type} · {engagement.period}
              </span>
              {engagement.last_used_at && (
                <>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-slate-500">
                    <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    Portal visited {formatTimeAgo(engagement.last_used_at)}
                  </span>
                </>
              )}
              {engagement.reminders_paused && (
                <>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800">
                    <PauseCircle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                    Reminders paused
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="no-print flex flex-col lg:items-end gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-32">
                <Select
                  aria-label="Engagement status"
                  value={engagement.status}
                  onChange={(e) => void handleStatusChange(e.target.value as EngagementStatus)}
                  options={[
                    { value: 'active', label: 'Active' },
                    { value: 'in_review', label: 'In review' },
                    { value: 'completed', label: 'Completed' },
                    { value: 'paused', label: 'Paused' },
                  ]}
                  className="min-h-[36px] py-1 text-xs"
                />
              </div>
              <Button variant="secondary" size="sm" onClick={() => void handleSendEngagementReminder()}>
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                Send reminder
              </Button>
              <Button variant="primary" size="sm" onClick={() => setShareOpen(true)}>
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Share link
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={() => setApplyModalOpen(true)}>
                <FileStack className="h-3.5 w-3.5" aria-hidden="true" />
                Apply template
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void handleTogglePauseReminders()}>
                {engagement.reminders_paused ? (
                  <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {engagement.reminders_paused ? 'Resume reminders' : 'Pause reminders'}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void handleRotatePortalLink()}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Refresh link
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void handleExportCsv()}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                CSV
              </Button>
              <Button variant="ghost" size="sm" onClick={handleExportPdf}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                PDF
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Progress & Filter Strip */}
      <div className="surface-card p-5 space-y-4">
        <ProgressBar
          completed={engagement.completed_items}
          total={engagement.total_items}
        />
        {items.length > 0 && (
          <div className="no-print pt-1">
            <SegmentedControl
              ariaLabel="Filter checklist by status"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All', count: counts.all },
                { value: 'open', label: 'Open', count: counts.open },
                { value: 'in_review', label: 'In review', count: counts.in_review },
                { value: 'rejected', label: 'Rejected', count: counts.rejected },
                { value: 'complete', label: 'Complete', count: counts.complete },
              ]}
            />
          </div>
        )}
      </div>

      {/* Checklist */}
      {items.length === 0 ? (
        <EmptyState
          title="No checklist items yet"
          description="Apply one of your reusable templates to populate document requests for this engagement."
          ctaLabel="Apply template"
          onCtaClick={() => setApplyModalOpen(true)}
        />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          title="No items in this view"
          description="Switch back to All to inspect the full engagement checklist."
          ctaLabel="Show all items"
          onCtaClick={() => setFilter('all')}
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/70 px-4 sm:px-5 py-3">
            <Checkbox
              checked={allVisibleSelected}
              onChange={toggleSelectAll}
              label={`Checklist (${visibleItems.length})`}
            />
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {engagement.outstanding_items} outstanding
            </span>
          </div>

          <ul className="divide-y divide-slate-100">
            {visibleItems.map((item) => {
              const due = formatRelativeDue(item.due_at);
              return (
                <li
                  key={item.id}
                  className="px-4 sm:px-5 py-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="no-print">
                      <Checkbox
                        checked={selectedIds.has(item.id)}
                        onChange={() => toggleSelect(item.id)}
                        ariaLabel={`Select ${item.label}`}
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="ghost"
                          onClick={() => setDrawerItemId(item.id)}
                          className="px-0 py-0 min-h-0 h-auto text-left whitespace-normal font-medium text-base sm:text-sm text-slate-900 hover:bg-transparent hover:text-[#1E3A5F]"
                        >
                          {item.label}
                        </Button>
                        <StatusPill status={item.status} />
                      </div>

                      {item.description && (
                        <p className="text-sm text-slate-600 line-clamp-2">{item.description}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-500">
                        <span
                          className={
                            due.isOverdue && item.status !== 'complete'
                              ? 'text-red-700 font-medium'
                              : ''
                          }
                        >
                          {due.label} · {formatAbsoluteDate(item.due_at)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {item.upload_count} {item.upload_count === 1 ? 'upload' : 'uploads'}
                        </span>
                        {item.assignee_name && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-sans">{item.assignee_name}</span>
                          </>
                        )}
                      </div>

                      {item.rejection_reason && item.status === 'rejected' && (
                        <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 leading-relaxed">
                          Rejection reason: {item.rejection_reason}
                        </p>
                      )}
                    </div>

                    <div className="no-print hidden sm:flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleRowRemind(item)}
                      >
                        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                        Remind
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={item.status === 'complete'}
                        onClick={() => void handleRowComplete(item)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Complete
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setReassignItem(item);
                          setReassignMemberId(item.assignee_id ?? '');
                        }}
                      >
                        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Reassign
                      </Button>
                    </div>
                  </div>

                  {/* Mobile action row */}
                  <div className="no-print mt-3 pl-0 sm:pl-8 grid grid-cols-3 sm:hidden gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleRowRemind(item)}
                    >
                      Remind
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={item.status === 'complete'}
                      onClick={() => void handleRowComplete(item)}
                    >
                      Complete
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setReassignItem(item);
                        setReassignMemberId(item.assignee_id ?? '');
                      }}
                    >
                      Reassign
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Sticky Bulk Actions Bar */}
      <BulkActionsBar
        selectedCount={selectedIds.size}
        team={team}
        busy={bulkBusy}
        onRemind={() => void runBulkAction('remind')}
        onComplete={() => void runBulkAction('complete')}
        onReassign={(memberId) => void runBulkAction('reassign', memberId)}
        onClear={() => setSelectedIds(new Set())}
      />

      {/* Per-item Drawer */}
      <ItemDetailDrawer
        itemId={drawerItemId}
        itemIds={visibleItems.map((i) => i.id)}
        onSelectItem={setDrawerItemId}
        team={team}
        onClose={() => setDrawerItemId(null)}
        onItemUpdated={updateLocalItem}
      />

      {/* Apply Template Modal */}
      <Modal
        open={applyModalOpen}
        onClose={() => setApplyModalOpen(false)}
        title="Apply checklist template"
        description="Append all document requests from a template to this engagement."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setApplyModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={applyingTemplate}
              disabled={!selectedTemplateId}
              onClick={() => void handleApplyTemplate()}
            >
              Apply template
            </Button>
          </>
        }
      >
        <Select
          label="Choose template"
          value={selectedTemplateId}
          onChange={(e) => setSelectedTemplateId(e.target.value)}
          options={templates.map((t) => ({
            value: t.id,
            label: `${t.name} (${t.item_count} items)`,
          }))}
        />
      </Modal>

      {/* Reassign Modal */}
      <Modal
        open={Boolean(reassignItem)}
        onClose={() => setReassignItem(null)}
        title="Reassign request item"
        description={reassignItem ? `Choose who is responsible for reviewing "${reassignItem.label}".` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReassignItem(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void handleConfirmReassign()}>
              Save assignee
            </Button>
          </>
        }
      >
        <Select
          label="Team member"
          value={reassignMemberId}
          onChange={(e) => setReassignMemberId(e.target.value)}
          options={[
            { value: '', label: 'Unassigned' },
            ...team.map((m) => ({ value: m.id, label: `${m.name} (${m.role})` })),
          ]}
        />
      </Modal>

      {/* Share Upload Link Dialog */}
      <ShareLinkDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        clientName={engagement.client_name}
        engagementName={engagement.name}
        token={engagement.public_token}
      />
    </div>
  );
}
