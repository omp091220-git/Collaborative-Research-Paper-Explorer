import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Eye, EyeOff, CheckCircle2, AlertTriangle, KeyRound, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/auth/AuthLayout';
import AuthInput from '../components/auth/AuthInput';
import AuthErrorAlert from '../components/auth/AuthErrorAlert';
import PasswordStrengthMeter from '../components/auth/PasswordStrengthMeter';
import Button from '../components/common/Button';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({ password: '', confirmPassword: '' });
  const [apiError, setApiError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { resetPassword } = useAuth();
  const navigate = useNavigate();

  // Password criteria check
  const isPasswordLengthValid = password.length >= 8 && password.length <= 128;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9\s]/.test(password);
  const isPasswordValid =
    isPasswordLengthValid && hasUpper && hasLower && hasNumber && hasSpecial;

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;

  const validate = () => {
    const errors = { password: '', confirmPassword: '' };
    let isValid = true;

    if (!password) {
      errors.password = 'New password is required.';
      isValid = false;
    } else if (!isPasswordValid) {
      errors.password =
        'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.';
      isValid = false;
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Confirm your new password.';
      isValid = false;
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
      isValid = false;
    }

    setFieldErrors(errors);
    return isValid;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setApiError('');
    if (!token) {
      setApiError('Missing or invalid reset token. Please request a new password reset link.');
      return;
    }

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await resetPassword(token, password);
      setSuccess(true);
      setTimeout(() => {
        navigate('/login');
      }, 2500);
    } catch (err) {
      setApiError(
        err.response?.data?.error ||
          'Failed to reset password. The link may have expired or already been used.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Set New Password"
      subtitle="Choose a secure, strong password to restore access to your account."
      maxWidth="max-w-md"
    >
      {/* 1. Missing Token State */}
      {!token ? (
        <div className="text-center py-4 space-y-6 animate-scaleUp">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
            <AlertTriangle className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold font-heading text-theme-main">
              Invalid or Missing Link
            </h2>
            <p className="text-sm text-theme-secondary leading-relaxed">
              No reset token was detected in your URL. Password reset links are one-time use and expire after 15 minutes.
            </p>
          </div>

          <Link to="/forgot-password" className="block">
            <Button variant="primary" size="lg" className="w-full">
              Request New Reset Link
            </Button>
          </Link>

          <Link
            to="/login"
            className="inline-block text-xs text-theme-muted hover:text-theme-main transition-colors"
          >
            ← Return to Sign In
          </Link>
        </div>
      ) : success ? (
        /* 2. Success State */
        <div className="text-center py-4 space-y-6 animate-scaleUp">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 flex items-center justify-center text-white shadow-xl shadow-emerald-500/25">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold font-heading text-theme-main">
              Password Reset Complete!
            </h2>
            <p className="text-sm text-theme-secondary leading-relaxed">
              Your password has been securely updated and all previous sessions have been signed out. Redirecting to sign in...
            </p>
          </div>

          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={() => navigate('/login')}
          >
            Sign In Now
          </Button>
        </div>
      ) : (
        /* 3. Form State */
        <div className="space-y-6">
          {apiError && <AuthErrorAlert error={apiError} />}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <AuthInput
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              label="New Password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password)
                  setFieldErrors((prev) => ({ ...prev, password: '' }));
              }}
              error={fieldErrors.password}
              iconLeft={Lock}
              autoComplete="new-password"
              required
              disabled={isSubmitting}
              actionRight={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="p-1 text-theme-muted hover:text-theme-main transition-colors focus:outline-none cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              }
            />

            <AuthInput
              id="confirmPassword"
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              label="Confirm New Password"
              placeholder="••••••••••••"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword)
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
              }}
              error={fieldErrors.confirmPassword}
              iconLeft={Lock}
              autoComplete="new-password"
              required
              disabled={isSubmitting}
              actionRight={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  className="p-1 text-theme-muted hover:text-theme-main transition-colors focus:outline-none cursor-pointer"
                  aria-label={
                    showConfirmPassword ? 'Hide password' : 'Show password'
                  }
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              }
            />

            {confirmPassword.length > 0 && (
              <div
                className={`text-xs flex items-center gap-1.5 -mt-3 animate-fadeIn ${
                  passwordsMatch ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {passwordsMatch ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Passwords match</span>
                  </>
                ) : (
                  <span>Passwords do not match yet</span>
                )}
              </div>
            )}

            <PasswordStrengthMeter password={password} />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              disabled={isSubmitting}
              iconLeft={isSubmitting ? null : KeyRound}
              className="w-full"
            >
              {isSubmitting ? 'Updating Password...' : 'Reset Password'}
            </Button>
          </form>

          <div className="pt-4 border-t border-theme-subtle text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1 text-xs font-semibold text-theme-secondary hover:text-theme-main transition-colors"
            >
              <span>Back to Sign In</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
