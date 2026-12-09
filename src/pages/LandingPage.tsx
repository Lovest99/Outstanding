import React, { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Lock,
  Repeat,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  Button,
  Input,
  OrgLogo,
  OutstandingLogo,
  ProgressBar,
  SegmentedControl,
  StatusPill,
  TypedText,
  cn,
} from '@/packages/ui';
import { useOrg } from '@/src/context/OrgContext';

type PerspectiveKey = 'workspace' | 'portal' | 'retainers' | 'reports';

const HERO_PHRASES = [
  'tax packs on time.',
  'retainers paid faster.',
  'audit trails clear.',
  'clients off email.',
];

const PHRASE_TO_PERSPECTIVE: PerspectiveKey[] = [
  'workspace',
  'retainers',
  'reports',
  'portal',
];

const PERSPECTIVE_OPTIONS: Array<{ value: PerspectiveKey; label: string }> = [
  { value: 'workspace', label: 'Workspace' },
  { value: 'portal', label: 'Client portal' },
  { value: 'retainers', label: 'Retainers' },
  { value: 'reports', label: 'Reports' },
];

export function LandingPage() {
  const { org, primaryPortalToken } = useOrg();
  const samplePortalPath = `/p/${primaryPortalToken ?? 'alder-meridian-fy26-9x2k'}`;

  const [perspective, setPerspective] = useState<PerspectiveKey>('workspace');
  const [userPinnedPerspective, setUserPinnedPerspective] = useState(false);

  // Interactive preview micro-states so every button inside the showcase responds cleanly
  const [remindedDemo, setRemindedDemo] = useState(false);
  const [approvedDemo, setApprovedDemo] = useState(false);
  const [portalUploadedDemo, setPortalUploadedDemo] = useState(false);
  const [retainerPaidDemo, setRetainerPaidDemo] = useState(false);

  // Practice Impact Calculator state (string-backed so clearing digits doesn't snap mid-edit)
  const [activeClientsInput, setActiveClientsInput] = useState('35');
  const [itemsPerClientInput, setItemsPerClientInput] = useState('12');

  const handlePhraseChange = useCallback(
    (index: number) => {
      if (userPinnedPerspective) return;
      const mapped = PHRASE_TO_PERSPECTIVE[index % PHRASE_TO_PERSPECTIVE.length];
      if (mapped) setPerspective(mapped);
    },
    [userPinnedPerspective]
  );

  const handleManualPerspective = (next: PerspectiveKey) => {
    setUserPinnedPerspective(true);
    setPerspective(next);
  };

  const impact = useMemo(() => {
    const parsedClients = Number.parseInt(activeClientsInput, 10);
    const parsedItems = Number.parseInt(itemsPerClientInput, 10);
    const safeClients = Math.max(5, Math.min(500, Number.isFinite(parsedClients) ? parsedClients : 35));
    const safeItems = Math.max(3, Math.min(60, Number.isFinite(parsedItems) ? parsedItems : 12));
    const followUpsEliminated = Math.round(safeClients * safeItems * 0.42);
    const hoursSavedMonthly = Math.round((followUpsEliminated * 6) / 60);
    const daysFasterClose = Math.max(1.4, Math.min(5.2, Number((1.6 + safeItems * 0.14).toFixed(1))));
    return {
      followUpsEliminated,
      hoursSavedMonthly,
      daysFasterClose,
    };
  }, [activeClientsInput, itemsPerClientInput]);

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900 flex flex-col">
      {/* Skip to content */}
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#1E3A5F] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
      >
        Skip to content
      </a>

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/85 bg-white/92 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand lockup */}
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <OutstandingLogo variant="app-icon" size="sm" alt="Outstanding" />
            <span>Outstanding</span>
          </Link>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Product sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#perspectives"
              className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 transition-colors"
            >
              Perspectives
            </a>
            <a
              href="#workflow"
              className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 transition-colors"
            >
              Workflow
            </a>
            <a
              href="#retainers"
              className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 transition-colors"
            >
              Retainers
            </a>
            <a
              href="#impact"
              className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 transition-colors"
            >
              Impact
            </a>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <Link
              to="/app"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-2 min-h-[40px] text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.12)] hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2"
            >
              Open workspace
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main id="landing-main" className="flex-1">
        {/* Hero Split */}
        <section className="relative overflow-hidden border-b border-slate-200/85 bg-white">
          <div
            className="pointer-events-none absolute inset-0 bg-hero-grid opacity-60 [mask-image:radial-gradient(ellipse_at_top_right,black_30%,transparent_75%)]"
            aria-hidden="true"
          />

          <div className="relative max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 sm:pt-14 sm:pb-16 lg:pt-16 lg:pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Column: Value Proposition & Auto-Typing Brand Gradient Headline */}
              <div className="lg:col-span-6 flex flex-col justify-between gap-8">
                <div className="space-y-5">
                  <p className="text-sm font-medium text-slate-500">
                    For accounting, tax, and business advisory firms
                  </p>

                  <h1 className="font-display text-[31px] sm:text-[46px] lg:text-[52px] font-bold tracking-tight leading-[1.08] text-slate-900">
                    Collect client{' '}
                    <span className="block min-h-[1.22em]">
                      <TypedText
                        phrases={HERO_PHRASES}
                        onPhraseChange={handlePhraseChange}
                        className="text-gradient-brand"
                      />
                    </span>
                  </h1>

                  <p className="text-base sm:text-[17px] text-slate-600 leading-relaxed max-w-xl">
                    Outstanding replaces buried email attachments and manual invoice chasing with a
                    single branded upload link, reusable checklists, and scheduled retainer payment
                    reminders.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      to="/app"
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.14)] hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2"
                    >
                      Open workspace
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>

                    <Link
                      to={samplePortalPath}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                    >
                      Try client portal
                      <ExternalLink className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                {/* Quantified Proof Strip */}
                <div className="grid grid-cols-3 divide-x divide-slate-200 border-t border-slate-200/85 pt-5">
                  <div className="pr-3">
                    <p className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-slate-900">
                      0
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">Client passwords needed</p>
                  </div>
                  <div className="px-3 sm:px-5">
                    <p className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-gradient-brand">
                      1.8d
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">Median upload turnaround</p>
                  </div>
                  <div className="pl-3 sm:pl-5">
                    <p className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-slate-900">
                      100%
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">Audit-stamped files</p>
                  </div>
                </div>
              </div>

              {/* Right Column: Interactive Multi-Perspective App Showcase */}
              <div id="perspectives" className="lg:col-span-6 flex flex-col scroll-mt-20">
                <div className="surface-card rounded-2xl overflow-hidden flex-1 flex flex-col bg-[#F7F8FA]">
                  {/* Browser / Perspective Header */}
                  <div className="bg-white border-b border-slate-200/85 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <OutstandingLogo variant="mark" size="xs" alt="Outstanding icon" />
                      <span className="text-xs font-medium text-slate-500 truncate">
                        Live app perspective
                      </span>
                    </div>

                    <SegmentedControl
                      ariaLabel="Select Outstanding app perspective"
                      value={perspective}
                      onChange={handleManualPerspective}
                      options={PERSPECTIVE_OPTIONS}
                      className="w-full sm:w-auto"
                    />
                  </div>

                  {/* Interactive Perspective Stage */}
                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                    {perspective === 'workspace' && (
                      <div className="space-y-3.5 animate-page-in">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs text-slate-500">Practice dashboard · /app</p>
                            <h2 className="text-base font-semibold text-slate-900">
                              Needs attention past 3 days
                            </h2>
                          </div>
                          <Link
                            to="/app"
                            className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                          >
                            Open dashboard →
                          </Link>
                        </div>

                        <div className="rounded-xl border border-slate-200/90 bg-white divide-y divide-slate-100 overflow-hidden">
                          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  Signed Engagement Letter & K-1s
                                </p>
                                <StatusPill status="requested" />
                              </div>
                              <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                                Meridian Logistics LLC · 5d overdue
                              </p>
                            </div>
                            <Button
                              variant={remindedDemo ? 'ghost' : 'secondary'}
                              size="sm"
                              onClick={() => setRemindedDemo((v) => !v)}
                            >
                              {remindedDemo ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                                  Reminded
                                </>
                              ) : (
                                <>
                                  <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                                  Remind
                                </>
                              )}
                            </Button>
                          </div>

                          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  December Operating Bank Statement
                                </p>
                                <StatusPill status={approvedDemo ? 'complete' : 'uploaded'} />
                              </div>
                              <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                                Halcyon Health Partners · {approvedDemo ? 'Approved just now' : 'Uploaded 2h ago'}
                              </p>
                            </div>
                            <Button
                              variant={approvedDemo ? 'ghost' : 'secondary'}
                              size="sm"
                              onClick={() => setApprovedDemo((v) => !v)}
                            >
                              {approvedDemo ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                                  Approved
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Approve
                                </>
                              )}
                            </Button>
                          </div>

                          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  Q4 Payroll Summary (Form 941)
                                </p>
                                <StatusPill status="complete" />
                              </div>
                              <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                                Northstar Manufacturing · Approved
                              </p>
                            </div>
                            <span className="text-xs font-mono text-emerald-700">Stamped</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {perspective === 'portal' && (
                      <div className="space-y-3.5 animate-page-in">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs text-slate-500">Client view · /p/token</p>
                            <h2 className="text-base font-semibold text-slate-900">
                              Zero-login upload link
                            </h2>
                          </div>
                          <Link
                            to={samplePortalPath}
                            className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                          >
                            Open live portal →
                          </Link>
                        </div>

                        <div className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
                          <div
                            className="h-1 w-full"
                            style={{ backgroundColor: org?.brand_color ?? '#1E3A5F' }}
                            aria-hidden="true"
                          />
                          <div className="p-4 space-y-3.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <OrgLogo
                                  name={org?.name ?? 'Alder & Reid Advisory'}
                                  logoUrl={org?.logo_url}
                                  brandColor={org?.brand_color}
                                  size="sm"
                                />
                                <span className="text-sm font-semibold text-slate-900 truncate">
                                  {org?.name ?? 'Alder & Reid Advisory'}
                                </span>
                              </div>
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 shrink-0">
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                Private link
                              </span>
                            </div>

                            <ProgressBar
                              completed={portalUploadedDemo ? 4 : 3}
                              total={5}
                              brandColor={org?.brand_color ?? '#1E3A5F'}
                            />

                            <div className="rounded-lg border border-slate-200 bg-[#F7F8FA] p-3.5 flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  FY26 General Ledger Export (.xlsx)
                                </p>
                                <p className="text-xs text-slate-500">
                                  {portalUploadedDemo
                                    ? 'Uploaded ledger_fy26.xlsx · Received by advisor'
                                    : 'Accepted: PDF, XLSX, CSV · Max 25 MB'}
                                </p>
                              </div>
                              <Button
                                variant={portalUploadedDemo ? 'secondary' : 'primary'}
                                size="sm"
                                onClick={() => setPortalUploadedDemo((v) => !v)}
                              >
                                {portalUploadedDemo ? (
                                  <>
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                                    Uploaded
                                  </>
                                ) : (
                                  <>
                                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                                    Simulate upload
                                  </>
                              )}
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {perspective === 'retainers' && (
                      <div className="space-y-3.5 animate-page-in">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs text-slate-500">Recurring revenue · /app/retainers</p>
                            <h2 className="text-base font-semibold text-slate-900">
                              Advisory retainer reminders
                            </h2>
                          </div>
                          <Link
                            to="/app/retainers"
                            className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                          >
                            Manage retainers →
                          </Link>
                        </div>

                        <div className="rounded-xl border border-slate-200/90 bg-white divide-y divide-slate-100 overflow-hidden">
                          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  Meridian Logistics LLC
                                </p>
                                <StatusPill
                                  status={retainerPaidDemo ? 'upcoming' : 'overdue'}
                                  kind="retainer"
                                />
                              </div>
                              <p className="mt-0.5 text-xs text-slate-600 font-mono tabular-nums">
                                Fractional CFO Retainer · $4,800/mo ·{' '}
                                {retainerPaidDemo ? 'Next cycle scheduled' : '3d past due'}
                              </p>
                            </div>
                            <Button
                              variant={retainerPaidDemo ? 'ghost' : 'secondary'}
                              size="sm"
                              onClick={() => setRetainerPaidDemo((v) => !v)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              {retainerPaidDemo ? 'Paid' : 'Mark paid'}
                            </Button>
                          </div>

                          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  Halcyon Health Partners
                                </p>
                                <StatusPill status="due" kind="retainer" />
                              </div>
                              <p className="mt-0.5 text-xs text-slate-600 font-mono tabular-nums">
                                Quarterly Tax & Compliance · $12,000/qtr · Due in 2d
                              </p>
                            </div>
                            <span className="text-xs font-medium text-[#B45309] whitespace-nowrap">
                              Auto-nudge active
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {perspective === 'reports' && (
                      <div className="space-y-3.5 animate-page-in">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs text-slate-500">Firm analytics · /app/reports</p>
                            <h2 className="text-base font-semibold text-slate-900">
                              Client turnaround & MRR
                            </h2>
                          </div>
                          <Link
                            to="/app/reports"
                            className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                          >
                            View reports →
                          </Link>
                        </div>

                        <div className="rounded-xl border border-slate-200/90 bg-white p-4 space-y-3">
                          <div className="grid grid-cols-2 gap-3 pb-3 border-b border-slate-100">
                            <div>
                              <p className="text-xs text-slate-500">Avg turnaround</p>
                              <p className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                                2.4d
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500">Active recurring</p>
                              <p className="font-mono tabular-nums text-xl font-semibold text-gradient-brand">
                                $26,400/mo
                              </p>
                            </div>
                          </div>

                          <div className="space-y-2.5">
                            {[
                              { client: 'Northstar Mfg.', days: 1.4, pct: 28, slow: false },
                              { client: 'Alder Partners', days: 2.1, pct: 42, slow: false },
                              { client: 'Meridian Logistics', days: 4.8, pct: 86, slow: true },
                            ].map((row) => (
                              <div key={row.client} className="space-y-1">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-medium text-slate-700">{row.client}</span>
                                  <span className="font-mono tabular-nums text-slate-600">
                                    {row.days}d avg
                                  </span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                                  <div
                                    className={cn(
                                      'h-full rounded-full transition-all duration-300',
                                      row.slow ? 'bg-[#D97706]' : 'bg-[#1E3A5F]'
                                    )}
                                    style={{ width: `${row.pct}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Bottom perspective caption */}
                    <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-200/80 text-xs text-slate-500">
                      <span>
                        {userPinnedPerspective
                          ? 'Preview pinned — click tabs to switch perspectives'
                          : 'Synced with headline perspectives'}
                      </span>
                      {userPinnedPerspective && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setUserPinnedPerspective(false)}
                          className="min-h-[28px] px-2 py-0.5 text-xs text-[#1E3A5F]"
                        >
                          Resume auto-sync
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric Editorial Bento: Core Practice Capabilities */}
        <section id="workflow" className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8 scroll-mt-20">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-medium text-[#B45309]">How Outstanding fits your practice</p>
            <h2 className="font-display text-2xl sm:text-[34px] font-bold tracking-tight text-slate-900">
              One structured system from checklist{' '}
              <span className="text-gradient-brand">to paid retainer.</span>
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Every module shares a single client record—so document turnaround, approval status,
              and recurring billing follow-ups stay connected.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* 01. Templates (7 cols) */}
            <article className="lg:col-span-7 surface-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="space-y-2">
                <p className="font-mono text-xs text-slate-500">01. Reusable checklists</p>
                <h3 className="font-display text-xl font-semibold text-slate-900">
                  Launch new client engagements in 20 seconds
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                  Build drag-and-drop templates for Corporate Tax, Audit Readiness, or Onboarding with
                  accepted file types and automatic relative due dates.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <p className="font-medium text-slate-900">Corporate Tax Pack</p>
                  <p className="font-mono tabular-nums text-slate-500 mt-0.5">8 items · PDF/XLSX</p>
                </div>
                <div>
                  <p className="font-medium text-slate-900">SOC 2 Readiness</p>
                  <p className="font-mono tabular-nums text-slate-500 mt-0.5">14 items · +10d due</p>
                </div>
                <div>
                  <p className="font-medium text-slate-900">Monthly Close</p>
                  <p className="font-mono tabular-nums text-slate-500 mt-0.5">5 items · Recurring</p>
                </div>
              </div>
            </article>

            {/* 02. Zero-Login Client Portal (5 cols) */}
            <article className="lg:col-span-5 surface-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="space-y-2">
                <p className="font-mono text-xs text-slate-500">02. Passwordless portal</p>
                <h3 className="font-display text-xl font-semibold text-slate-900">
                  Clients upload in two taps on mobile or desktop
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Share via email or WhatsApp. Clients see your firm logo, brand color, exact
                  requirements, and clear rejection notes if a file needs re-sending.
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <ShieldCheck className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                  30-day cryptographic token
                </span>
                <Link
                  to={samplePortalPath}
                  className="font-medium text-[#1E3A5F] hover:underline"
                >
                  Open sample →
                </Link>
              </div>
            </article>

            {/* 03. Recurring Retainers (5 cols) */}
            <article
              id="retainers"
              className="lg:col-span-5 surface-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 scroll-mt-20"
            >
              <div className="space-y-2">
                <p className="font-mono text-xs text-slate-500">03. Recurring revenue</p>
                <h3 className="font-display text-xl font-semibold text-slate-900">
                  Keep consulting retainers paid on schedule
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Track monthly, quarterly, and annual retainers alongside deliverables. Preview
                  polite payment reminders, pause when needed, and advance billing cycles in one
                  click.
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <Repeat className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
                  Monthly, quarterly & annual
                </span>
                <Link
                  to="/app/retainers"
                  className="font-medium text-[#1E3A5F] hover:underline"
                >
                  Open retainers →
                </Link>
              </div>
            </article>

            {/* 04. Kanban Review & Audit Exports (7 cols) */}
            <article className="lg:col-span-7 surface-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="space-y-2">
                <p className="font-mono text-xs text-slate-500">04. Review & audit trail</p>
                <h3 className="font-display text-xl font-semibold text-slate-900">
                  Move items from upload to approved—with full history
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                  Inspect files in a slide-over drawer, assign reviewers, reject incomplete scans
                  with notes, or bulk-complete approved documents. Export engagement checklists as
                  CSV, JSON, or print-ready PDF.
                </p>
              </div>

              <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs font-mono tabular-nums">
                <div>
                  <span className="text-slate-500 block">Requested</span>
                  <span className="font-semibold text-slate-900">04 open</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Uploaded</span>
                  <span className="font-semibold text-[#1E3A5F]">03 ready</span>
                </div>
                <div>
                  <span className="text-slate-500 block">In review</span>
                  <span className="font-semibold text-[#B45309]">02 active</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Complete</span>
                  <span className="font-semibold text-emerald-700">19 done</span>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* Proof & Interactive Calculator Split */}
        <section
          id="impact"
          className="border-y border-slate-200/85 bg-white py-14 sm:py-20 scroll-mt-20"
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Interactive Practice Time-Saved Calculator */}
              <div className="lg:col-span-6 surface-card rounded-2xl p-6 sm:p-7 bg-[#F7F8FA] space-y-5">
                <div>
                  <p className="text-xs font-medium text-[#B45309]">Practice workload estimator</p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                    Measure hours reclaimed every month
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Active clients"
                    type="number"
                    min={5}
                    max={500}
                    inputMode="numeric"
                    value={activeClientsInput}
                    onChange={(e) => setActiveClientsInput(e.target.value)}
                    onBlur={() => {
                      const n = Number.parseInt(activeClientsInput, 10);
                      const clamped = Math.max(5, Math.min(500, Number.isFinite(n) ? n : 35));
                      setActiveClientsInput(String(clamped));
                    }}
                    className="font-mono tabular-nums"
                  />
                  <Input
                    label="Docs per engagement"
                    type="number"
                    min={3}
                    max={60}
                    inputMode="numeric"
                    value={itemsPerClientInput}
                    onChange={(e) => setItemsPerClientInput(e.target.value)}
                    onBlur={() => {
                      const n = Number.parseInt(itemsPerClientInput, 10);
                      const clamped = Math.max(3, Math.min(60, Number.isFinite(n) ? n : 12));
                      setItemsPerClientInput(String(clamped));
                    }}
                    className="font-mono tabular-nums"
                  />
                </div>

                <div className="grid grid-cols-3 gap-4 border-t border-slate-200/90 pt-5">
                  <div>
                    <p className="text-xs text-slate-500">Follow-ups saved</p>
                    <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
                      {impact.followUpsEliminated}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Hours / month</p>
                    <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-gradient-brand">
                      {impact.hoursSavedMonthly}h
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Faster close</p>
                    <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
                      {impact.daysFasterClose}d
                    </p>
                  </div>
                </div>
              </div>

              {/* Clean Comparison Table */}
              <div className="lg:col-span-6 space-y-5">
                <div>
                  <p className="text-xs font-medium text-slate-500">Side-by-side comparison</p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                    Email threads vs. Outstanding
                  </h2>
                </div>

                <div className="surface-card rounded-2xl overflow-hidden">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                        <th className="px-5 py-3">Practice bottleneck</th>
                        <th className="px-5 py-3">Email & shared drives</th>
                        <th className="px-5 py-3 text-[#1E3A5F]">Outstanding</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="px-5 py-3.5 font-medium text-slate-900">Client friction</td>
                        <td className="px-5 py-3.5 text-slate-500">Password resets & nested folders</td>
                        <td className="px-5 py-3.5 text-slate-900 font-medium">
                          One link, zero login
                        </td>
                      </tr>
                      <tr>
                        <td className="px-5 py-3.5 font-medium text-slate-900">Status visibility</td>
                        <td className="px-5 py-3.5 text-slate-500">Spreadsheets updated manually</td>
                        <td className="px-5 py-3.5 text-slate-900 font-medium">
                          Live progress & Kanban board
                        </td>
                      </tr>
                      <tr>
                        <td className="px-5 py-3.5 font-medium text-slate-900">Retainer billing</td>
                        <td className="px-5 py-3.5 text-slate-500">Ad-hoc calendar notes</td>
                        <td className="px-5 py-3.5 text-slate-900 font-medium">
                          Scheduled payment reminders
                        </td>
                      </tr>
                      <tr>
                        <td className="px-5 py-3.5 font-medium text-slate-900">Compliance log</td>
                        <td className="px-5 py-3.5 text-slate-500">Scattered across inboxes</td>
                        <td className="px-5 py-3.5 text-slate-900 font-medium">
                          Timestamped CSV / JSON / PDF
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Attributable Partner Outcome Quote */}
            <figure className="surface-card rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <blockquote className="space-y-3 max-w-2xl">
                <p className="font-display text-lg sm:text-xl font-medium text-slate-900 leading-snug">
                  “Before Outstanding, our tax managers spent Monday mornings drafting chase emails
                  for missing K-1s and overdue retainers. Moving to a single branded upload link cut
                  follow-up emails by 42% in our first 60 days.”
                </p>
                <figcaption className="text-sm text-slate-600">
                  <span className="font-semibold text-slate-900">Hannah Reid</span> · Managing
                  Partner, Alder & Reid Advisory
                </figcaption>
              </blockquote>

              <div className="shrink-0 grid grid-cols-2 gap-6 border-t md:border-t-0 md:border-l border-slate-200 pt-4 md:pt-0 md:pl-8">
                <div>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-gradient-brand">
                    -42%
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Follow-up emails in 60d</p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
                    100%
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">On-time retainer renewals</p>
                </div>
              </div>
            </figure>
          </div>
        </section>

        {/* Conversion Footer Showcase with Official App Icon */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="rounded-2xl bg-[#0F172A] text-white p-7 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center gap-6 max-w-2xl">
              <OutstandingLogo
                variant="app-icon"
                size="xl"
                alt="Outstanding app icon"
                className="h-20 w-20 shadow-lg ring-1 ring-white/15"
              />
              <div className="space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Ready for{' '}
                  <span className="text-gradient-amber">zero client chasing?</span>
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Explore the full advisory workspace—complete with pre-loaded clients, reusable
                  templates, recurring revenue schedules, and live client upload portals.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/app"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A]"
              >
                Open workspace
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to={samplePortalPath}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-sm font-medium text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                <FileCheck2 className="h-4 w-4 text-slate-300" aria-hidden="true" />
                Client portal
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/85 bg-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2.5">
            <OutstandingLogo variant="mark" size="xs" alt="Outstanding logo mark" />
            <span className="font-display font-semibold text-slate-900 text-sm">Outstanding</span>
            <span aria-hidden="true">·</span>
            <span>Client document collection & retainer follow-up</span>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5">
            <Link to="/app" className="hover:text-slate-900 hover:underline underline-offset-4">
              Dashboard
            </Link>
            <Link
              to="/app/retainers"
              className="hover:text-slate-900 hover:underline underline-offset-4"
            >
              Retainers
            </Link>
            <Link
              to="/app/templates"
              className="hover:text-slate-900 hover:underline underline-offset-4"
            >
              Templates
            </Link>
            <Link
              to={samplePortalPath}
              className="hover:text-slate-900 hover:underline underline-offset-4"
            >
              Sample portal
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
