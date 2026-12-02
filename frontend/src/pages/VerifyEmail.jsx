import { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Mail, CheckCircle2, RefreshCw, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/auth/AuthLayout';
import AuthInput from '../components/auth/AuthInput';
import AuthErrorAlert from '../components/auth/AuthErrorAlert';
import Button from '../components/common/Button';

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const initialEmail = searchParams.get('email') || '';

  const { verifyEmail, resendVerification } = useAuth();

  const [verificationStatus, setVerificationStatus] = useState(token ? 'verifying' : 'idle');
  const [verificationMessage, setVerificationMessage] = useState('');

  const [resendEmail, setResendEmail] = useState(initialEmail);
  const [resendStatus, setResendStatus] = useState('idle'); // idle, sending, sent, error
  const [resendMessage, setResendMessage] = useState('');
  const [fieldError, setFieldError] = useState('');

  const verificationAttempted = useRef(false);

  useEffect(() => {
    if (!token || verificationAttempted.current) return;
    verificationAttempted.current = true;

    const runVerification = async () => {
      try {
        const res = await verifyEmail(token);
        setVerificationStatus('success');
        setVerificationMessage(
          res.message || 'Your email address has been verified successfully.'
        );
      } catch (err) {
        setVerificationStatus('error');
        setVerificationMessage(
          err.response?.data?.error ||
            'Verification link is invalid or has expired. Please request a new link below.'
        );
      }
    };

    runVerification();
  }, [token, verifyEmail]);

  const handleResend = async (e) => {
    e.preventDefault();
    const trimmed = resendEmail.trim();
    if (!trimmed) {
      setFieldError('Email address is required.');
      return;
    }

    const emailRegex = /^[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/;
    if (!emailRegex.test(trimmed)) {
      setFieldError('Please enter a valid email address.');
      return;
    }

    setFieldError('');
    setResendStatus('sending');
    setResendMessage('');

    try {
      const res = await resendVerification(trimmed);
      setResendStatus('sent');
      setResendMessage(
        res.message ||
          'If an account exists with this email, a new verification link has been sent.'
      );
    } catch (err) {
      setResendStatus('error');
      setResendMessage(
        err.response?.data?.error ||
          'Unable to send verification email. Please try again later.'
      );
    }
  };

  return (
    <AuthLayout
      title={
        verificationStatus === 'verifying'
          ? 'Confirming Email'
          : verificationStatus === 'success'
          ? 'Email Verified'
          : 'Email Verification'
      }
      subtitle={
        verificationStatus === 'verifying'
          ? 'Validating your secure verification token...'
          : verificationStatus === 'success'
          ? 'Your account is ready for active research.'
          : 'Activate your account or request a fresh verification link.'
      }
      maxWidth="max-w-md"
    >
      {/* 1. Verifying State */}
      {verificationStatus === 'verifying' && (
        <div className="py-8 text-center space-y-4 animate-scaleUp">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-violet-500/10 border border-violet-500/25 flex items-center justify-center text-violet-400">
            <RefreshCw className="w-7 h-7 animate-spin" />
          </div>
          <p className="text-sm font-semibold text-theme-main">
            Verifying your security credentials...
          </p>
          <p className="text-xs text-theme-muted">
            This only takes a few moments.
          </p>
        </div>
      )}

      {/* 2. Success State */}
      {verificationStatus === 'success' && (
        <div className="py-2 text-center space-y-6 animate-scaleUp">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 flex items-center justify-center text-white shadow-xl shadow-emerald-500/25">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold font-heading text-theme-main">
              Account Activated!
            </h2>
            <p className="text-sm text-theme-secondary leading-relaxed">
              {verificationMessage}
            </p>
          </div>

          <Link to="/login" className="block pt-2">
            <Button variant="primary" size="lg" className="w-full">
              Sign In to Your Workspace
            </Button>
          </Link>
        </div>
      )}

      {/* 3. Error or Idle (Resend) State */}
      {(verificationStatus === 'error' || verificationStatus === 'idle') && (
        <div className="space-y-6">
          {verificationStatus === 'error' && (
            <AuthErrorAlert error={verificationMessage} />
          )}

          {resendStatus === 'sent' && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm leading-relaxed flex items-start gap-3 animate-fadeIn">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400 mt-0.5" />
              <div>
                <p className="font-semibold text-emerald-200">Email Dispatched</p>
                <p className="text-xs text-emerald-300/90 mt-0.5">{resendMessage}</p>
              </div>
            </div>
          )}

          {resendStatus === 'error' && (
            <AuthErrorAlert error={resendMessage} />
          )}

          <div className="space-y-1">
            <h3 className="text-sm font-bold text-theme-main">
              {verificationStatus === 'error' ? 'Request a New Link' : 'Resend Verification Email'}
            </h3>
            <p className="text-xs text-theme-muted">
              Enter your registered email address and we will dispatch a fresh 24-hour verification link.
            </p>
          </div>

          <form onSubmit={handleResend} noValidate className="space-y-4">
            <AuthInput
              id="resendEmail"
              name="resendEmail"
              type="email"
              label="Account Email Address"
              placeholder="you@university.edu"
              value={resendEmail}
              onChange={(e) => {
                setResendEmail(e.target.value);
                if (fieldError) setFieldError('');
                if (resendStatus === 'error') setResendStatus('idle');
              }}
              error={fieldError}
              iconLeft={Mail}
              autoComplete="email"
              required
              disabled={resendStatus === 'sending'}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={resendStatus === 'sending'}
              disabled={resendStatus === 'sending'}
              iconLeft={resendStatus === 'sending' ? null : RefreshCw}
              className="w-full"
            >
              {resendStatus === 'sending' ? 'Sending Link...' : 'Resend Verification Link'}
            </Button>
          </form>

          <div className="pt-4 border-t border-theme-subtle text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-theme-secondary hover:text-theme-main transition-colors"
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
