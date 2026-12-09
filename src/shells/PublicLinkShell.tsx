import React from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { OrgLogo, OutstandingLogo } from '@/packages/ui';

export interface PublicLinkShellProps {
  orgName: string;
  contactEmail: string;
  brandColor: string;
  logoUrl?: string | null;
  children: React.ReactNode;
}

export function PublicLinkShell({
  orgName,
  contactEmail,
  brandColor,
  logoUrl,
  children,
}: PublicLinkShellProps) {
  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900 flex flex-col">
      <a
        href="#portal-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#1E3A5F] focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
      >
        Skip to document checklist
      </a>

      {/* Org brand color top accent rule */}
      <div
        className="h-1.5 w-full"
        style={{ backgroundColor: brandColor || '#1E3A5F' }}
        aria-hidden="true"
      />

      <header className="w-full max-w-[560px] mx-auto px-4 pt-7 sm:pt-9 pb-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <OrgLogo
              name={orgName}
              logoUrl={logoUrl}
              brandColor={brandColor}
              size="md"
            />
            <span className="font-display text-base font-semibold tracking-tight text-slate-900 truncate">
              {orgName}
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap shrink-0">
            <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Private portal
          </span>
        </div>
      </header>

      <main
        id="portal-main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-[560px] mx-auto px-4 pb-12 outline-none animate-page-in"
      >
        {children}
      </main>

      <footer className="w-full max-w-[560px] mx-auto px-4 py-8 border-t border-slate-200/80 text-center space-y-2.5">
        <p className="text-sm text-slate-600">
          Questions?{' '}
          <a
            href={`mailto:${contactEmail}`}
            className="font-medium underline underline-offset-4 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded"
            style={{ color: brandColor || '#1E3A5F' }}
          >
            {contactEmail}
          </a>
        </p>
        <p className="text-xs text-slate-400">
          Direct upload link for your engagement · No account required
        </p>
        <div className="pt-1">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400 hover:text-slate-700 transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <OutstandingLogo variant="mark" size="xs" className="h-3.5 w-3.5" alt="Outstanding" />
            <span>Powered by Outstanding</span>
          </Link>
        </div>
      </footer>
    </div>
  );
}
