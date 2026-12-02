import { Link } from 'react-router-dom';
import { BookOpen, Sun, Moon, ArrowLeft } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export default function AuthLayout({
  children,
  title,
  subtitle,
  maxWidth = 'max-w-md',
  showBackToHome = true,
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-theme-main text-theme-main relative overflow-x-hidden selection:bg-violet-500/30 selection:text-violet-200">
      {/* Background ambient decorative glows */}
      <div
        className="absolute top-0 left-1/4 w-96 h-96 rounded-full bg-violet-600/15 blur-3xl pointer-events-none -translate-y-1/2"
        aria-hidden="true"
      />
      <div
        className="absolute bottom-0 right-1/4 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none translate-y-1/2"
        aria-hidden="true"
      />

      {/* Top Header Bar */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 flex items-center justify-between">
        {/* Brand / Logo */}
        <Link
          to="/"
          className="flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-xl p-1"
          title="Return to Home"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-400 flex items-center justify-center text-white shadow-md shadow-violet-600/25 group-hover:scale-105 transition-transform duration-200">
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="font-extrabold tracking-tight font-heading text-base leading-tight text-theme-main">
              Scholar<span className="text-violet-400">Sphere</span>
            </span>
            <span className="text-[10px] uppercase font-semibold tracking-wider text-theme-muted">
              Research Explorer
            </span>
          </div>
        </Link>

        {/* Header Right Actions: Home link & Theme Toggle */}
        <div className="flex items-center gap-2 sm:gap-3">
          {showBackToHome && (
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-theme-secondary hover:text-theme-main rounded-xl hover:bg-white/5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to home</span>
            </Link>
          )}

          {/* Theme switcher toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 text-theme-secondary hover:text-theme-main rounded-xl hover:bg-white/5 transition-colors border border-theme-subtle cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle light and dark theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-violet-500" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content Card Container */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:px-6">
        <div className={`w-full ${maxWidth} animate-scaleUp`}>
          <div className="bg-theme-card/90 backdrop-blur-xl border border-theme-subtle rounded-3xl p-6 sm:p-8 md:p-10 shadow-2xl shadow-black/40">
            {/* Header if title or subtitle provided */}
            {(title || subtitle) && (
              <div className="text-center mb-8">
                {title && (
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-heading text-theme-main">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="mt-2 text-sm text-theme-secondary leading-relaxed">
                    {subtitle}
                  </p>
                )}
              </div>
            )}

            {children}
          </div>
        </div>
      </main>

      {/* Subdued Footer */}
      <footer className="relative z-10 py-6 text-center text-xs text-theme-muted">
        <p>
          &copy; {new Date().getFullYear()} ScholarSphere. Secure academic collaboration & preprint discovery.
        </p>
      </footer>
    </div>
  );
}
