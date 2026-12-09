import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Briefcase,
  KanbanSquare,
  Repeat,
  FileStack,
  BarChart3,
  Settings,
  ExternalLink,
  Search,
  LayoutGrid,
  ChevronRight,
} from 'lucide-react';
import { Button, Modal, OrgLogo, OutstandingLogo, cn } from '@/packages/ui';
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
  { to: '/app/engagements', label: 'Engagements', mobileLabel: 'Engagements', icon: Briefcase },
  { to: '/app/requests', label: 'Requests', mobileLabel: 'Requests', icon: KanbanSquare },
  { to: '/app/retainers', label: 'Retainers', mobileLabel: 'Retainers', icon: Repeat },
  { to: '/app/templates', label: 'Templates', mobileLabel: 'Templates', icon: FileStack },
  { to: '/app/reports', label: 'Reports', mobileLabel: 'Reports', icon: BarChart3 },
  { to: '/app/settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
];

const MOBILE_PRIMARY_TABS: NavItem[] = [
  NAV_ITEMS[0], // Home
  NAV_ITEMS[1], // Clients
  NAV_ITEMS[3], // Requests
  NAV_ITEMS[4], // Retainers
];

const MOBILE_MORE_ITEMS: NavItem[] = [
  NAV_ITEMS[2], // Engagements
  NAV_ITEMS[5], // Templates
  NAV_ITEMS[6], // Reports
  NAV_ITEMS[7], // Settings
];

function getBreadcrumbTrail(pathname: string): Array<{ label: string; to?: string }> {
  if (pathname === '/app' || pathname === '/app/') return [{ label: 'Dashboard' }];
  if (pathname.startsWith('/app/clients/')) {
    return [{ label: 'Clients', to: '/app/clients' }, { label: 'Client record' }];
  }
  if (pathname.startsWith('/app/clients')) return [{ label: 'Clients' }];
  if (pathname.startsWith('/app/engagements/')) {
    return [{ label: 'Engagements', to: '/app/engagements' }, { label: 'Engagement checklist' }];
  }
  if (pathname.startsWith('/app/engagements')) return [{ label: 'Engagements' }];
  if (pathname.startsWith('/app/requests')) return [{ label: 'Requests' }];
  if (pathname.startsWith('/app/retainers')) return [{ label: 'Recurring revenue' }];
  if (pathname.startsWith('/app/templates/')) {
    return [{ label: 'Templates', to: '/app/templates' }, { label: 'Template editor' }];
  }
  if (pathname.startsWith('/app/templates')) return [{ label: 'Templates' }];
  if (pathname.startsWith('/app/reports')) return [{ label: 'Reports' }];
  if (pathname.startsWith('/app/settings')) return [{ label: 'Settings' }];
  return [{ label: 'Workspace' }];
}

export function DashboardShell() {
  const location = useLocation();
  const { org, primaryPortalToken } = useOrg();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const previewPortalPath = `/p/${primaryPortalToken ?? 'alder-meridian-fy26-9x2k'}`;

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

  const isMoreActive = MOBILE_MORE_ITEMS.some((item) => isActive(item));
  const breadcrumbs = getBreadcrumbTrail(location.pathname);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900 flex">
      {/* WCAG 2.2 Skip to content link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-lg focus:bg-[#1E3A5F] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-[252px] md:shrink-0 md:flex-col border-r border-slate-200/85 bg-white sticky top-0 h-screen">
        <div className="flex h-16 items-center px-5 border-b border-slate-200/85">
          <Link
            to="/app"
            className="inline-flex items-center gap-2.5 font-display text-[17px] font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded-md"
          >
            <OutstandingLogo variant="app-icon" size="sm" alt="Outstanding" />
            <span>Outstanding</span>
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
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-1',
                  active
                    ? 'bg-[#1E3A5F] text-white shadow-[0_1px_2px_rgba(15,23,42,0.16)]'
                    : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900'
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 transition-colors',
                    active ? 'text-white' : 'text-slate-400 group-hover:text-slate-700'
                  )}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200/85 p-3 space-y-2">
          <Link
            to={previewPortalPath}
            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/85 bg-[#F7F8FA] px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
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

          <div className="px-2 pt-0.5 flex items-center justify-between text-[11px] text-slate-400">
            <Link to="/" className="hover:text-slate-700 hover:underline underline-offset-2">
              Product overview
            </Link>
            <span>Workspace</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Contextual Top Bar */}
        <header className="hidden md:flex sticky top-0 z-20 h-16 items-center justify-between gap-8 border-b border-slate-200/85 bg-white/88 backdrop-blur-md px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.label}>
                {idx > 0 && (
                  <span className="text-slate-300" aria-hidden="true">
                    /
                  </span>
                )}
                {crumb.to ? (
                  <Link
                    to={crumb.to}
                    className="text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-medium text-slate-900 truncate">{crumb.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open quick jump search"
            className="w-64 justify-between text-slate-500 font-normal bg-[#F7F8FA] border-slate-200/90 hover:bg-white"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate">Quick jump…</span>
            </span>
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
              ⌘K
            </kbd>
          </Button>
        </header>

        {/* Mobile Sticky Top Bar (56px) */}
        <header className="md:hidden sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200/85 bg-white/95 backdrop-blur-md px-4">
          <Link
            to="/app"
            className="inline-flex items-center gap-2 font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <OutstandingLogo variant="app-icon" size="sm" alt="Outstanding" />
            <span>Outstanding</span>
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

        <main
          id="main-content"
          className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-28 md:pb-12"
        >
          <div key={location.pathname} className="animate-page-in">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (58px + safe-area, >=44px tap targets) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[58px]">
          {MOBILE_PRIMARY_TABS.map((item) => {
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

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="More workspace views"
            aria-expanded={mobileMenuOpen}
            className={cn(
              'relative h-full w-full rounded-none flex-col items-center justify-center gap-0.5 min-h-[44px] px-1 py-0 text-[11px] font-medium hover:bg-transparent',
              isMoreActive || mobileMenuOpen ? 'text-[#1E3A5F]' : 'text-slate-500 hover:text-slate-900'
            )}
          >
            {isMoreActive && (
              <span
                className="absolute top-0 inset-x-4 h-0.5 rounded-b-full bg-[#1E3A5F]"
                aria-hidden="true"
              />
            )}
            <LayoutGrid className="h-5 w-5" aria-hidden="true" />
            <span>More</span>
          </Button>
        </div>
      </nav>

      {/* Mobile More Menu Sheet */}
      <Modal
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="Workspace views"
        description={org?.name ?? 'Alder & Reid Advisory'}
        size="sm"
      >
        <div className="space-y-1.5">
          {MOBILE_MORE_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 min-h-[42px] text-sm font-medium transition-colors',
                  active
                    ? 'bg-[#1E3A5F] text-white'
                    : 'bg-slate-50/70 text-slate-800 hover:bg-slate-100'
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={cn('h-4 w-4', active ? 'text-white' : 'text-slate-500')}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                <ChevronRight
                  className={cn('h-4 w-4', active ? 'text-white/80' : 'text-slate-400')}
                  aria-hidden="true"
                />
              </Link>
            );
          })}

          <div className="pt-2 mt-1.5 border-t border-slate-200/80 space-y-1.5">
            <Link
              to={previewPortalPath}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3.5 py-2.5 min-h-[42px] text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <span>Preview client portal</span>
              <ExternalLink className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between gap-3 rounded-lg px-3.5 py-2 min-h-[40px] text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors"
            >
              <span>Product overview</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Modal>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
