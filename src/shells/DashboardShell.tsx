import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  KanbanSquare,
  FileStack,
  BarChart3,
  Settings,
  ExternalLink,
  Search,
} from 'lucide-react';
import { Button, OrgLogo, cn } from '@/packages/ui';
import { useOrg } from '@/src/context/OrgContext';
import { CommandPalette } from '@/src/components/CommandPalette';

interface NavItem {
  to: string;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  matchExact?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/app', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard, matchExact: true },
  { to: '/app/clients', label: 'Clients', mobileLabel: 'Clients', icon: Users },
  { to: '/app/requests', label: 'Requests', mobileLabel: 'Requests', icon: KanbanSquare },
  { to: '/app/templates', label: 'Templates', mobileLabel: 'Templates', icon: FileStack },
  { to: '/app/reports', label: 'Reports', mobileLabel: 'Reports', icon: BarChart3 },
  { to: '/app/settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
];

const MOBILE_TABS = NAV_ITEMS.slice(0, 5);

function getBreadcrumbLabel(pathname: string): string {
  if (pathname === '/app' || pathname === '/app/') return 'Dashboard';
  if (pathname.startsWith('/app/clients/')) return 'Clients / Detail';
  if (pathname.startsWith('/app/clients')) return 'Clients';
  if (pathname.startsWith('/app/engagements/')) return 'Engagements / Checklist';
  if (pathname.startsWith('/app/requests')) return 'Requests';
  if (pathname.startsWith('/app/templates/')) return 'Templates / Editor';
  if (pathname.startsWith('/app/templates')) return 'Templates';
  if (pathname.startsWith('/app/reports')) return 'Reports';
  if (pathname.startsWith('/app/settings')) return 'Settings';
  return 'Workspace';
}

export function DashboardShell() {
  const location = useLocation();
  const { org } = useOrg();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isActive = (item: NavItem) => {
    if (item.matchExact) {
      return location.pathname === item.to || location.pathname === `${item.to}/`;
    }
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  };

  const sectionTitle = getBreadcrumbLabel(location.pathname);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-[248px] md:shrink-0 md:flex-col border-r border-slate-200/90 bg-white sticky top-0 h-screen">
        <div className="flex h-16 items-center px-5 border-b border-slate-200/90">
          <Link
            to="/app"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded"
          >
            Outstanding
          </Link>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-1',
                  active
                    ? 'bg-[#1E3A5F] text-white shadow-[0_1px_2px_rgba(15,23,42,0.14)]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200/90 p-3 space-y-2.5">
          <Link
            to="/p/alder-meridian-fy26-9x2k"
            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <span className="truncate">Preview client portal</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          </Link>

          <Link
            to="/app/settings"
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-100/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <OrgLogo
              name={org?.name ?? 'Alder & Reid Advisory'}
              logoUrl={org?.logo_url}
              brandColor={org?.brand_color}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {org?.name ?? 'Alder & Reid Advisory'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {org?.contact_email ?? 'requests@alderreid.com'}
              </p>
            </div>
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Contextual Top Bar */}
        <header className="hidden md:flex sticky top-0 z-20 h-16 items-center justify-between gap-8 border-b border-slate-200/90 bg-white/90 backdrop-blur-md px-6 lg:px-8">
          <div className="flex items-center gap-2 text-sm text-slate-500 min-w-0">
            <span className="font-medium text-slate-800 truncate">{sectionTitle}</span>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open quick jump search"
            className="w-64 justify-between text-slate-500 font-normal"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate">Quick jump…</span>
            </span>
            <kbd className="font-mono text-[11px] text-slate-400">⌘K</kbd>
          </Button>
        </header>

        {/* Mobile Sticky Top Bar (56px) */}
        <header className="md:hidden sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200/90 bg-white/95 backdrop-blur-md px-4">
          <Link
            to="/app"
            className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Outstanding
          </Link>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search workspace"
              className="min-h-[44px] min-w-[44px] px-2 text-slate-600"
            >
              <Search className="h-5 w-5" aria-hidden="true" />
            </Button>
            <Link
              to="/app/settings"
              aria-label="Organization settings"
              className={cn(
                'inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]',
                location.pathname.startsWith('/app/settings')
                  ? 'bg-slate-100 text-[#1E3A5F]'
                  : 'text-slate-600 hover:bg-slate-100'
              )}
            >
              <Settings className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-28 md:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (58px + safe-area, >=44px tap targets) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[58px]">
          {MOBILE_TABS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A5F]',
                  active ? 'text-[#1E3A5F]' : 'text-slate-500 hover:text-slate-900'
                )}
              >
                {active && (
                  <span
                    className="absolute top-0 inset-x-4 h-0.5 rounded-b-full bg-[#1E3A5F]"
                    aria-hidden="true"
                  />
                )}
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="truncate max-w-full px-1">{item.mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
