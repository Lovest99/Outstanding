import React, { useState } from 'react';
import { Bell, CheckCircle2, UserCheck, X } from 'lucide-react';
import type { TeamMember } from '@/packages/core/schemas/outstanding';
import { Button, Select } from '@/packages/ui';

export interface BulkActionsBarProps {
  selectedCount: number;
  team: TeamMember[];
  busy?: boolean;
  onRemind: () => void;
  onComplete: () => void;
  onReassign: (assigneeId: string | null) => void;
  onClear: () => void;
}

export function BulkActionsBar({
  selectedCount,
  team,
  busy = false,
  onRemind,
  onComplete,
  onReassign,
  onClear,
}: BulkActionsBarProps) {
  const [assigneeId, setAssigneeId] = useState('');

  if (selectedCount === 0) return null;

  return (
    <div
      role="region"
      aria-label="Bulk selection actions"
      className="no-print animate-toast-in fixed bottom-[66px] md:bottom-5 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-3xl rounded-xl border border-slate-700/70 bg-slate-900 text-white shadow-2xl px-3.5 sm:px-4 py-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex items-center justify-between sm:justify-start gap-2.5">
          <span className="text-sm font-medium font-mono tabular-nums">
            {selectedCount} {selectedCount === 1 ? 'item' : 'items'} selected
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClear}
            className="text-slate-300 hover:text-white hover:bg-slate-800 px-2 min-h-[36px] sm:min-h-[30px]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Clear
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={onRemind}
            disabled={busy}
            className="flex-1 sm:flex-none"
          >
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            Remind
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={onComplete}
            disabled={busy}
            className="flex-1 sm:flex-none"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Complete
          </Button>
          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <div className="flex-1 sm:w-36">
              <Select
                aria-label="Bulk reassign member"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                options={[
                  { value: '', label: 'Reassign to…' },
                  ...team.map((m) => ({ value: m.id, label: m.name })),
                ]}
                className="min-h-[40px] sm:min-h-[34px] py-1 text-xs text-slate-900"
              />
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy || !assigneeId}
              onClick={() => {
                onReassign(assigneeId || null);
                setAssigneeId('');
              }}
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Apply
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
