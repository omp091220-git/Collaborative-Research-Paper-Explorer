import { AlertCircle, AlertTriangle, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function AuthErrorAlert({
  error,
  unverifiedEmail,
  variant = 'error',
  className = '',
}) {
  if (!error) return null;

  const isWarning = variant === 'warning';

  return (
    <div
      role="alert"
      className={`p-4 rounded-2xl border text-sm leading-relaxed animate-fadeIn ${
        isWarning
          ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
          : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
      } ${className}`}
    >
      <div className="flex items-start gap-3">
        {isWarning ? (
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        ) : (
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
        )}

        <div className="flex-1 space-y-2">
          <p className="font-medium text-theme-main">{error}</p>

          {unverifiedEmail && (
            <div className="pt-2 border-t border-rose-500/20">
              <Link
                to={`/verify-email?email=${encodeURIComponent(unverifiedEmail)}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 hover:text-white transition-colors"
              >
                <span>Resend verification email or enter verification code</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
