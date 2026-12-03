import { Link, Outlet } from 'react-router-dom';
import { BookOpen, Sun, Moon, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import AppLayout from '../../components/layout/AppLayout';
import Button from '../../components/common/Button';

export default function PublicFeedLayout() {
  const { user, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();

  if (loading) {
    return (
      <p role="status" className="p-8 text-theme-secondary">
        Loading public feed…
      </p>
    );
  }
  if (user) return <AppLayout />;

  return (
    <div className="min-h-screen bg-theme-main text-theme-main flex flex-col">
      <header className="sticky top-0 z-40 glass-nav h-16">
        <nav
          aria-label="Public navigation"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-4"
        >
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 font-extrabold text-base sm:text-lg tracking-tight text-theme-main group"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-400 flex items-center justify-center text-white shadow-md shadow-violet-600/25 group-hover:scale-105 transition-transform">
              <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <span>
              Scholar<span className="text-violet-400">Sphere</span>
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3 text-sm font-semibold">
            <Link
              to="/feed"
              className="px-2.5 py-1.5 rounded-xl text-xs sm:text-sm text-violet-400 hover-theme transition"
            >
              Public Feed
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              className="h-9 w-9 flex items-center justify-center rounded-xl text-theme-secondary hover:text-theme-main hover-theme transition cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-violet-500" />
              )}
            </button>
            <Link to="/login">
              <Button variant="ghost" size="sm" className="h-9">
                Sign In
              </Button>
            </Link>
            <Link to="/register" className="hidden sm:inline-flex">
              <Button variant="primary" size="sm" iconRight={ArrowRight} className="h-9">
                Get Started
              </Button>
            </Link>
          </div>
        </nav>
      </header>
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}
