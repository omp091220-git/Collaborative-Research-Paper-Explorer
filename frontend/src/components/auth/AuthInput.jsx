import { forwardRef } from 'react';
import { AlertCircle } from 'lucide-react';

const AuthInput = forwardRef(function AuthInput(
  {
    id,
    name,
    type = 'text',
    label,
    value,
    onChange,
    placeholder,
    error,
    helperText,
    iconLeft: IconLeft,
    actionRight,
    required = false,
    disabled = false,
    autoComplete,
    className = '',
    inputClassName = '',
    maxLength,
    ...props
  },
  ref
) {
  const inputId = id || name;
  const hasError = Boolean(error);

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <div className="flex items-center justify-between">
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-theme-secondary"
          >
            {label}
            {required && <span className="text-rose-500 ml-1" aria-hidden="true">*</span>}
          </label>
          {maxLength && (
            <span className="text-[11px] text-theme-muted font-mono">
              {String(value || '').length}/{maxLength}
            </span>
          )}
        </div>
      )}

      <div className="relative flex items-center">
        {IconLeft && (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 z-10 flex w-11 items-center justify-center text-theme-muted transition-colors duration-150"
            aria-hidden="true"
          >
            <IconLeft className="w-4 h-4 shrink-0" />
          </div>
        )}

        <input
          ref={ref}
          id={inputId}
          name={name || id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          maxLength={maxLength}
          aria-invalid={hasError}
          aria-describedby={hasError ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined}
          className={`
            h-11 w-full min-w-0 appearance-none rounded-xl bg-theme-secondary text-theme-main placeholder:text-theme-muted text-sm leading-5
            border transition-all duration-150 py-2.5 outline-none focus-visible:outline-none
            disabled:opacity-50 disabled:cursor-not-allowed
            ${IconLeft ? 'pl-11' : 'pl-3.5'}
            ${actionRight ? 'pr-12' : 'pr-3.5'}
            ${
              hasError
                ? 'border-rose-500/80 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                : 'border-theme-strong hover:border-violet-400/40 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25'
            }
            ${inputClassName}
          `}
          {...props}
        />

        {actionRight && (
          <div className="absolute inset-y-0 right-1.5 z-10 flex min-w-8 items-center justify-center">
            {actionRight}
          </div>
        )}
      </div>

      {hasError && (
        <div
          id={`${inputId}-error`}
          role="alert"
          className="flex items-center gap-1.5 text-xs text-rose-400 font-medium pt-0.5 animate-fadeIn"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!hasError && helperText && (
        <p id={`${inputId}-helper`} className="text-xs text-theme-muted">
          {helperText}
        </p>
      )}
    </div>
  );
});

AuthInput.displayName = 'AuthInput';

export default AuthInput;
