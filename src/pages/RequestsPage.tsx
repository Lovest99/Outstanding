import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, Paperclip, Search } from 'lucide-react';
import {
  REQUEST_STATUSES,
  type Client,
  type RequestItem,
  type RequestStatus,
  type TeamMember,
} from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import { formatAbsoluteDate, formatRelativeDue } from '@/packages/core/utils/date';
import {
  Button,
  CardSkeleton,
  Checkbox,
  EmptyState,
  Input,
  KanbanBoard,
  Modal,
  REQUEST_STATUS_META,
  SegmentedControl,
  Select,
  StatusPill,
  Textarea,
  useToast,
} from '@/packages/ui';
import { BulkActionsBar } from '@/src/components/BulkActionsBar';
import { ItemDetailDrawer } from '@/src/components/ItemDetailDrawer';

export function RequestsPage() {
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [items, setItems] = useState<RequestItem[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  const [desktopView, setDesktopView] = useState<'board' | 'list'>('board');
  const [search, setSearch] = useState('');
  const [clientFilter, setClientFilter] = useState(() => searchParams.get('client_id') ?? 'all');
  const [dueRange, setDueRange] = useState(() => searchParams.get('due_range') ?? 'all');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') ?? 'all');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Rejection reason prompt modal when dragging/switching into 'rejected'
  const [pendingRejectItem, setPendingRejectItem] = useState<RequestItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState<string | null>(null);

  // Keep URL query synced with filters
  useEffect(() => {
    const next = new URLSearchParams();
    if (clientFilter !== 'all') next.set('client_id', clientFilter);
    if (dueRange !== 'all') next.set('due_range', dueRange);
    if (statusFilter !== 'all') next.set('status', statusFilter);
    setSearchParams(next, { replace: true });
  }, [clientFilter, dueRange, statusFilter, setSearchParams]);

  const load = useCallback(async () => {
    try {
      const [reqs, clientList, settings] = await Promise.all([
        outstandingApi.getRequests({
          client_id: clientFilter,
          due_range: dueRange,
          status: statusFilter,
        }),
        outstandingApi.getClients(),
        outstandingApi.getSettings(),
      ]);
      setItems(reqs);
      setClients(clientList);
      setTeam(settings.team);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not load requests',
        description: err instanceof Error ? err.message : 'Refresh the page to try again.',
      });
    } finally {
      setLoading(false);
    }
  }, [clientFilter, dueRange, statusFilter, pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const commitStatusChange = async (
    item: RequestItem,
    nextStatus: RequestStatus,
    reason?: string | null
  ) => {
    const previous = items;
    const optimistic: RequestItem = {
      ...item,
      status: nextStatus,
      rejection_reason: nextStatus === 'rejected' ? reason ?? null : null,
    };
    setItems((curr) => curr.map((i) => (i.id === item.id ? optimistic : i)));

    try {
      const saved = await outstandingApi.updateRequestStatus(item.id, nextStatus, reason);
      setItems((curr) => curr.map((i) => (i.id === saved.id ? saved : i)));
      pushToast({
        tone: 'success',
        title: `Moved to ${REQUEST_STATUS_META[nextStatus].label}`,
        description: item.label,
      });
    } catch (err) {
      setItems(previous);
      pushToast({
        tone: 'error',
        title: 'Status change reverted',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleStatusChange = (item: RequestItem, nextStatus: RequestStatus) => {
    if (nextStatus === 'rejected') {
      setPendingRejectItem(item);
      setRejectionReason(item.rejection_reason ?? '');
      setRejectionError(null);
      return;
    }
    void commitStatusChange(item, nextStatus, null);
  };

  const handleConfirmReject = () => {
    if (!pendingRejectItem) return;
    if (!rejectionReason.trim()) {
      setRejectionError('Tell the client what is missing or needs to be resubmitted.');
      return;
    }
    const target = pendingRejectItem;
    const reason = rejectionReason.trim();
    setPendingRejectItem(null);
    void commitStatusChange(target, 'rejected', reason);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const runBulkAction = async (
    action: 'remind' | 'complete' | 'reassign',
    assigneeId?: string | null
  ) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const previous = items;

    if (action === 'complete') {
      setItems((curr) =>
        curr.map((i) =>
          selectedIds.has(i.id)
            ? { ...i, status: 'complete', rejection_reason: null }
            : i
        )
      );
    } else if (action === 'reassign') {
      const member = team.find((m) => m.id === assigneeId) ?? null;
      setItems((curr) =>
        curr.map((i) =>
          selectedIds.has(i.id)
            ? { ...i, assignee_id: member?.id ?? null, assignee_name: member?.name ?? null }
            : i
        )
      );
    }

    setBulkBusy(true);
    try {
      const res = await outstandingApi.bulkUpdateRequests({
        item_ids: ids,
        action,
        assignee_id: assigneeId,
      });
      const map = new Map(res.updated.map((u) => [u.id, u]));
      setItems((curr) => curr.map((i) => map.get(i.id) ?? i));
      setSelectedIds(new Set());
      pushToast({
        tone: 'success',
        title:
          action === 'complete'
            ? `Completed ${ids.length} requests`
            : action === 'remind'
            ? `Sent reminders for ${ids.length} requests`
            : `Reassigned ${ids.length} requests`,
      });
    } catch (err) {
      setItems(previous);
      pushToast({
        tone: 'error',
        title: 'Bulk action rolled back',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setBulkBusy(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.client_name.toLowerCase().includes(q) ||
        i.engagement_name.toLowerCase().includes(q) ||
        (i.assignee_name && i.assignee_name.toLowerCase().includes(q))
    );
  }, [items, search]);

  const hasFilters =
    search.trim().length > 0 ||
    clientFilter !== 'all' ||
    dueRange !== 'all' ||
    statusFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setClientFilter('all');
    setDueRange('all');
    setStatusFilter('all');
  };

  const allSelected =
    filteredItems.length > 0 && filteredItems.every((i) => selectedIds.has(i.id));
  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const item of filteredItems) next.delete(item.id);
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const item of filteredItems) next.add(item.id);
        return next;
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900">
            Document <span className="text-gradient-brand">requests</span>
          </h1>
          <p className="mt-1 text-base sm:text-sm text-slate-600">
            Review uploaded client documents across every engagement. Drag cards between columns to update status.
          </p>
        </div>

        <div className="hidden lg:block shrink-0">
          <SegmentedControl
            ariaLabel="Switch requests layout"
            value={desktopView}
            onChange={setDesktopView}
            options={[
              { value: 'board', label: 'Board' },
              { value: 'list', label: 'Table' },
            ]}
          />
        </div>
      </div>

      {/* Filters */}
      <div className="surface-card p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <Input
            label="Search"
            placeholder="W-2, client, or assignee…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leadingIcon={<Search className="h-4 w-4" />}
          />
          <Select
            label="Client"
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All clients' },
              ...clients.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
          <Select
            label="Due range"
            value={dueRange}
            onChange={(e) => setDueRange(e.target.value)}
            options={[
              { value: 'all', label: 'Any due date' },
              { value: 'overdue', label: 'Overdue' },
              { value: '7d', label: 'Due within 7 days' },
              { value: '30d', label: 'Due within 30 days' },
            ]}
          />
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All statuses' },
              ...REQUEST_STATUSES.map((s) => ({
                value: s,
                label: REQUEST_STATUS_META[s].label,
              })),
            ]}
          />
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-0.5">
          <span className="font-mono tabular-nums">
            Showing {filteredItems.length} {filteredItems.length === 1 ? 'request' : 'requests'}
          </span>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters} className="min-h-[30px] text-xs">
              Reset filters
            </Button>
          )}
        </div>
      </div>

      {/* Board / Desktop Table / Mobile Grouped List */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : filteredItems.length === 0 ? (
        <EmptyState
          title={hasFilters ? 'No requests match these filters' : 'No document requests yet'}
          description={
            hasFilters
              ? 'Reset your search, client, due range, or status filters to see all open requests.'
              : 'Create an engagement and apply a checklist template to start tracking client documents.'
          }
          ctaLabel={hasFilters ? 'Reset filters' : undefined}
          onCtaClick={hasFilters ? resetFilters : undefined}
        />
      ) : desktopView === 'list' ? (
        <>
          {/* Desktop Dense Table View */}
          <div className="hidden lg:block surface-card overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-medium text-slate-600">
                  <th className="px-4 py-3 w-10">
                    <Checkbox
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      ariaLabel="Select all requests"
                      className="min-h-[24px]"
                    />
                  </th>
                  <th className="px-4 py-3">Document request</th>
                  <th className="px-4 py-3">Client / Engagement</th>
                  <th className="px-4 py-3">Due</th>
                  <th className="px-4 py-3 text-right">Files</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredItems.map((item) => {
                  const due = formatRelativeDue(item.due_at);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <Checkbox
                          checked={selectedIds.has(item.id)}
                          onChange={() => toggleSelect(item.id)}
                          ariaLabel={`Select ${item.label}`}
                          className="min-h-[24px]"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            onClick={() => setDrawerItemId(item.id)}
                            className="px-0 py-0 min-h-0 h-auto text-left font-medium text-slate-900 hover:bg-transparent hover:text-[#1E3A5F]"
                          >
                            {item.label}
                          </Button>
                        </div>
                        {item.rejection_reason && item.status === 'rejected' && (
                          <p className="mt-1 text-xs text-red-700 line-clamp-1">
                            {item.rejection_reason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-800">{item.client_name}</p>
                        <p className="text-xs text-slate-500">
                          {item.engagement_name}
                          {item.assignee_name ? ` · ${item.assignee_name}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs">
                        <span
                          className={
                            due.isOverdue && item.status !== 'complete'
                              ? 'text-red-700 font-medium'
                              : 'text-slate-600'
                          }
                        >
                          {due.label}
                        </span>
                        <span className="block text-slate-400">
                          {formatAbsoluteDate(item.due_at)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 justify-end">
                          <Paperclip className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          {item.upload_count}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <StatusPill status={item.status} />
                          <div className="w-32">
                            <Select
                              aria-label={`Change status for ${item.label}`}
                              value={item.status}
                              onChange={(e) => handleStatusChange(item, e.target.value as RequestStatus)}
                              options={REQUEST_STATUSES.map((s) => ({
                                value: s,
                                label: REQUEST_STATUS_META[s].label,
                              }))}
                              className="min-h-[30px] py-1 text-xs"
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDrawerItemId(item.id)}
                          aria-label={`Inspect ${item.label}`}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile still uses KanbanBoard's sticky grouped list */}
          <div className="lg:hidden">
            <KanbanBoard
              items={filteredItems}
              selectedIds={selectedIds}
              onToggleSelect={toggleSelect}
              onStatusChange={handleStatusChange}
              onItemClick={(item) => setDrawerItemId(item.id)}
            />
          </div>
        </>
      ) : (
        <KanbanBoard
          items={filteredItems}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onStatusChange={handleStatusChange}
          onItemClick={(item) => setDrawerItemId(item.id)}
        />
      )}

      {/* Bulk Actions Bar */}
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
        itemIds={filteredItems.map((i) => i.id)}
        onSelectItem={setDrawerItemId}
        team={team}
        onClose={() => setDrawerItemId(null)}
        onItemUpdated={(updated) =>
          setItems((curr) => curr.map((i) => (i.id === updated.id ? updated : i)))
        }
      />

      {/* Rejection Reason Modal */}
      <Modal
        open={Boolean(pendingRejectItem)}
        onClose={() => setPendingRejectItem(null)}
        title="Reject document"
        description={
          pendingRejectItem
            ? `Tell ${pendingRejectItem.client_name} why "${pendingRejectItem.label}" needs to be resubmitted.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPendingRejectItem(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleConfirmReject}>
              Mark rejected
            </Button>
          </>
        }
      >
        <Textarea
          label="Rejection reason"
          placeholder="e.g. Page 2 is cut off — please upload the full statement including the summary total."
          value={rejectionReason}
          onChange={(e) => setRejectionReason(e.target.value)}
          error={rejectionError ?? undefined}
        />
      </Modal>
    </div>
  );
}
