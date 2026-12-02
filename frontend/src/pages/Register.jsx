import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  User,
  Mail,
  Building2,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
  GraduationCap,
  Microscope,
  CheckCircle2,
  X,
  Plus,
  MailCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/auth/AuthLayout';
import AuthInput from '../components/auth/AuthInput';
import AuthErrorAlert from '../components/auth/AuthErrorAlert';
import PasswordStrengthMeter from '../components/auth/PasswordStrengthMeter';
import Button from '../components/common/Button';

const POPULAR_INTERESTS = [
  'Machine Learning',
  'Natural Language Processing',
  'Computer Vision',
  'Deep Learning',
  'Quantum Computing',
  'Bioinformatics',
  'Robotics',
  'Cybersecurity',
  'Human-Computer Interaction',
  'Data Science',
  'Distributed Systems',
  'Computational Biology',
];

export default function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { register } = useAuth();

  const [role, setRole] = useState('STUDENT');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [researchInterests, setResearchInterests] = useState([]);
  const [customInterest, setCustomInterest] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [apiError, setApiError] = useState(() => {
    const errorParam = searchParams.get('error');
    const messageParam = searchParams.get('message');
    if (errorParam) {
      return messageParam || decodeURIComponent(errorParam);
    }
    return '';
  });
  const [registeredEmail, setRegisteredEmail] = useState(null);

  // Field validation errors
  const [fieldErrors, setFieldErrors] = useState({
    fullName: '',
    email: '',
    affiliation: '',
    password: '',
    confirmPassword: '',
    interests: '',
  });

  const handleGoogleClick = () => {
    setGoogleLoading(true);
    setApiError('');
    window.location.href = '/api/auth/google?from=register';
  };

  // Client-side password validation
  const isPasswordLengthValid = password.length >= 8 && password.length <= 128;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9\s]/.test(password);
  const isPasswordValid =
    isPasswordLengthValid && hasUpper && hasLower && hasNumber && hasSpecial;

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;

  // Tag management
  const handleAddInterest = (tag) => {
    const rawTag = tag || customInterest;
    const trimmed = rawTag.trim();
    if (!trimmed) return;

    if (researchInterests.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      setFieldErrors((prev) => ({
        ...prev,
        interests: `"${trimmed}" is already added.`,
      }));
      return;
    }

    if (researchInterests.length >= 20) {
      setFieldErrors((prev) => ({
        ...prev,
        interests: 'Maximum 20 research interests allowed.',
      }));
      return;
    }

    if (trimmed.length > 50) {
      setFieldErrors((prev) => ({
        ...prev,
        interests: 'Research interest cannot exceed 50 characters.',
      }));
      return;
    }

    setFieldErrors((prev) => ({ ...prev, interests: '' }));
    setResearchInterests((prev) => [...prev, trimmed]);
    setCustomInterest('');
  };

  const handleRemoveInterest = (tagToRemove) => {
    setResearchInterests((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleKeyDownInterest = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddInterest();
    }
  };

  // Validation before submission
  const validateForm = () => {
    const errors = {
      fullName: '',
      email: '',
      affiliation: '',
      password: '',
      confirmPassword: '',
      interests: '',
    };
    let isValid = true;

    if (!fullName.trim()) {
      errors.fullName = 'Full name is required.';
      isValid = false;
    } else if (fullName.trim().length > 150) {
      errors.fullName = 'Full name cannot exceed 150 characters.';
      isValid = false;
    }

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

    if (!affiliation.trim()) {
      errors.affiliation = 'Affiliation / institution is required.';
      isValid = false;
    } else if (affiliation.trim().length > 255) {
      errors.affiliation = 'Affiliation cannot exceed 255 characters.';
      isValid = false;
    }

    if (!password) {
      errors.password = 'Password is required.';
      isValid = false;
    } else if (!isPasswordValid) {
      errors.password =
        'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.';
      isValid = false;
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Confirm your password.';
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
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        role,
        affiliation: affiliation.trim(),
        research_interests: researchInterests,
      });

      setRegisteredEmail(email.trim());
    } catch (err) {
      setApiError(
        err.response?.data?.error || 'Registration failed. Please check your information and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Registration Success State ──────────────────────────────────────────
  if (registeredEmail) {
    return (
      <AuthLayout
        maxWidth="max-w-lg"
        showBackToHome={false}
      >
        <div className="text-center py-2 space-y-6 animate-scaleUp">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 flex items-center justify-center text-white shadow-xl shadow-emerald-500/25">
            <MailCheck className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-heading text-theme-main">
              Verify Your Email
            </h1>
            <p className="text-sm text-theme-secondary leading-relaxed">
              We have dispatched an activation link to your email address:
            </p>
          </div>

          <div className="p-3.5 bg-violet-500/10 border border-violet-500/25 rounded-2xl text-violet-300 font-mono font-semibold text-sm break-all">
            {registeredEmail}
          </div>

          <div className="p-4 rounded-2xl bg-theme-secondary border border-theme-subtle text-xs text-theme-muted space-y-1.5 text-left">
            <p className="font-semibold text-theme-main">Next steps:</p>
            <p>1. Open your inbox and click the verification button.</p>
            <p>2. If you do not see the email within 2 minutes, check your spam folder.</p>
            <p>3. The verification link remains valid for 24 hours.</p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button
              variant="primary"
              size="md"
              className="flex-1"
              onClick={() => navigate('/login')}
            >
              Sign In to Account
            </Button>
            <Button
              variant="secondary"
              size="md"
              className="flex-1"
              onClick={() =>
                navigate(`/verify-email?email=${encodeURIComponent(registeredEmail)}`)
              }
            >
              Enter Code or Resend
            </Button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  // ─── Registration Form ───────────────────────────────────────────────────
  return (
    <AuthLayout
      title="Create Your Account"
      subtitle="Join researchers and scholars in exploring, discussing, and collaborating on academic papers."
      maxWidth="max-w-2xl"
    >
      {/* API Error Alert */}
      {apiError && (
        <div className="mb-6">
          <AuthErrorAlert error={apiError} />
        </div>
      )}

      {/* Continue with Google Button */}
      <div className="mb-6">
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
            Or register with email
          </span>
          <div className="flex-1 h-px bg-theme-subtle" />
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* Role Selection Tabs */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-theme-secondary">
            Account Type <span className="text-rose-500" aria-hidden="true">*</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Student Account */}
            <button
              type="button"
              onClick={() => {
                setRole('STUDENT');
                if (apiError) setApiError('');
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                role === 'STUDENT'
                  ? 'bg-violet-500/10 border-violet-500 ring-1 ring-violet-500/40 shadow-sm'
                  : 'bg-theme-secondary border-theme-strong hover:bg-theme-elevated hover:border-violet-400/40'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                  <GraduationCap className="w-4 h-4" />
                </div>
                {role === 'STUDENT' && (
                  <CheckCircle2 className="w-4 h-4 text-violet-400" />
                )}
              </div>
              <p className="font-bold text-sm text-theme-main">Student</p>
              <p className="text-xs text-theme-muted mt-0.5">
                Read, bookmark, participate in discussions, and request paper access.
              </p>
            </button>

            {/* Researcher Account */}
            <button
              type="button"
              onClick={() => {
                setRole('RESEARCHER');
                if (apiError) setApiError('');
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                role === 'RESEARCHER'
                  ? 'bg-violet-500/10 border-violet-500 ring-1 ring-violet-500/40 shadow-sm'
                  : 'bg-theme-secondary border-theme-strong hover:bg-theme-elevated hover:border-violet-400/40'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-8 h-8 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
                  <Microscope className="w-4 h-4" />
                </div>
                {role === 'RESEARCHER' && (
                  <CheckCircle2 className="w-4 h-4 text-violet-400" />
                )}
              </div>
              <p className="font-bold text-sm text-theme-main">Researcher</p>
              <p className="text-xs text-theme-muted mt-0.5">
                Upload preprints, manage collections, approve access requests, and lead research groups.
              </p>
            </button>
          </div>

          {role === 'RESEARCHER' && (
            <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 p-2.5 rounded-xl animate-fadeIn">
              <strong>Notice:</strong> Researcher accounts require an approved institutional email address (e.g. .edu, .ac.in, or affiliated research lab domain).
            </p>
          )}
        </div>

        {/* Name & Institutional Email Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <AuthInput
            id="fullName"
            name="fullName"
            type="text"
            label="Full Name"
            placeholder="Dr. Eleanor Vance"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (fieldErrors.fullName)
                setFieldErrors((prev) => ({ ...prev, fullName: '' }));
            }}
            error={fieldErrors.fullName}
            iconLeft={User}
            autoComplete="name"
            maxLength={150}
            required
            disabled={isSubmitting}
          />

          <AuthInput
            id="email"
            name="email"
            type="email"
            label={
              role === 'RESEARCHER'
                ? 'Institutional Email'
                : 'Email Address'
            }
            placeholder={
              role === 'RESEARCHER' ? 'eleanor@university.edu' : 'eleanor@example.com'
            }
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email)
                setFieldErrors((prev) => ({ ...prev, email: '' }));
            }}
            error={fieldErrors.email}
            iconLeft={Mail}
            autoComplete="email"
            maxLength={255}
            required
            disabled={isSubmitting}
          />
        </div>

        {/* Affiliation / Institution */}
        <AuthInput
          id="affiliation"
          name="affiliation"
          type="text"
          label="Affiliation / Academic Institution"
          placeholder="e.g. Stanford University, MIT, Max Planck Institute, Oxford"
          value={affiliation}
          onChange={(e) => {
            setAffiliation(e.target.value);
            if (fieldErrors.affiliation)
              setFieldErrors((prev) => ({ ...prev, affiliation: '' }));
          }}
          error={fieldErrors.affiliation}
          iconLeft={Building2}
          maxLength={255}
          required
          disabled={isSubmitting}
        />

        {/* Research Interests (Interactive Tag Picker) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor="customInterestInput"
              className="font-semibold text-theme-secondary"
            >
              Research Interests & Disciplines
            </label>
            <span className="text-theme-muted font-mono">
              {researchInterests.length}/20 added
            </span>
          </div>

          {/* Input & Add Button */}
          <div className="flex gap-2">
            <input
              id="customInterestInput"
              type="text"
              value={customInterest}
              onChange={(e) => setCustomInterest(e.target.value)}
              onKeyDown={handleKeyDownInterest}
              placeholder="Add field or sub-topic (e.g. Graph Neural Networks)"
              maxLength={50}
              disabled={isSubmitting || researchInterests.length >= 20}
              className="flex-1 rounded-xl bg-theme-secondary border border-theme-strong px-3.5 py-2 text-sm text-theme-main placeholder:text-theme-muted focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 outline-none transition"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              iconLeft={Plus}
              onClick={() => handleAddInterest()}
              disabled={
                !customInterest.trim() ||
                researchInterests.length >= 20 ||
                isSubmitting
              }
            >
              Add
            </Button>
          </div>

          {fieldErrors.interests && (
            <p className="text-xs text-rose-400 font-medium">
              {fieldErrors.interests}
            </p>
          )}

          {/* Selected Interest Chips */}
          {researchInterests.length > 0 && (
            <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-theme-secondary/50 border border-theme-subtle">
              {researchInterests.map((interest) => (
                <span
                  key={interest}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-violet-500/15 text-violet-300 border border-violet-500/30 animate-fadeIn"
                >
                  <span>{interest}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveInterest(interest)}
                    className="hover:text-white rounded-full focus:outline-none cursor-pointer"
                    aria-label={`Remove interest ${interest}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Quick Suggestions */}
          <div className="space-y-1.5 pt-1">
            <p className="text-[11px] text-theme-muted uppercase tracking-wider font-semibold">
              Popular topics (click to add):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {POPULAR_INTERESTS.filter(
                (item) =>
                  !researchInterests.some(
                    (t) => t.toLowerCase() === item.toLowerCase()
                  )
              )
                .slice(0, 8)
                .map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => handleAddInterest(topic)}
                    disabled={isSubmitting || researchInterests.length >= 20}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border border-theme-subtle bg-theme-secondary hover:bg-theme-elevated text-theme-secondary hover:text-theme-main transition cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3 h-3 text-violet-400" />
                    <span>{topic}</span>
                  </button>
                ))}
            </div>
          </div>
        </div>

        {/* Password & Confirm Password Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <AuthInput
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            label="Password"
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
            maxLength={128}
            required
            disabled={isSubmitting || googleLoading}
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
            label="Confirm Password"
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
            maxLength={128}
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
        </div>

        {/* Live Password Match Confirmation */}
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

        {/* Dynamic Password Strength Visualizer */}
        <PasswordStrengthMeter password={password} />

        {/* Register Submit Button */}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={isSubmitting}
          disabled={isSubmitting}
          iconLeft={isSubmitting ? null : UserPlus}
          className="w-full mt-4"
        >
          {isSubmitting
            ? 'Creating your account...'
            : `Complete Registration as ${
                role === 'STUDENT' ? 'Student' : 'Researcher'
              }`}
        </Button>
      </form>

      {/* Return to Sign In */}
      <div className="mt-8 pt-6 border-t border-theme-subtle text-center">
        <p className="text-sm text-theme-secondary">
          Already registered on ScholarSphere?{' '}
          <Link
            to="/login"
            className="text-violet-400 hover:text-violet-300 font-bold transition-colors"
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
