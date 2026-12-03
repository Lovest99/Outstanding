import React from 'react';
import { Lock } from 'lucide-react';
import { OrgLogo } from '@/packages/ui';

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
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Subtle org brand color top accent */}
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
          <span className="inline-flex items-center gap-1 text-xs text-slate-500 whitespace-nowrap shrink-0">
            <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Private portal
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[560px] mx-auto px-4 pb-12">
        {children}
      </main>

      <footer className="w-full max-w-[560px] mx-auto px-4 py-8 border-t border-slate-200/90 text-center space-y-1.5">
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
      </footer>
    </div>
  );
}
