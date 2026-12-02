import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, KeyRound, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/auth/AuthLayout';
import AuthInput from '../components/auth/AuthInput';
import AuthErrorAlert from '../components/auth/AuthErrorAlert';
import Button from '../components/common/Button';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [apiError, setApiError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { forgotPassword } = useAuth();

  const validate = () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setFieldError('Email address is required.');
      return false;
    }
    const emailRegex = /^[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/;
    if (!emailRegex.test(trimmed)) {
      setFieldError('Please enter a valid email address.');
      return false;
    }
    setFieldError('');
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setApiError('');
    setSuccessMessage('');

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const data = await forgotPassword(email.trim());
      setSuccessMessage(
        data.message ||
          'If an account with that email exists, a password reset link has been dispatched.'
      );
    } catch (err) {
      setApiError(
        err.response?.data?.error ||
          'Unable to request password reset. Please try again later.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Forgot Password?"
      subtitle="Enter your account email and we will send you a secure link to reset your credentials."
      maxWidth="max-w-md"
    >
      {/* Success State */}
      {successMessage ? (
        <div className="text-center py-2 space-y-6 animate-scaleUp">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 flex items-center justify-center text-white shadow-xl shadow-emerald-500/25">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold font-heading text-theme-main">
              Check Your Inbox
            </h2>
            <p className="text-sm text-theme-secondary leading-relaxed">
              {successMessage}
            </p>
          </div>

          <div className="p-3.5 bg-theme-secondary border border-theme-subtle rounded-2xl text-xs text-theme-muted space-y-1 text-left">
            <p className="font-semibold text-theme-main">Security note:</p>
            <p>• The reset link is valid for 15 minutes.</p>
            <p>• For security, the link can only be used once.</p>
            <p>• If you don't receive an email, check your spam or institutional filter.</p>
          </div>

          <div className="pt-2">
            <Link to="/login" className="w-full inline-block">
              <Button variant="secondary" size="md" className="w-full">
                ← Return to Sign In
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        /* Form State */
        <div className="space-y-6">
          {apiError && <AuthErrorAlert error={apiError} />}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <AuthInput
              id="email"
              name="email"
              type="email"
              label="Account Email Address"
              placeholder="you@university.edu"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldError) setFieldError('');
                if (apiError) setApiError('');
              }}
              error={fieldError}
              iconLeft={Mail}
              autoComplete="email"
              required
              disabled={isSubmitting}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              disabled={isSubmitting}
              iconLeft={isSubmitting ? null : KeyRound}
              className="w-full"
            >
              {isSubmitting ? 'Sending Reset Link...' : 'Send Reset Link'}
            </Button>
          </form>

          <div className="pt-4 border-t border-theme-subtle text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-theme-secondary hover:text-theme-main transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
