import { useMemo } from 'react';
import { Check, Circle } from 'lucide-react';

export default function PasswordStrengthMeter({ password = '' }) {
  const criteria = useMemo(() => {
    const isLengthValid = password.length >= 8;
    const hasUpper = /[A-Z]/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSpecial = /[^A-Za-z0-9\s]/.test(password);

    const passedCount = [
      isLengthValid,
      hasUpper && hasLower,
      hasNumber,
      hasSpecial,
    ].filter(Boolean).length;

    let label = 'Too weak';
    let colorClass = 'bg-rose-500';
    let textClass = 'text-rose-400';

    if (password.length === 0) {
      label = '';
      colorClass = 'bg-theme-subtle';
      textClass = 'text-theme-muted';
    } else if (passedCount === 1) {
      label = 'Weak';
      colorClass = 'bg-rose-500';
      textClass = 'text-rose-400';
    } else if (passedCount === 2) {
      label = 'Fair';
      colorClass = 'bg-amber-500';
      textClass = 'text-amber-400';
    } else if (passedCount === 3) {
      label = 'Good';
      colorClass = 'bg-sky-500';
      textClass = 'text-sky-400';
    } else if (passedCount === 4) {
      label = 'Strong';
      colorClass = 'bg-emerald-500';
      textClass = 'text-emerald-400';
    }

    return {
      isLengthValid,
      hasUpperAndLower: hasUpper && hasLower,
      hasNumber,
      hasSpecial,
      passedCount,
      label,
      colorClass,
      textClass,
    };
  }, [password]);

  if (!password) {
    return null;
  }

  return (
    <div className="space-y-3 p-3.5 rounded-2xl bg-theme-secondary/70 border border-theme-subtle animate-fadeIn">
      {/* Strength Bar & Label */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-theme-muted font-medium">Password strength</span>
          <span className={`font-semibold ${criteria.textClass}`}>
            {criteria.label}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5 h-1.5">
          {[1, 2, 3, 4].map((step) => (
            <div
              key={step}
              className={`rounded-full transition-all duration-300 ${
                step <= criteria.passedCount
                  ? criteria.colorClass
                  : 'bg-theme-elevated'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Criteria Checklist */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs pt-1 border-t border-theme-subtle">
        <div
          className={`flex items-center gap-1.5 transition-colors duration-150 ${
            criteria.isLengthValid ? 'text-emerald-400 font-medium' : 'text-theme-muted'
          }`}
        >
          {criteria.isLengthValid ? (
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <Circle className="w-3 h-3 text-theme-muted/50 shrink-0" />
          )}
          <span>At least 8 characters</span>
        </div>

        <div
          className={`flex items-center gap-1.5 transition-colors duration-150 ${
            criteria.hasUpperAndLower ? 'text-emerald-400 font-medium' : 'text-theme-muted'
          }`}
        >
          {criteria.hasUpperAndLower ? (
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <Circle className="w-3 h-3 text-theme-muted/50 shrink-0" />
          )}
          <span>Upper & lowercase</span>
        </div>

        <div
          className={`flex items-center gap-1.5 transition-colors duration-150 ${
            criteria.hasNumber ? 'text-emerald-400 font-medium' : 'text-theme-muted'
          }`}
        >
          {criteria.hasNumber ? (
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <Circle className="w-3 h-3 text-theme-muted/50 shrink-0" />
          )}
          <span>At least one number</span>
        </div>

        <div
          className={`flex items-center gap-1.5 transition-colors duration-150 ${
            criteria.hasSpecial ? 'text-emerald-400 font-medium' : 'text-theme-muted'
          }`}
        >
          {criteria.hasSpecial ? (
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <Circle className="w-3 h-3 text-theme-muted/50 shrink-0" />
          )}
          <span>Special character</span>
        </div>
      </div>
    </div>
  );
}
