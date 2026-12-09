import React, { useId } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from './cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leadingIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, leadingIcon, id, ...props }, ref) => {
    const autoId = useId();
    const inputId = id ?? autoId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-[13px] sm:text-sm font-medium text-slate-800 mb-1"
          >
            {label}
          </label>
        )}
        <div className="relative">
          {leadingIcon && (
            <span
              className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400"
              aria-hidden="true"
            >
              {leadingIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? errorId : hint ? hintId : undefined}
            className={cn(
              'w-full min-h-[40px] sm:min-h-[38px] rounded-lg border bg-white px-3 py-1.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-1 focus-visible:border-[#1E3A5F]',
              'disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed',
              error ? 'border-red-400 focus-visible:ring-red-600 focus-visible:border-red-500' : 'border-slate-200 hover:border-slate-300',
              leadingIcon && 'pl-9',
              className
            )}
            {...props}
          />
        </div>
        {error ? (
          <p id={errorId} role="alert" className="mt-1 text-xs sm:text-sm text-red-700">
            {error}
          </p>
        ) : hint ? (
          <p id={hintId} className="mt-1 text-xs text-slate-500">
            {hint}
          </p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
  showCharCount?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, hint, showCharCount, maxLength, value, id, ...props }, ref) => {
    const autoId = useId();
    const inputId = id ?? autoId;
    const errorId = `${inputId}-error`;
    const charLength = typeof value === 'string' ? value.length : 0;

    return (
      <div className="w-full">
        {(label || (showCharCount && maxLength)) && (
          <div className="flex items-center justify-between gap-2 mb-1">
            {label ? (
              <label htmlFor={inputId} className="block text-[13px] sm:text-sm font-medium text-slate-800">
                {label}
              </label>
            ) : (
              <span />
            )}
            {showCharCount && maxLength && (
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {charLength} / {maxLength}
              </span>
            )}
          </div>
        )}
        <textarea
          ref={ref}
          id={inputId}
          value={value}
          maxLength={maxLength}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            'w-full min-h-[76px] rounded-lg border bg-white px-3 py-2 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150 resize-y',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-1 focus-visible:border-[#1E3A5F]',
            'disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed',
            error ? 'border-red-400 focus-visible:ring-red-600' : 'border-slate-200 hover:border-slate-300',
            className
          )}
          {...props}
        />
        {error ? (
          <p id={errorId} role="alert" className="mt-1 text-xs sm:text-sm text-red-700">
            {error}
          </p>
        ) : hint ? (
          <p className="mt-1 text-xs text-slate-500">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label?: string;
  error?: string;
  hint?: string;
  options: SelectOption[];
  placeholder?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, hint, options, placeholder, id, ...props }, ref) => {
    const autoId = useId();
    const selectId = id ?? autoId;
    const errorId = `${selectId}-error`;

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={selectId} className="block text-[13px] sm:text-sm font-medium text-slate-800 mb-1">
            {label}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? errorId : undefined}
            className={cn(
              'w-full appearance-none min-h-[40px] sm:min-h-[38px] rounded-lg border bg-white pl-3 pr-9 py-1.5 text-base sm:text-sm text-slate-900 transition-colors duration-150 cursor-pointer',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-1 focus-visible:border-[#1E3A5F]',
              'disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed',
              error ? 'border-red-400 focus-visible:ring-red-600' : 'border-slate-200 hover:border-slate-300',
              className
            )}
            {...props}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
        </div>
        {error ? (
          <p id={errorId} role="alert" className="mt-1 text-xs sm:text-sm text-red-700">
            {error}
          </p>
        ) : hint ? (
          <p className="mt-1 text-xs text-slate-500">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Select.displayName = 'Select';

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}

export function Checkbox({
  checked,
  onChange,
  label,
  ariaLabel,
  disabled = false,
  className,
}: CheckboxProps) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cn(
        'inline-flex items-center gap-2.5 min-h-[44px] sm:min-h-[28px] cursor-pointer select-none',
        disabled && 'opacity-50 cursor-not-allowed',
        className
      )}
    >
      <span className="relative inline-flex items-center justify-center">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-label={ariaLabel ?? label}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          className={cn(
            'flex h-5 w-5 sm:h-4 sm:w-4 items-center justify-center rounded border transition-colors duration-150',
            'peer-focus-visible:ring-2 peer-focus-visible:ring-[#1E3A5F] peer-focus-visible:ring-offset-2',
            checked
              ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
              : 'border-slate-300 bg-white hover:border-slate-400'
          )}
        >
          {checked && <Check className="h-3.5 w-3.5 sm:h-3 sm:w-3 stroke-[2.5]" aria-hidden="true" />}
        </span>
      </span>
      {label && <span className="text-base sm:text-sm text-slate-800">{label}</span>}
    </label>
  );
}

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className,
}: SwitchProps) {
  const id = useId();
  return (
    <div className={cn('inline-flex items-center justify-between gap-3', className)}>
      {(label || description) && (
        <div className="min-w-0">
          {label && (
            <label htmlFor={id} className="block text-base sm:text-sm font-medium text-slate-900 cursor-pointer">
              {label}
            </label>
          )}
          {description && <p className="text-sm sm:text-xs text-slate-500 mt-0.5">{description}</p>}
        </div>
      )}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-7 w-12 sm:h-6 sm:w-10 shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-150 cursor-pointer',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          checked ? 'bg-[#1E3A5F]' : 'bg-slate-300'
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-5 w-5 sm:h-4 sm:w-4 transform rounded-full bg-white shadow-sm transition-transform duration-150',
            checked ? 'translate-x-5 sm:translate-x-4' : 'translate-x-0.5'
          )}
        />
      </button>
    </div>
  );
}

export interface FilePickerButtonProps {
  accept?: string;
  onFileSelect: (file: File) => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
  children: React.ReactNode;
}

export function FilePickerButton({
  accept,
  onFileSelect,
  disabled = false,
  variant = 'secondary',
  size = 'sm',
  children,
}: FilePickerButtonProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const variantStyles = {
    primary: 'bg-[#1E3A5F] text-white border border-transparent hover:bg-[#162C49]',
    secondary: 'bg-white text-slate-900 border border-slate-200 hover:bg-slate-50 hover:border-slate-300',
    ghost: 'bg-transparent text-slate-700 border border-transparent hover:bg-slate-100',
  };
  const sizeStyles = {
    sm: 'min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-sm sm:text-xs',
    md: 'min-h-[44px] sm:min-h-[38px] px-4 py-2 text-base sm:text-sm',
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFileSelect(file);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2',
          variantStyles[variant],
          sizeStyles[size]
        )}
      >
        {children}
      </button>
    </>
  );
}

