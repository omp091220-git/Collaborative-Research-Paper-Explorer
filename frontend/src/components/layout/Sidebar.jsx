import { useState, useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Compass,
  Bookmark,
  FolderKanban,
  Users2,
  MessageSquare,
  ShieldAlert,
  Settings,
  X,
  FileText,
  BookOpen,
  Sparkles,
  FolderTree,
  Tag,
  ChevronLeft,
  ChevronRight,
  FolderArchive,
  KeyRound,
  GraduationCap,
  Globe,
  MessageCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLibrary } from '../../context/LibraryContext';
import Badge from '../common/Badge';

export default function Sidebar({ isOpen, onClose, collapsed, onCollapsedChange }) {
  const { user, isAdmin, isStudent } = useAuth();
  const { bookmarks, collections } = useLibrary();

  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof collapsed === 'boolean') return collapsed;
    try {
      return localStorage.getItem('crpe_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof collapsed === 'boolean') setIsCollapsed(collapsed);
  }, [collapsed]);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('crpe_sidebar_collapsed', String(next));
      } catch {
        // storage disabled or quota reached
      }
      onCollapsedChange?.(next);
      return next;
    });
  };

  const studentNavigation = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'My & shared posts', href: '/posts', icon: FileText },
    { name: 'Explore Papers', href: '/explore', icon: Compass },
    { name: 'Public Feed', href: '/feed', icon: Globe },
    {
      name: 'My Library',
      href: '/library',
      icon: Bookmark,
      count: bookmarks?.length || 0,
    },
    {
      name: 'Collections',
      href: '/collections',
      icon: FolderKanban,
      count: collections?.length || 0,
    },
    { name: 'Collaborations', href: '/collaborations', icon: Users2 },
    { name: 'Discussions', href: '/discussions', icon: MessageSquare },
    { name: 'Messages', href: '/messages', icon: MessageCircle },
    { name: 'Researchers', href: '/researchers', icon: GraduationCap },
    { name: 'My Requests', href: '/access-requests', icon: KeyRound },
    { name: 'Settings', href: '/settings', icon: Settings },
  ];

  const researcherNavigation = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'My & Shared Posts', href: '/posts', icon: FileText },
    { name: 'Explore Papers', href: '/explore', icon: Compass },
    { name: 'Public Feed', href: '/feed', icon: Globe },
    { name: 'My Papers', href: '/my-papers', icon: FolderArchive },
    { name: 'Access Requests', href: '/access-requests', icon: KeyRound },
    {
      name: 'Library & Bookmarks',
      href: '/library',
      icon: Bookmark,
      count: bookmarks?.length || 0,
    },
    {
      name: 'Collections',
      href: '/collections',
      icon: FolderKanban,
      count: collections?.length || 0,
    },
    { name: 'Collaborations', href: '/collaborations', icon: Users2 },
    { name: 'Discussions', href: '/discussions', icon: MessageSquare },
    { name: 'Messages', href: '/messages', icon: MessageCircle },
    { name: 'Researchers', href: '/researchers', icon: GraduationCap },
    { name: 'Topic Taxonomy', href: '/taxonomy', icon: FolderTree },
    { name: 'Paper Tagging', href: '/tagging', icon: Tag },
  ];

  const navigation = isStudent ? studentNavigation : researcherNavigation;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm md:hidden animate-fadeIn"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 bg-theme-secondary border-r border-theme-subtle flex flex-col transition-all duration-300 ease-in-out md:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } ${isCollapsed ? 'md:w-20' : 'md:w-64'} w-64`}
      >
        {/* Top Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-theme-subtle shrink-0">
          <Link
            to="/dashboard"
            onClick={onClose}
            className="flex items-center gap-2.5 font-bold text-theme-main min-w-0 group"
            title="ScholarSphere Dashboard"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-400 flex items-center justify-center text-white shrink-0 shadow-sm shadow-violet-600/30 group-hover:scale-105 transition-transform">
              <BookOpen className="w-4 h-4" />
            </div>
            {!isCollapsed && (
              <span className="font-extrabold text-sm tracking-tight truncate text-theme-main">
                Scholar<span className="text-violet-400">Sphere</span>
              </span>
            )}
          </Link>

          <div className="flex items-center shrink-0">
            {/* Collapse toggle (desktop only) */}
            <button
              type="button"
              onClick={toggleCollapse}
              className="hidden md:flex p-1.5 text-theme-muted hover:text-theme-main rounded-lg hover-theme transition cursor-pointer"
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>

            {/* Close button (mobile only) */}
            <button
              type="button"
              onClick={onClose}
              className="md:hidden p-1.5 text-theme-muted hover:text-theme-main rounded-lg hover-theme transition cursor-pointer"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {/* Main Workspace Section */}
          <div>
            {!isCollapsed && (
              <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-theme-muted">
                Workspace
              </div>
            )}
            <nav className="space-y-1">
              {navigation.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.name}
                    to={item.href}
                    onClick={onClose}
                    title={isCollapsed ? item.name : undefined}
                    className={({ isActive }) =>
                      `relative flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-xl transition-all duration-200 group ${
                        isActive
                          ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-600/30'
                          : 'text-theme-secondary hover:text-theme-main hover-theme'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 transition-colors ${
                              isActive
                                ? 'text-white'
                                : 'text-theme-muted group-hover:text-violet-400'
                            }`}
                          />
                          {!isCollapsed && (
                            <span className="truncate">{item.name}</span>
                          )}
                        </div>
                        {isCollapsed && (
                          <span className="pointer-events-none hidden md:block absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-theme-subtle bg-theme-elevated px-2.5 py-1 text-xs font-medium text-theme-main opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100">
                            {item.name}
                          </span>
                        )}
                        {!isCollapsed && item.count !== undefined && item.count > 0 && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-theme-elevated text-theme-secondary border border-white/10'
                            }`}
                          >
                            {item.count}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Admin Section (Conditional) */}
          {isAdmin && (
            <div>
              {!isCollapsed && (
                <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-amber-400">
                  Administration
                </div>
              )}
              <nav className="space-y-1">
                <NavLink
                  to="/admin/monitoring"
                  onClick={onClose}
                  title={isCollapsed ? 'Monitoring & Metrics' : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 text-xs font-semibold rounded-xl transition-all ${
                      isActive
                        ? 'bg-amber-600 text-white shadow-sm shadow-amber-600/25 font-bold'
                        : 'text-amber-400/90 hover:text-amber-300 hover:bg-amber-500/10'
                    }`
                  }
                >
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  {!isCollapsed && <span>Monitoring & Metrics</span>}
                </NavLink>
              </nav>
            </div>
          )}

          {/* AI Features Notice (Expanded mode only) */}
          {!isCollapsed && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-violet-950/40 to-indigo-950/30 border border-violet-500/20 text-theme-main">
              <div className="flex items-center gap-2 text-violet-300 text-xs font-bold mb-1">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>AI Multi-Perspective</span>
              </div>
              <p className="text-[11px] text-theme-secondary leading-relaxed">
                Synthesize Layman, Executive, or Deep Technical breakdowns for any paper.
              </p>
            </div>
          )}
        </div>

        {/* User Footer */}
        <div className="p-3 border-t border-theme-subtle shrink-0">
          <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
            <Link
              to="/profile"
              onClick={onClose}
              title="My Profile"
              className="flex items-center gap-3 flex-1 min-w-0 rounded-xl p-1 hover-theme transition"
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-400 flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-sm">
                {user?.full_name?.charAt(0) || user?.email?.charAt(0) || 'U'}
              </div>
              {!isCollapsed && (
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-theme-main truncate">
                    {user?.full_name || 'Scholar'}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {isStudent ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                        STUDENT
                      </span>
                    ) : (
                      <Badge variant="primary" size="xs">
                        {user?.role || 'RESEARCHER'}
                      </Badge>
                    )}
                  </div>
                </div>
              )}
            </Link>
            {!isCollapsed && (
              <NavLink
                to="/settings"
                onClick={onClose}
                className="p-1.5 text-theme-muted hover:text-theme-main rounded-lg hover-theme transition shrink-0"
                title="Settings"
                aria-label="Settings"
              >
                <Settings className="w-4 h-4" />
              </NavLink>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
