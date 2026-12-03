import React from 'react';
import type { ClientStatus, EngagementStatus, RequestStatus } from '@/packages/core/schemas/outstanding';
import { cn } from './cn';

export const REQUEST_STATUS_META: Record<
  RequestStatus,
  { label: string; className: string }
> = {
  requested: {
    label: 'Requested',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  uploaded: {
    label: 'Uploaded',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  in_review: {
    label: 'In review',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  rejected: {
    label: 'Rejected',
    className: 'bg-red-50 text-red-700 border-red-200',
  },
  complete: {
    label: 'Complete',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

const ENGAGEMENT_STATUS_META: Record<
  EngagementStatus,
  { label: string; className: string }
> = {
  active: {
    label: 'Active',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  in_review: {
    label: 'In review',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  completed: {
    label: 'Complete',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  paused: {
    label: 'Paused',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

const CLIENT_STATUS_META: Record<
  ClientStatus,
  { label: string; className: string }
> = {
  active: {
    label: 'Active',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  archived: {
    label: 'Archived',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export interface StatusPillProps {
  status: RequestStatus | EngagementStatus | ClientStatus;
  kind?: 'request' | 'engagement' | 'client';
  className?: string;
}

export function StatusPill({ status, kind = 'request', className }: StatusPillProps) {
  let meta: { label: string; className: string };
  if (kind === 'engagement') {
    meta = ENGAGEMENT_STATUS_META[status as EngagementStatus] ?? REQUEST_STATUS_META.requested;
  } else if (kind === 'client') {
    meta = CLIENT_STATUS_META[status as ClientStatus] ?? CLIENT_STATUS_META.active;
  } else {
    meta = REQUEST_STATUS_META[status as RequestStatus] ?? REQUEST_STATUS_META.requested;
  }

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 leading-5',
        meta.className,
        className
      )}
    >
      {meta.label}
    </span>
  );
}
