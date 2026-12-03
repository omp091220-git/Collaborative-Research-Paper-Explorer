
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
  const { user, loading: authLoading, login } = useAuth();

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
          disabled={isSubmitting}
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
          disabled={isSubmitting}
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
              disabled={isSubmitting}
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
          disabled={isSubmitting}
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
