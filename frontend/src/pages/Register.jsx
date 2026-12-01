import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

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
];

export default function Register() {
  const [searchParams] = useSearchParams();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [researchInterests, setResearchInterests] = useState([]);
  const [customInterest, setCustomInterest] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [role, setRole] = useState('STUDENT');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState(null);

  const [error, setError] = useState(() => {
    const errorParam = searchParams.get('error');
    const messageParam = searchParams.get('message');
    if (errorParam) {
      return messageParam || decodeURIComponent(errorParam);
    }
    return '';
  });

  const { register } = useAuth();

  const handleGoogleClick = () => {
    setGoogleLoading(true);
    setError('');
    window.location.href = '/api/auth/google?from=register';
  };

  // Password policy criteria
  const isLengthValid = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9\s]/.test(password);
  const isPasswordStrong =
    isLengthValid && hasUpper && hasLower && hasNumber && hasSpecial;

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;

  const handleAddInterest = (tag) => {
    const trimmed = (tag || customInterest).trim();
    if (!trimmed) return;

    if (researchInterests.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setError(`"${trimmed}" is already added.`);
      return;
    }

    if (researchInterests.length >= 20) {
      setError('You can add up to 20 research interests.');
      return;
    }

    if (trimmed.length > 50) {
      setError('Research interest cannot exceed 50 characters.');
      return;
    }

    setError('');
    setResearchInterests([...researchInterests, trimmed]);
    setCustomInterest('');
  };

  const handleRemoveInterest = (tagToRemove) => {
    setResearchInterests(researchInterests.filter((tag) => tag !== tagToRemove));
  };

  const handleKeyDownInterest = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddInterest();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (
      !fullName.trim() ||
      !email.trim() ||
      !affiliation.trim() ||
      !password ||
      !confirmPassword ||
      !role
    ) {
      setError('Please fill in all required fields.');
      return;
    }

    if (!isPasswordStrong) {
      setError(
        'Password must be at least 8 characters long and contain uppercase, lowercase, a number, and a special character.'
      );
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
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
      setError(err.response?.data?.error || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (registeredEmail) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-slate-50 to-purple-100 font-sans py-10 px-4">
        <div className="relative bg-white/95 backdrop-blur-sm p-8 md:p-10 rounded-2xl shadow-2xl w-full max-w-lg border border-white/50 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg text-3xl text-white">
            ✉️
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">
            Verify Your Email Address
          </h2>
          <p className="text-slate-600 text-sm mb-4 leading-relaxed">
            Your account has been created successfully! We sent a verification link to:
          </p>
          <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-lg text-indigo-800 font-semibold text-sm mb-6 break-all">
            {registeredEmail}
          </div>
          <p className="text-slate-500 text-xs mb-6">
            Please check your inbox and click the verification link to activate your account before logging in. If you don't see it, check your spam folder.
          </p>
          <div className="flex flex-col gap-3">
            <Link
              to="/login"
              className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg font-semibold shadow hover:from-indigo-700 hover:to-purple-700 transition"
            >
              Go to Sign In
            </Link>
            <Link
              to={`/verify-email?email=${encodeURIComponent(registeredEmail)}`}
              className="w-full py-2.5 border border-slate-300 text-slate-700 rounded-lg font-medium hover:bg-slate-50 transition"
            >
              Verify Token or Resend Link
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-slate-50 to-purple-100 font-sans py-10 px-4">
      {/* Decorative background blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-24 -left-24 w-72 h-72 bg-indigo-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse" />
        <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-purple-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse" />
      </div>

      <div className="relative bg-white/95 backdrop-blur-sm p-8 md:p-10 rounded-2xl shadow-2xl w-full max-w-xl border border-white/50">
        {/* Brand/Logo */}
        <div className="flex justify-center mb-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg">
            <span className="text-2xl">📄</span>
          </div>
        </div>

        <h1 className="text-2xl md:text-3xl font-bold text-center text-slate-800 mb-1">
          Create an Account
        </h1>
        <p className="text-center text-slate-500 text-sm mb-6">
          Join <span className="font-semibold text-indigo-600">Paper Explorer</span> today
        </p>

        {/* Error Alert */}
        {error && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg mb-5 text-sm">
            <span className="text-base leading-none mt-0.5">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {/* Continue with Google Button */}
        <div className="mb-6">
          <button
            type="button"
            onClick={handleGoogleClick}
            disabled={googleLoading || loading}
            aria-label="Continue with Google"
            className="w-full py-2.5 px-4 bg-white border border-slate-300 text-slate-700 rounded-lg font-semibold shadow-xs hover:bg-slate-50 hover:border-slate-400 active:bg-slate-100 transition flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {googleLoading ? (
              <svg
                className="animate-spin h-5 w-5 text-indigo-600"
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
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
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
            <div className="flex-1 h-px bg-slate-200" />
            <span className="px-3 text-xs text-slate-400 font-medium uppercase tracking-wider">
              Or register with email
            </span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          {/* Role Selection */}
          <div className="mb-5">
            <label className="block mb-2 text-sm font-semibold text-slate-700">
              I am joining as a...
            </label>
            <div className="grid grid-cols-2 gap-3">
              {/* STUDENT Option */}
              <label
                className={`cursor-pointer border-2 rounded-xl p-3 text-center transition duration-200 ${
                  role === 'STUDENT'
                    ? 'border-indigo-600 bg-indigo-50 shadow-sm'
                    : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="role"
                  value="STUDENT"
                  checked={role === 'STUDENT'}
                  onChange={(e) => setRole(e.target.value)}
                  className="hidden"
                />
                <div className="text-xl">🎓</div>
                <div className="font-semibold text-slate-800 text-sm mt-1">
                  Student
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Learning & exploring
                </div>
              </label>

              {/* RESEARCHER Option */}
              <label
                className={`cursor-pointer border-2 rounded-xl p-3 text-center transition duration-200 ${
                  role === 'RESEARCHER'
                    ? 'border-indigo-600 bg-indigo-50 shadow-sm'
                    : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="role"
                  value="RESEARCHER"
                  checked={role === 'RESEARCHER'}
                  onChange={(e) => setRole(e.target.value)}
                  className="hidden"
                />
                <div className="text-xl">🔬</div>
                <div className="font-semibold text-slate-800 text-sm mt-1">
                  Researcher
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Publishing & collaborating
                </div>
              </label>
            </div>
            {role === 'RESEARCHER' && (
              <div className="mt-2 text-xs bg-amber-50 border border-amber-200 text-amber-800 p-2.5 rounded-lg flex items-start gap-1.5">
                <span className="font-bold text-sm leading-none mt-0.5">ℹ️</span>
                <span>
                  Researcher accounts require an approved institutional email address (e.g. university or research institution domain).
                </span>
              </div>
            )}
          </div>

          {/* Full Name */}
          <div className="mb-4">
            <label
              htmlFor="fullName"
              className="block mb-2 text-sm font-semibold text-slate-700"
            >
              Full Name <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-base">
                👤
              </span>
              <input
                id="fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Dr. Jane Smith or Alex Doe"
                autoComplete="name"
                required
                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition duration-200"
              />
            </div>
          </div>

          {/* Email */}
          <div className="mb-4">
            <label
              htmlFor="email"
              className="block mb-2 text-sm font-semibold text-slate-700"
            >
              Email Address <span className="text-red-500">*</span>
              {role === 'RESEARCHER' && (
                <span className="text-xs font-normal text-indigo-600 ml-1">
                  (Institutional email)
                </span>
              )}
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-base">
                ✉️
              </span>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={role === 'RESEARCHER' ? 'jane@stanford.edu' : 'alex@example.com'}
                autoComplete="email"
                required
                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition duration-200"
              />
            </div>
          </div>

          {/* Affiliation / Institution */}
          <div className="mb-4">
            <label
              htmlFor="affiliation"
              className="block mb-2 text-sm font-semibold text-slate-700"
            >
              Affiliation / Institution <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-base">
                🏛️
              </span>
              <input
                id="affiliation"
                type="text"
                value={affiliation}
                onChange={(e) => setAffiliation(e.target.value)}
                placeholder="e.g. Stanford University, MIT, Oxford, IISc"
                maxLength={255}
                required
                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition duration-200"
              />
            </div>
          </div>

          {/* Research Interests (Tags) */}
          <div className="mb-5">
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="customInterest"
                className="text-sm font-semibold text-slate-700"
              >
                Research Interests
              </label>
              <span className="text-xs text-slate-500">
                {researchInterests.length}/20 added
              </span>
            </div>

            {/* Input + Add button */}
            <div className="flex gap-2 mb-2">
              <input
                id="customInterest"
                type="text"
                value={customInterest}
                onChange={(e) => setCustomInterest(e.target.value)}
                onKeyDown={handleKeyDownInterest}
                placeholder="Type an interest and press Enter or Add"
                maxLength={50}
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-800 placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
              />
              <button
                type="button"
                onClick={() => handleAddInterest()}
                disabled={!customInterest.trim() || researchInterests.length >= 20}
                className="px-4 py-2 bg-slate-800 text-white text-sm font-medium rounded-lg hover:bg-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                + Add
              </button>
            </div>

            {/* Selected Tags Display */}
            {researchInterests.length > 0 && (
              <div className="flex flex-wrap gap-1.5 p-2.5 bg-slate-50 border border-slate-200 rounded-lg mb-2.5">
                {researchInterests.map((interest) => (
                  <span
                    key={interest}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-100 text-indigo-800 rounded-full text-xs font-medium"
                  >
                    <span>{interest}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveInterest(interest)}
                      aria-label={`Remove ${interest}`}
                      className="hover:text-red-600 rounded-full focus:outline-none font-bold ml-0.5"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Popular Suggestions */}
            <div>
              <p className="text-xs text-slate-500 mb-1.5">Suggested interests (click to add):</p>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_INTERESTS.filter(
                  (item) => !researchInterests.some((t) => t.toLowerCase() === item.toLowerCase())
                ).slice(0, 7).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleAddInterest(item)}
                    disabled={researchInterests.length >= 20}
                    className="text-xs px-2.5 py-1 border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-300 text-slate-600 rounded-full transition disabled:opacity-50"
                  >
                    + {item}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Password */}
          <div className="mb-3">
            <label
              htmlFor="password"
              className="block mb-2 text-sm font-semibold text-slate-700"
            >
              Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-base">
                🔒
              </span>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
                required
                className="w-full pl-10 pr-11 py-2.5 border border-slate-300 rounded-lg bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition duration-200"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm focus:outline-none"
              >
                {showPassword ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          {/* Password Policy Guidelines */}
          <div className="mb-4 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1.5">
            <p className="font-semibold text-slate-700 mb-1">
              Password requirements:
            </p>
            <div
              className={`flex items-center gap-1.5 transition ${
                isLengthValid
                  ? 'text-emerald-600 font-medium'
                  : 'text-slate-500'
              }`}
            >
              <span>{isLengthValid ? '✓' : '○'}</span>
              <span>At least 8 characters long</span>
            </div>
            <div
              className={`flex items-center gap-1.5 transition ${
                hasUpper && hasLower
                  ? 'text-emerald-600 font-medium'
                  : 'text-slate-500'
              }`}
            >
              <span>{hasUpper && hasLower ? '✓' : '○'}</span>
              <span>Both uppercase (A-Z) and lowercase (a-z) letters</span>
            </div>
            <div
              className={`flex items-center gap-1.5 transition ${
                hasNumber ? 'text-emerald-600 font-medium' : 'text-slate-500'
              }`}
            >
              <span>{hasNumber ? '✓' : '○'}</span>
              <span>At least one number (0-9)</span>
            </div>
            <div
              className={`flex items-center gap-1.5 transition ${
                hasSpecial ? 'text-emerald-600 font-medium' : 'text-slate-500'
              }`}
            >
              <span>{hasSpecial ? '✓' : '○'}</span>
              <span>At least one special character (!@#$%^&*)</span>
            </div>
          </div>

          {/* Confirm Password */}
          <div className="mb-5">
            <label
              htmlFor="confirmPassword"
              className="block mb-2 text-sm font-semibold text-slate-700"
            >
              Confirm Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-base">
                🔒
              </span>
              <input
                id="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
                required
                className={`w-full pl-10 pr-11 py-2.5 border rounded-lg bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 transition duration-200 ${
                  confirmPassword.length === 0
                    ? 'border-slate-300 focus:ring-indigo-500 focus:border-transparent'
                    : passwordsMatch
                    ? 'border-emerald-400 focus:ring-emerald-500 focus:border-transparent'
                    : 'border-red-300 focus:ring-red-500 focus:border-transparent'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={
                  showConfirmPassword ? 'Hide password' : 'Show password'
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm focus:outline-none"
              >
                {showConfirmPassword ? '🙈' : '👁️'}
              </button>
            </div>
            {confirmPassword.length > 0 && (
              <p
                className={`text-xs mt-1.5 ${
                  passwordsMatch ? 'text-emerald-600' : 'text-red-600'
                }`}
              >
                {passwordsMatch ? '✓ Passwords match' : '✗ Passwords do not match'}
              </p>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg font-semibold shadow-md hover:from-indigo-700 hover:to-purple-700 hover:shadow-lg active:scale-[0.99] transition duration-200 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading && (
              <svg
                className="animate-spin h-4 w-4 text-white"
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
            )}
            {loading
              ? 'Creating Account...'
              : `Register as ${
                  role === 'STUDENT' ? 'Student' : 'Researcher'
                }`}
          </button>
        </form>

        {/* Divider */}
        <div className="flex items-center my-6">
          <div className="flex-1 h-px bg-slate-200" />
          <span className="px-3 text-xs text-slate-400 font-medium">OR</span>
          <div className="flex-1 h-px bg-slate-200" />
        </div>

        {/* Sign In CTA */}
        <p className="text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link
            to="/login"
            className="text-indigo-600 font-semibold hover:text-indigo-800 hover:underline transition"
          >
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}