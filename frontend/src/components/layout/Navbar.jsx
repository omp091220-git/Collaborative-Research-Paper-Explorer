import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  Menu,
  Search,
  X,
  BookOpen,
  LogOut,
  User,
  Settings,
  Shield,
  Upload,
  Sun,
  Moon,
  Compass,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import NotificationBell from '../NotificationBell';
import Badge from '../common/Badge';
import Button from '../common/Button';
import { ROLE_LABELS, ROLE_COLORS } from '../../utils/constants';

export default function Navbar({ onToggleSidebar, onOpenUpload, sidebarCollapsed = false }) {
  const { user, logout, isAdmin, hasPermission } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState(() => searchParams.get('q') || '');
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (location.pathname === '/explore') {
      setGlobalQuery(searchParams.get('q') || '');
    }
  }, [location.pathname, searchParams]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) &&
        !document.activeElement?.isContentEditable
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleGlobalSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = globalQuery.trim();
    if (trimmed) {
      navigate(`/explore?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/explore');
    }
  };

  const canUpload = hasPermission('papers:upload') || isAdmin;

  // Global "/" shortcut to jump to Explore / Search when not typing in an input
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = document.activeElement?.tagName?.toLowerCase();
        const isEditable =
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          document.activeElement?.isContentEditable;
        if (!isEditable) {
          e.preventDefault();
          navigate('/explore');
        }
      } else if (e.key === 'Escape' && profileDropdownOpen) {
        setProfileDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, profileDropdownOpen]);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch {
      navigate('/login');
    }
  };

  return (
    <header
      className={`sticky top-0 z-30 h-16 glass-nav transition-[padding] duration-300 ease-out ${
        sidebarCollapsed ? 'md:pl-20' : 'md:pl-64'
      }`}
    >
      <div className="h-full max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sm:gap-4">
        {/* Left: Mobile hamburger & Mobile Logo (hidden on md+ so desktop search stays aligned) */}
        <div className="flex md:hidden items-center gap-2.5 shrink-0 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="h-9 w-9 flex items-center justify-center text-theme-secondary hover:text-theme-main rounded-xl hover-theme transition-colors cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link
            to="/dashboard"
            aria-label="ScholarSphere dashboard"
            className="flex items-center gap-2 font-bold text-theme-main group min-w-0"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-400 flex items-center justify-center text-white shadow-md shadow-violet-600/30 shrink-0 group-hover:scale-105 transition-transform">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="hidden min-[380px]:flex flex-col min-w-0">
              <span className="leading-tight text-theme-main font-extrabold tracking-tight text-sm truncate">
                Scholar<span className="text-violet-400">Sphere</span>
              </span>
              <span className="text-[9px] uppercase font-semibold tracking-wider text-theme-muted leading-none mt-0.5">
                Research Explorer
              </span>
            </div>
          </Link>
        </div>

        {/* Middle: Global Quick Search */}
        <form onSubmit={handleGlobalSearchSubmit} className="hidden md:flex flex-1 max-w-md mx-4">
          <div className="relative w-full flex items-center">
            <Search className="absolute left-3.5 w-4 h-4 text-theme-muted pointer-events-none" />
            <input
              ref={searchInputRef}
              type="search"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Search papers, topics, authors..."
              aria-label="Search papers, topics, authors"
              className="w-full pl-10 pr-10 py-2 text-sm text-theme-main placeholder:text-theme-muted bg-theme-secondary border border-white/10 rounded-xl hover:border-violet-500/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500 transition-all shadow-2xs"
            />
            {globalQuery ? (
              <button
                type="button"
                onClick={() => {
                  setGlobalQuery('');
                  if (location.pathname === '/explore') {
                    navigate('/explore');
                  }
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-2.5 p-1 text-theme-muted hover:text-theme-main rounded-lg hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className="hidden lg:inline-flex items-center gap-0.5 px-2 py-0.5 text-[11px] font-mono font-bold text-theme-muted bg-theme-elevated border border-white/10 rounded-lg shadow-2xs absolute right-2.5 pointer-events-none">
                /
              </kbd>
            )}
          </div>
        </form>

        {/* Right: Actions, Notifications, Theme Toggle, Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 ml-auto">
          {/* Mobile Search Icon */}
          <button
            type="button"
            onClick={() => navigate('/explore')}
            className="md:hidden h-9 w-9 flex items-center justify-center text-theme-secondary hover:text-theme-main rounded-xl hover-theme transition-colors cursor-pointer"
            title="Search papers"
            aria-label="Search papers"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Quick Explore Link */}
          <Link to="/explore" className="hidden xl:inline-flex">
            <Button variant="ghost" size="sm" iconLeft={Compass} className="h-9">
              Explore
            </Button>
          </Link>

          {/* Theme Toggle Button */}
          <button
            type="button"
            onClick={toggleTheme}
            className="h-9 w-9 flex items-center justify-center text-theme-secondary hover:text-theme-main rounded-xl hover-theme transition-colors cursor-pointer border border-transparent hover:border-theme-subtle"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-violet-500" />
            )}
          </button>

          {/* Upload Paper: compact icon on mobile, full button on sm+ */}
          {canUpload && (
            <>
              <button
                type="button"
                onClick={onOpenUpload}
                className="sm:hidden h-9 w-9 flex items-center justify-center bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-xl shadow-sm shadow-violet-600/25 cursor-pointer"
                title="Upload Paper"
                aria-label="Upload Paper"
              >
                <Upload className="w-4 h-4" />
              </button>
              <div className="hidden sm:block">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={onOpenUpload}
                  iconLeft={Upload}
                  className="h-9 whitespace-nowrap"
                >
                  Upload Paper
                </Button>
              </div>
            </>
          )}

          {/* Notification Bell */}
          <div className="relative flex items-center">
            <NotificationBell />
          </div>

          {/* User Profile Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileDropdownOpen((prev) => !prev)}
              aria-expanded={profileDropdownOpen}
              aria-haspopup="menu"
              className="h-9 flex items-center gap-2 px-1.5 rounded-xl hover-theme transition-colors cursor-pointer border border-transparent hover:border-theme-subtle"
              aria-label="User profile menu"
            >
              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-400 flex items-center justify-center text-white text-xs font-bold uppercase ring-2 ring-violet-500/20 shadow-sm shrink-0">
                {user?.full_name ? user.full_name.charAt(0) : user?.email?.charAt(0) || 'U'}
              </div>
              <div className="hidden lg:flex flex-col text-left leading-tight">
                <span className="text-xs font-semibold text-theme-main truncate max-w-[120px]">
                  {user?.full_name || 'My Account'}
                </span>
                <span className="text-[10px] text-theme-muted">
                  {ROLE_LABELS[user?.role] || user?.role || 'Guest'}
                </span>
              </div>
            </button>

            {profileDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setProfileDropdownOpen(false)}
                />
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 bg-theme-card rounded-2xl shadow-2xl shadow-black/50 border border-theme-subtle py-2 z-50 animate-scaleUp text-sm text-theme-main"
                >
                  <div className="px-4 py-3 border-b border-theme-subtle">
                    <p className="font-semibold text-theme-main truncate">
                      {user?.full_name || (user?.role === 'STUDENT' ? 'Student Scholar' : 'Research Scholar')}
                    </p>
                    <p className="text-xs text-theme-secondary truncate mt-0.5">
                      {user?.email}
                    </p>
                    <div className="mt-2.5">
                      <Badge variant={ROLE_COLORS[user?.role] || 'primary'} size="sm">
                        {ROLE_LABELS[user?.role] || user?.role}
                      </Badge>
                    </div>
                  </div>

                  <div className="py-1">
                    <Link
                      to="/profile"
                      role="menuitem"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-theme-secondary hover:text-theme-main hover-theme transition-colors text-xs font-medium"
                    >
                      <User className="w-4 h-4 text-theme-muted" />
                      <span>My Profile</span>
                    </Link>
                    <Link
                      to="/settings"
                      role="menuitem"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-theme-secondary hover:text-theme-main hover-theme transition-colors text-xs font-medium"
                    >
                      <Settings className="w-4 h-4 text-theme-muted" />
                      <span>Settings &amp; Preferences</span>
                    </Link>
                    {isAdmin && (
                      <Link
                        to="/admin/monitoring"
                        role="menuitem"
                        onClick={() => setProfileDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-amber-400 hover:bg-amber-500/10 transition-colors text-xs font-semibold"
                      >
                        <Shield className="w-4 h-4" />
                        <span>Admin Monitoring</span>
                      </Link>
                    )}
                  </div>

                  <div className="pt-1 border-t border-theme-subtle">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-rose-400 hover:bg-rose-500/10 transition-colors text-left text-xs font-medium cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
