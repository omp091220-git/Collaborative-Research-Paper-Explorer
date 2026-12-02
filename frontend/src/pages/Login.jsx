
import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, LogIn, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/auth/AuthLayout';
import AuthInput from '../components/auth/AuthInput';
import AuthErrorAlert from '../components/auth/AuthErrorAlert';
import Button from '../components/common/Button';
import AppLoadingScreen from '../components/common/AppLoadingScreen';

export default function Login() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, loading: authLoading, login, getSsoConfig } = useAuth();

  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem('crpe_remembered_email') || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem('crpe_remembered_email'));
    } catch {
      return false;
    }
  });

  const [showPassword, setShowPassword] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [ssoConfig, setSsoConfig] = useState(null);

  // Field-level validation errors
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });

  // Initial error from query params (e.g. SSO or session timeout)
  const [apiError, setApiError] = useState(() => {
    const errorParam = searchParams.get('error');
    const messageParam = searchParams.get('message');

    if (errorParam === 'session_expired') {
      return (
        messageParam ||
        'Your session has expired due to 30 minutes of inactivity. Please sign in again.'
      );
    }
    if (errorParam === 'institutional_domain_required') {
      return (
        messageParam ||
        'Institutional email required: Your Google account domain is not authorized for institutional access.'
      );
    }
    if (errorParam === 'sso_failed') {
      return (
        messageParam ||
        'Google login failed. Please ensure you authorize the application or try again.'
      );
    }
    if (errorParam) {
      return messageParam || decodeURIComponent(errorParam);
    }

    return '';
  });

  // Redirect if already authenticated
  useEffect(() => {
    if (!authLoading && user) {
      const destination = location.state?.from?.pathname || '/dashboard';
      navigate(destination, { replace: true });
    }
  }, [authLoading, user, navigate, location.state]);

  // Fetch Institutional SSO configuration
  useEffect(() => {
    let mounted = true;
    const fetchConfig = async () => {
      try {
        const config = await getSsoConfig();
        if (mounted) setSsoConfig(config);
      } catch {
        if (mounted) setSsoConfig({ enabled: false });
      }
    };

    fetchConfig();
    return () => {
      mounted = false;
    };
  }, [getSsoConfig]);

  // Inline validation
  const validateForm = () => {
    const errors = { email: '', password: '' };
    let isValid = true;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
      isValid = false;
    } else {
      const emailRegex = /^[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/;
      if (!emailRegex.test(trimmedEmail)) {
        errors.email = 'Please enter a valid email address.';
        isValid = false;
      }
    }

    if (!password) {
      errors.password = 'Password is required.';
      isValid = false;
    }

    setFieldErrors(errors);
    return isValid;
  };

  const handleEmailChange = (e) => {
    setEmail(e.target.value);
    if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
    if (apiError) setApiError('');
  };

  const handlePasswordChange = (e) => {
    setPassword(e.target.value);
    if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
    if (apiError) setApiError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setApiError('');
    setUnverifiedEmail('');

    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      await login(email.trim(), password);

      // Persist or clear remembered email
      try {
        if (rememberMe) {
          localStorage.setItem('crpe_remembered_email', email.trim());
        } else {
          localStorage.removeItem('crpe_remembered_email');
        }
      } catch {
        // Storage unavailable
      }

      const destination = location.state?.from?.pathname || '/dashboard';
      navigate(destination, { replace: true });
    } catch (err) {
      const responseData = err.response?.data;

      if (responseData?.unverified) {
        setUnverifiedEmail(email.trim());
        setApiError(
          responseData.error ||
            'Your email address is not verified. Please verify your email before logging in.'
        );
      } else {
        setApiError(
          responseData?.error || 'Invalid email or password. Please try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Continue with Google OAuth
  const handleGoogleClick = () => {
    setGoogleLoading(true);
    setApiError('');
    window.location.href = '/api/auth/google';
  };

  // Continue with Institutional SSO
  const handleSsoClick = () => {
    window.location.href = '/api/auth/sso/login';
  };

  // Prevent flicker during initial session authentication
  if (authLoading) {
    return <AppLoadingScreen message="Checking session..." />;
  }

  return (
    <AuthLayout
      title="Welcome Back"
      subtitle="Sign in to collaborate, discover preprints, and annotate research papers."
      maxWidth="max-w-md"
    >
      {/* API / Session Error Alert */}
      {apiError && (
        <div className="mb-6">
          <AuthErrorAlert
            error={apiError}
            unverifiedEmail={unverifiedEmail}
            variant={apiError.includes('session') ? 'warning' : 'error'}
          />
        </div>
      )}

      {/* External / OAuth Providers */}
      <div className="mb-6 space-y-3">
        {/* Institutional SSO Login if enabled */}
        {ssoConfig?.enabled && (
          <button
            type="button"
            onClick={handleSsoClick}
            disabled={isSubmitting || googleLoading}
            className="w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-xl border border-theme-strong bg-theme-secondary hover:bg-theme-elevated text-theme-main text-sm font-semibold transition-all shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>{ssoConfig.buttonText || 'Sign in with Institutional SSO'}</span>
          </button>
        )}

        {/* Continue with Google Button */}
        <button
          type="button"
          onClick={handleGoogleClick}
          disabled={googleLoading || isSubmitting}
          aria-label="Continue with Google"
          className="w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-xl border border-theme-strong bg-theme-secondary hover:bg-theme-elevated text-theme-main text-sm font-semibold transition-all shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {googleLoading ? (
            <svg
              className="animate-spin h-4 w-4 text-violet-400"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
              />
            </svg>
          ) : (
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
          )}
          <span>
            {googleLoading ? 'Connecting to Google...' : 'Continue with Google'}
          </span>
        </button>

        <div className="flex items-center my-6">
          <div className="flex-1 h-px bg-theme-subtle" />
          <span className="px-3 text-[11px] font-bold uppercase tracking-wider text-theme-muted">
            Or sign in with email
          </span>
          <div className="flex-1 h-px bg-theme-subtle" />
        </div>
      </div>

      {/* Login Credentials Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Email Address */}
        <AuthInput
          id="email"
          name="email"
          type="email"
          label="Institutional / Account Email"
          placeholder="name@university.edu or researcher@lab.org"
          value={email}
          onChange={handleEmailChange}
          error={fieldErrors.email}
          iconLeft={Mail}
          autoComplete="email"
          required
          disabled={isSubmitting || googleLoading}
        />

        {/* Password */}
        <AuthInput
          id="password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          label="Password"
          placeholder="••••••••••••"
          value={password}
          onChange={handlePasswordChange}
          error={fieldErrors.password}
          iconLeft={Lock}
          autoComplete="current-password"
          required
          disabled={isSubmitting || googleLoading}
          actionRight={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-theme-muted hover:text-theme-main hover:bg-theme-elevated transition-colors focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 cursor-pointer"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              tabIndex={0}
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4 shrink-0" />
              ) : (
                <Eye className="w-4 h-4 shrink-0" />
              )}
            </button>
          }
        />

        {/* Remember Me & Forgot Password Row */}
        <div className="flex items-center justify-between text-xs pt-1">
          <label className="flex items-center gap-2 cursor-pointer select-none text-theme-secondary hover:text-theme-main transition-colors">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={isSubmitting || googleLoading}
              className="w-4 h-4 rounded border-theme-strong bg-theme-secondary text-violet-600 focus:ring-violet-500/30 focus:ring-offset-0 transition cursor-pointer"
            />
            <span>Remember email</span>
          </label>

          <Link
            to="/forgot-password"
            className="text-violet-400 hover:text-violet-300 font-semibold transition-colors focus:outline-none focus:underline"
          >
            Forgot password?
          </Link>
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={isSubmitting}
          disabled={isSubmitting || googleLoading}
          iconLeft={isSubmitting ? null : LogIn}
          className="w-full mt-2"
        >
          {isSubmitting ? 'Signing in...' : 'Sign In'}
        </Button>
      </form>

      {/* Bottom Separator & Navigation */}
      <div className="mt-8 pt-6 border-t border-theme-subtle space-y-3 text-center">
        <p className="text-sm text-theme-secondary">
          Don't have an account yet?{' '}
          <Link
            to="/register"
            className="inline-flex items-center gap-1 text-violet-400 hover:text-violet-300 font-bold transition-colors"
          >
            <span>Create one</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </p>

        <p className="text-xs text-theme-muted">
          Need to confirm your email address?{' '}
          <Link
            to="/verify-email"
            className="text-theme-secondary hover:text-violet-400 underline transition-colors"
          >
            Verify here
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
