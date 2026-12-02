import { useState, useEffect } from 'react';
import { BookOpen, RefreshCw } from 'lucide-react';

export default function AppLoadingScreen({
  message = 'Initializing ScholarSphere workspace...',
  subtext = 'Setting up your research environment',
}) {
  const [showSlowNotice, setShowSlowNotice] = useState(false);

  useEffect(() => {
    // If loading takes longer than 4.5 seconds, display helper notice
    const timer = setTimeout(() => {
      setShowSlowNotice(true);
    }, 4500);

    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen w-full flex flex-col items-center justify-center p-6 bg-theme-main text-theme-main transition-colors duration-300 relative overflow-hidden select-none"
    >
      {/* Subtle background ambient glow */}
      <div
        className="absolute w-96 h-96 -top-24 -left-24 rounded-full bg-violet-600/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute w-96 h-96 -bottom-24 -right-24 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col items-center max-w-sm text-center">
        {/* Animated Brand Logo */}
        <div className="relative mb-6">
          <div
            className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-400 flex items-center justify-center text-white shadow-xl shadow-violet-500/25 animate-pulse"
            aria-hidden="true"
          >
            <BookOpen className="w-8 h-8 text-white" />
          </div>
          {/* Circular orbiting spinner ring */}
          <div
            className="absolute -inset-2 rounded-2xl border-2 border-violet-500/20 border-t-violet-400 animate-spin"
            style={{ animationDuration: '2s' }}
            aria-hidden="true"
          />
        </div>

        {/* Brand Name */}
        <h1 className="text-2xl font-extrabold tracking-tight font-heading text-theme-main mb-1">
          Scholar<span className="text-violet-400">Sphere</span>
        </h1>
        <p className="text-xs uppercase tracking-widest font-semibold text-theme-muted mb-6">
          Collaborative Research Explorer
        </p>

        {/* Elegant Progress Indicator */}
        <div className="w-48 h-1 bg-theme-elevated rounded-full overflow-hidden mb-4 border border-theme-subtle">
          <div className="h-full bg-gradient-to-r from-violet-600 via-indigo-500 to-cyan-400 rounded-full animate-shimmer w-full" />
        </div>

        {/* Dynamic status message */}
        <p className="text-sm font-medium text-theme-secondary">
          {message}
        </p>
        <p className="text-xs text-theme-muted mt-1">
          {subtext}
        </p>

        {/* Slow Network / Server Reassurance Notice */}
        {showSlowNotice && (
          <div className="mt-8 p-3 rounded-xl bg-theme-elevated border border-theme-subtle animate-fadeIn max-w-xs">
            <p className="text-xs text-theme-muted mb-2">
              Connecting is taking slightly longer than usual. Please check your network or refresh if stuck.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-theme-main bg-white/5 hover:bg-white/10 border border-theme-subtle transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload page</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
