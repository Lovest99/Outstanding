import React, { useState } from 'react';
import { cn } from './cn';

export interface OutstandingLogoProps {
  variant?: 'mark' | 'app-icon';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  alt?: string;
}

const SIZE_MAP: Record<NonNullable<OutstandingLogoProps['size']>, string> = {
  xs: 'h-5 w-5',
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-12 w-12',
  xl: 'h-16 w-16',
};

const ASSET_MAP = {
  mark: {
    sm: '/assets/aistudio/outstanding-128_7d79a446.png',
    lg: '/assets/aistudio/outstanding-1024_30722dcb.png',
  },
  'app-icon': {
    sm: '/assets/aistudio/outstanding-app-icon-128_f7e907fa.png',
    md: '/assets/aistudio/outstanding-app-icon-180_3e0d59db.png',
    lg: '/assets/aistudio/outstanding-app-icon-512_cb81ff75.png',
  },
};

export function OutstandingLogo({
  variant = 'app-icon',
  size = 'sm',
  className,
  alt = 'Outstanding logo',
}: OutstandingLogoProps) {
  const [failed, setFailed] = useState(false);

  const src =
    variant === 'mark'
      ? size === 'lg' || size === 'xl'
        ? ASSET_MAP.mark.lg
        : ASSET_MAP.mark.sm
      : size === 'xl'
      ? ASSET_MAP['app-icon'].lg
      : size === 'md' || size === 'lg'
      ? ASSET_MAP['app-icon'].md
      : ASSET_MAP['app-icon'].sm;

  if (failed) {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-label={alt}
        className={cn(
          SIZE_MAP[size],
          'shrink-0',
          variant === 'app-icon' && 'rounded-lg bg-[#F7F5F0] border border-slate-200/80',
          className
        )}
      >
        <path
          d="M42.5 18.2A17.5 17.5 0 1 0 43.2 45.2"
          stroke="#0F172A"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <rect x="38.5" y="37" width="9.5" height="9.5" rx="1.5" fill="#D97306" />
      </svg>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn(
        SIZE_MAP[size],
        'shrink-0 object-contain select-none',
        variant === 'app-icon' &&
          'rounded-[22%] ring-1 ring-slate-900/8 shadow-[0_1px_2px_rgba(15,23,42,0.06)]',
        className
      )}
    />
  );
}
