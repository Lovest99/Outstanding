import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from './cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      fullWidth = false,
      loading = false,
      disabled,
      type = 'button',
      children,
      ...props
    },
    ref
  ) => {
    const variantStyles: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-[#1E3A5F] text-white border border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.12)] hover:bg-[#162C49] active:bg-[#102138] disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none',
      secondary:
        'bg-white text-slate-800 border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 active:bg-slate-100 disabled:bg-slate-50 disabled:text-slate-400 disabled:shadow-none',
      ghost:
        'bg-transparent text-slate-600 border border-transparent hover:bg-slate-100/90 hover:text-slate-900 active:bg-slate-200/70 disabled:text-slate-400',
      danger:
        'bg-red-600 text-white border border-transparent shadow-[0_1px_2px_rgba(185,28,28,0.18)] hover:bg-red-700 active:bg-red-800 disabled:bg-red-200 disabled:text-red-500 disabled:shadow-none',
    };

    const sizeStyles: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-sm sm:text-xs',
      md: 'min-h-[44px] sm:min-h-[38px] px-4 py-2 text-base sm:text-sm',
      lg: 'min-h-[48px] px-5 py-2.5 text-base',
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap shrink-0 transition-[background-color,border-color,color,transform,opacity] duration-150 ease-out active:scale-[0.985] disabled:active:scale-100 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2',
          variantStyles[variant],
          sizeStyles[size],
          fullWidth && 'w-full',
          loading && 'opacity-80',
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
