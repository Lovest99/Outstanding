const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function formatAbsoluteDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatRelativeDue(isoDate: string, now = new Date()): {
  label: string;
  isOverdue: boolean;
  daysOverdue: number;
} {
  const due = new Date(isoDate);
  if (Number.isNaN(due.getTime())) {
    return { label: 'No due date', isOverdue: false, daysOverdue: 0 };
  }
  const diffDays = Math.round((due.getTime() - now.getTime()) / MS_PER_DAY);
  if (diffDays < 0) {
    const overdue = Math.abs(diffDays);
    return {
      label: overdue === 1 ? '1d overdue' : `${overdue}d overdue`,
      isOverdue: true,
      daysOverdue: overdue,
    };
  }
  if (diffDays === 0) {
    return { label: 'Due today', isOverdue: false, daysOverdue: 0 };
  }
  if (diffDays === 1) {
    return { label: 'Due tomorrow', isOverdue: false, daysOverdue: 0 };
  }
  return { label: `Due in ${diffDays}d`, isOverdue: false, daysOverdue: 0 };
}

export function formatTimeAgo(isoDate: string, now = new Date()): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatAbsoluteDate(isoDate);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatCurrency(cents: number, currency = 'USD'): string {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  }
}

export function formatCadenceShort(cadence: 'monthly' | 'quarterly' | 'annual'): string {
  if (cadence === 'monthly') return '/mo';
  if (cadence === 'quarterly') return '/qtr';
  return '/yr';
}

