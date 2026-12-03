import React, { useState } from 'react';
import { cn } from './cn';

export interface OrgLogoProps {
  name: string;
  logoUrl?: string | null;
  brandColor?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function OrgLogo({
  name,
  logoUrl,
  brandColor = '#1E3A5F',
  size = 'md',
  className,
}: OrgLogoProps) {
  const [failed, setFailed] = useState(false);

  const initials = name
    .split(/\s+/)
    .filter((part) => /[A-Za-z0-9]/.test(part))
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'OR';

  const dimensions =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
      ? 'h-14 w-14 text-lg'
      : 'h-10 w-10 text-sm';

  if (logoUrl && !failed) {
    return (
      <div
        className={cn(
          'shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white flex items-center justify-center',
          dimensions,
          className
        )}
      >
        <img
          src={logoUrl}
          alt={`${name} logo`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={`${name} monogram`}
      className={cn(
        'shrink-0 rounded-lg font-display font-bold text-white flex items-center justify-center tracking-tight',
        dimensions,
        className
      )}
      style={{ backgroundColor: brandColor }}
    >
      {initials}
    </div>
  );
}
