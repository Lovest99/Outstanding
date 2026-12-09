import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Briefcase, FileStack, Home, LayoutDashboard, Repeat, Search, Users, BarChart3, Settings, KanbanSquare, ExternalLink } from 'lucide-react';
import type { Client, Template } from '@/packages/core/schemas/outstanding';
import { outstandingApi } from '@/packages/core/api-client/outstanding';
import { Button, Input, cn } from '@/packages/ui';
import { useOrg } from '@/src/context/OrgContext';

interface CommandItem {
  id: string;
  group: 'Navigation' | 'Clients' | 'Templates';
  label: string;
  meta?: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STATIC_NAV_COMMANDS: CommandItem[] = [
  { id: 'nav-dashboard', group: 'Navigation', label: 'Dashboard', meta: 'Overview, overdue items & retainers', to: '/app', icon: LayoutDashboard },
  { id: 'nav-clients', group: 'Navigation', label: 'Clients', meta: 'Directory & CSV import', to: '/app/clients', icon: Users },
  { id: 'nav-engagements', group: 'Navigation', label: 'Engagements', meta: 'All active checklists & portal links', to: '/app/engagements', icon: Briefcase },
  { id: 'nav-requests', group: 'Navigation', label: 'Requests', meta: 'Kanban board & bulk actions', to: '/app/requests', icon: KanbanSquare },
  { id: 'nav-retainers', group: 'Navigation', label: 'Recurring revenue', meta: 'Retainer billing & payment reminders', to: '/app/retainers', icon: Repeat },
  { id: 'nav-templates', group: 'Navigation', label: 'Templates', meta: 'Reusable document checklists', to: '/app/templates', icon: FileStack },
  { id: 'nav-reports', group: 'Navigation', label: 'Reports', meta: 'Turnaround metrics, MRR & exports', to: '/app/reports', icon: BarChart3 },
  { id: 'nav-settings', group: 'Navigation', label: 'Settings', meta: 'Branding, team & reminders', to: '/app/settings', icon: Settings },
  { id: 'nav-home', group: 'Navigation', label: 'Product overview', meta: 'Public landing page & workflow tour', to: '/', icon: Home },
];

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate();
  const { primaryPortalToken } = useOrg();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [clients, setClients] = useState<Client[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    let active = true;
    Promise.all([outstandingApi.getClients(), outstandingApi.getTemplates()])
      .then(([c, t]) => {
        if (!active) return;
        setClients(c);
        setTemplates(t);
      })
      .catch(() => {
        // Ignore non-blocking load errors
      });

    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const clientItems: CommandItem[] = clients.map((c) => ({
      id: `client-${c.id}`,
      group: 'Clients',
      label: c.name,
      meta: `${c.contact_name} · ${c.outstanding_count} outstanding`,
      to: `/app/clients/${c.id}`,
      icon: Users,
    }));
    const templateItems: CommandItem[] = templates.map((t) => ({
      id: `tpl-${t.id}`,
      group: 'Templates',
      label: t.name,
      meta: `${t.type} · ${t.item_count} items`,
      to: `/app/templates/${t.id}`,
      icon: FileStack,
    }));

    const portalCommands: CommandItem[] = primaryPortalToken
      ? [
          {
            id: 'nav-portal',
            group: 'Navigation',
            label: 'Preview Client Portal',
            meta: 'Open active upload portal',
            to: `/p/${primaryPortalToken}`,
            icon: ExternalLink,
          },
        ]
      : [];

    const all = [...STATIC_NAV_COMMANDS, ...portalCommands, ...clientItems, ...templateItems];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 12);
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.meta && item.meta.toLowerCase().includes(q)) ||
        item.group.toLowerCase().includes(q)
    );
  }, [clients, templates, primaryPortalToken, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (items.length > 0 ? (i + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (items.length > 0 ? (i - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        const target = items[activeIndex];
        onClose();
        navigate(target.to);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIndex, navigate, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick jump search"
      className="fixed inset-0 z-[80] flex items-start justify-center pt-[6vh] sm:pt-[10vh] px-3 sm:px-4"
    >
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] animate-modal-fade"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl animate-modal-panel">
        <div className="border-b border-slate-200 p-3">
          <Input
            ref={inputRef}
            aria-label="Jump to client, template, or page"
            placeholder="Jump to a client, template, or page…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            leadingIcon={<Search className="h-4 w-4" />}
          />
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-slate-500">
              No matching clients, templates, or pages.
            </p>
          ) : (
            <ul role="listbox" className="space-y-0.5">
              {items.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === activeIndex;
                return (
                  <li key={item.id} role="option" aria-selected={active}>
                    <Button
                      variant="ghost"
                      fullWidth
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onClose();
                        navigate(item.to);
                      }}
                      className={cn(
                        'justify-between px-3 py-2.5 h-auto min-h-[44px] text-left font-normal',
                        active && 'bg-slate-100 text-slate-900'
                      )}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-slate-900 truncate">
                            {item.label}
                          </span>
                          {item.meta && (
                            <span className="block text-xs text-slate-500 truncate">
                              {item.meta}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-slate-400">{item.group}</span>
                        {active && <ArrowRight className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />}
                      </span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="hidden sm:flex items-center justify-between border-t border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] text-slate-500">
          <span>Use arrow keys to navigate, Enter to open</span>
          <span className="font-mono">Esc to close</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
