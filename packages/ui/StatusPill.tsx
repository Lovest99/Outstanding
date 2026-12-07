import React from 'react';
import {
  AlertCircle,
  ArrowUpCircle,
  CheckCircle2,
  Clock,
  Eye,
  PauseCircle,
  Archive,
} from 'lucide-react';
import type {
  ClientStatus,
  EngagementStatus,
  RequestStatus,
  RetainerStatus,
} from '@/packages/core/schemas/outstanding';
import { cn } from './cn';

interface StatusMeta {
  label: string;
  className: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const REQUEST_STATUS_META: Record<RequestStatus, StatusMeta> = {
  requested: {
    label: 'Requested',
    className: 'bg-slate-100 text-slate-700 border-slate-200/90',
    icon: Clock,
  },
  uploaded: {
    label: 'Uploaded',
    className: 'bg-blue-50 text-blue-800 border-blue-200/90',
    icon: ArrowUpCircle,
  },
  in_review: {
    label: 'In review',
    className: 'bg-amber-50 text-amber-900 border-amber-200/90',
    icon: Eye,
  },
  rejected: {
    label: 'Rejected',
    className: 'bg-red-50 text-red-800 border-red-200/90',
    icon: AlertCircle,
  },
  complete: {
    label: 'Complete',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200/90',
    icon: CheckCircle2,
  },
};

const ENGAGEMENT_STATUS_META: Record<EngagementStatus, StatusMeta> = {
  active: {
    label: 'Active',
    className: 'bg-blue-50 text-blue-800 border-blue-200/90',
    icon: ArrowUpCircle,
  },
  in_review: {
    label: 'In review',
    className: 'bg-amber-50 text-amber-900 border-amber-200/90',
    icon: Eye,
  },
  completed: {
    label: 'Complete',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200/90',
    icon: CheckCircle2,
  },
  paused: {
    label: 'Paused',
    className: 'bg-slate-100 text-slate-700 border-slate-200/90',
    icon: PauseCircle,
  },
};

const CLIENT_STATUS_META: Record<ClientStatus, StatusMeta> = {
  active: {
    label: 'Active',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200/90',
    icon: CheckCircle2,
  },
  archived: {
    label: 'Archived',
    className: 'bg-slate-100 text-slate-600 border-slate-200/90',
    icon: Archive,
  },
};

export const RETAINER_STATUS_META: Record<RetainerStatus, StatusMeta> = {
  upcoming: {
    label: 'Upcoming',
    className: 'bg-slate-100 text-slate-700 border-slate-200/90',
    icon: Clock,
  },
  due: {
    label: 'Due soon',
    className: 'bg-amber-50 text-amber-900 border-amber-200/90',
    icon: Clock,
  },
  overdue: {
    label: 'Overdue',
    className: 'bg-red-50 text-red-800 border-red-200/90',
    icon: AlertCircle,
  },
  reminded: {
    label: 'Reminded',
    className: 'bg-blue-50 text-blue-800 border-blue-200/90',
    icon: ArrowUpCircle,
  },
  paid: {
    label: 'Paid',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200/90',
    icon: CheckCircle2,
  },
  paused: {
    label: 'Paused',
    className: 'bg-slate-100 text-slate-600 border-slate-200/90',
    icon: PauseCircle,
  },
};

export interface StatusPillProps {
  status: RequestStatus | EngagementStatus | ClientStatus | RetainerStatus;
  kind?: 'request' | 'engagement' | 'client' | 'retainer';
  className?: string;
}

export function StatusPill({ status, kind = 'request', className }: StatusPillProps) {
  let meta: StatusMeta;
  if (kind === 'engagement') {
    meta = ENGAGEMENT_STATUS_META[status as EngagementStatus] ?? REQUEST_STATUS_META.requested;
  } else if (kind === 'client') {
    meta = CLIENT_STATUS_META[status as ClientStatus] ?? CLIENT_STATUS_META.active;
  } else if (kind === 'retainer') {
    meta = RETAINER_STATUS_META[status as RetainerStatus] ?? RETAINER_STATUS_META.upcoming;
  } else {
    meta = REQUEST_STATUS_META[status as RequestStatus] ?? REQUEST_STATUS_META.requested;
  }

  const Icon = meta.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 leading-5',
        meta.className,
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0 opacity-80" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
