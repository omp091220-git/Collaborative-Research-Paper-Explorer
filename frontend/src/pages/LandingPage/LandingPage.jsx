import { Link } from 'react-router-dom';
import {
  BookOpen,
  Sparkles,
  Users2,
  Search,
  ArrowRight,
  ShieldCheck,
  Layers,
  GitBranch,
  CheckCircle2,
  Sun,
  Moon,
  Highlighter,
  FolderTree,
  FileText,
  Tag,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';

export default function LandingPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const features = [
    {
      icon: Sparkles,
      title: 'AI Multi-Perspective Summaries',
      description:
        'Generate Layman, Brief, Comprehensive, and Deep Technical summaries for research papers with source-linked evidence.',
      accent: 'text-amber-400 bg-amber-500/15 border-amber-500/25',
    },
    {
      icon: Users2,
      title: 'Real-Time Research Collaboration',
      description:
        'Invite co-authors and lab colleagues with granular permissions (Viewer, Commenter, Editor, Owner) and threaded discussions.',
      accent: 'text-indigo-400 bg-indigo-500/15 border-indigo-500/25',
    },
    {
      icon: GitBranch,
      title: 'Citation Graphs & Topic Taxonomies',
      description:
        'Explore citation relationships and curate structured hierarchical topic trees across research domains.',
      accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/25',
    },
    {
      icon: Search,
      title: 'ArXiv Direct Sync & PDF Parsing',
      description:
        'Import preprints by ArXiv ID or upload multi-megabyte research PDFs with automatic figure, table, and text extraction.',
      accent: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/25',
    },
    {
      icon: Highlighter,
      title: 'Paper Reading & Inline Annotations',
      description:
        'Read full PDFs in a resizable split-pane workspace with text-selection highlights and Markdown + LaTeX math notes.',
      accent: 'text-violet-400 bg-violet-500/15 border-violet-500/25',
    },
    {
      icon: Tag,
      title: 'Research Organization & AI Tagging',
      description:
        'Organize literature into collections and bookmarks, and classify papers with semantic AI tag suggestions.',
      accent: 'text-rose-400 bg-rose-500/15 border-rose-500/25',
    },
  ];

  const capabilities = [
    { label: 'Access Control', value: '3 Roles' },
    { label: 'Summary Lenses', value: '4 Modes' },
    { label: 'Reader Support', value: 'PDF + LaTeX' },
    { label: 'Session Timeout', value: '30m Idle' },
  ];

  return (
    <div className="min-h-screen bg-theme-main text-theme-main flex flex-col selection:bg-violet-500/30 selection:text-theme-main">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 glass-nav h-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-extrabold text-base sm:text-lg tracking-tight text-theme-main group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-400 flex items-center justify-center text-white shadow-md shadow-violet-600/25 group-hover:scale-105 transition-transform">
              <BookOpen className="w-5 h-5" />
            </div>
            <span>
              Scholar<span className="text-violet-400">Sphere</span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/feed"
              className="hidden sm:inline-flex px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-theme-secondary hover:text-theme-main hover-theme transition"
            >
              Public Feed
            </Link>
            <Link
              to="/explore"
              className="hidden md:inline-flex px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-theme-secondary hover:text-theme-main hover-theme transition"
            >
              Explore
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              className="h-9 w-9 flex items-center justify-center rounded-xl text-theme-secondary hover:text-theme-main hover-theme border border-transparent hover:border-theme-subtle transition cursor-pointer"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-violet-500" />
              )}
            </button>

            {user ? (
              <Link to="/dashboard">
                <Button variant="primary" size="sm" iconRight={ArrowRight} className="h-9">
                  Dashboard
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm" className="h-9">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm" iconRight={ArrowRight} className="h-9">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden pt-14 pb-16 sm:pt-20 sm:pb-24 lg:pt-24 lg:pb-28">
          <div
            className="absolute top-0 left-1/2 -translate-x-1/2 w-[720px] h-[420px] bg-gradient-to-tr from-violet-600/15 via-indigo-500/10 to-cyan-500/10 rounded-full blur-3xl pointer-events-none"
            aria-hidden="true"
          />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Column: Copy & CTAs */}
              <div className="lg:col-span-6 text-center lg:text-left">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/25 text-violet-400 text-xs font-semibold mb-6">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Collaborative Research Paper Explorer</span>
                </div>

                <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold tracking-tight text-theme-main leading-[1.12] mb-5">
                  Read, Analyze &amp; Collaborate on{' '}
                  <span className="text-gradient-premium">
                    Research Papers Faster
                  </span>
                </h1>

                <p className="text-base sm:text-lg text-theme-secondary max-w-2xl mx-auto lg:mx-0 mb-8 leading-relaxed">
                  Explore scientific literature with multi-perspective AI summaries,
                  interactive PDF annotations with LaTeX math, ArXiv preprint import,
                  and structured topic taxonomies.
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
                  <Link to={user ? '/dashboard' : '/register'} className="w-full sm:w-auto">
                    <Button variant="primary" size="lg" iconRight={ArrowRight} className="w-full sm:w-auto shadow-lg shadow-violet-600/25">
                      {user ? 'Open Workspace' : 'Start Researching Free'}
                    </Button>
                  </Link>
                  <Link to="/explore" className="w-full sm:w-auto">
                    <Button variant="secondary" size="lg" iconLeft={Search} className="w-full sm:w-auto">
                      Explore Papers
                    </Button>
                  </Link>
                  <Link to="/feed" className="w-full sm:w-auto">
                    <Button variant="outline" size="lg" iconLeft={Users2} className="w-full sm:w-auto">
                      Public Feed
                    </Button>
                  </Link>
                </div>

                {/* Compact Capability Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-10 pt-8 border-t border-theme-subtle">
                  {capabilities.map((item) => (
                    <div
                      key={item.label}
                      className="p-3 rounded-xl bg-theme-card border border-theme-subtle text-left"
                    >
                      <div className="text-base sm:text-lg font-extrabold text-theme-main">
                        {item.value}
                      </div>
                      <div className="text-[11px] text-theme-muted font-medium">
                        {item.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Column: Workspace Product Preview */}
              <div className="lg:col-span-6">
                <div className="rounded-2xl bg-theme-card border border-theme-strong shadow-2xl overflow-hidden">
                  {/* Mock Window Header */}
                  <div className="px-4 py-3 bg-theme-secondary border-b border-theme-subtle flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-violet-400 shrink-0" />
                      <span className="text-xs font-bold text-theme-main truncate">
                        Deep Learning — Nature Review
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge variant="indigo" size="xs">PDF + Notes</Badge>
                      <Badge variant="success" size="xs">Collaborative</Badge>
                    </div>
                  </div>

                  {/* Mock Split-Pane Preview */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
                    {/* Left: Paper Excerpt & Highlight */}
                    <div className="sm:col-span-7 p-4 sm:p-5 space-y-3 bg-theme-main/50">
                      <div className="flex items-center justify-between text-[11px] text-theme-muted font-mono">
                        <span>Page 1 of 9</span>
                        <span>Text Selection</span>
                      </div>
                      <p className="text-xs text-theme-secondary leading-relaxed">
                        Representation learning allows a machine to be fed raw data and
                        automatically discover the representations needed for detection or
                        classification.
                      </p>
                      <div className="p-2.5 rounded-lg bg-violet-500/10 border border-violet-500/25 text-xs text-theme-main">
                        <span className="font-semibold text-violet-400">Highlight:</span>{' '}
                        Convolutional neural networks excel at processing data in the form of multiple arrays.
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-theme-elevated border border-theme-subtle text-[11px] text-theme-secondary">
                          <FolderTree className="w-3 h-3 text-cyan-400" />
                          Computer Science
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-theme-elevated border border-theme-subtle text-[11px] text-theme-secondary">
                          <Tag className="w-3 h-3 text-violet-400" />
                          Artificial Intelligence
                        </span>
                      </div>
                    </div>

                    {/* Right: Annotations & AI Perspectives */}
                    <div className="sm:col-span-5 p-4 sm:p-5 space-y-3 bg-theme-card">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-theme-main">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        <span>AI Perspectives</span>
                      </div>
                      <div className="space-y-2 text-[11px]">
                        <div className="p-2.5 rounded-xl bg-theme-elevated border border-theme-subtle">
                          <div className="font-semibold text-theme-main mb-0.5">Technical Summary</div>
                          <p className="text-theme-muted leading-snug">
                            Analyzes backpropagation, CNNs, and RNNs for sequence &amp; vision tasks.
                          </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-theme-elevated border border-theme-subtle">
                          <div className="font-semibold text-theme-main mb-0.5">Semantic Tag Match</div>
                          <div className="flex items-center justify-between text-theme-secondary">
                            <span>Computer Vision</span>
                            <span className="text-emerald-400 font-semibold">Suggested</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Cards Grid */}
        <section className="py-16 sm:py-20 bg-theme-secondary border-t border-theme-subtle">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-14">
              <Badge variant="indigo" size="md">Core Capabilities</Badge>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-theme-main mt-3">
                Built for Students, Researchers &amp; Research Teams
              </h2>
              <p className="text-theme-secondary mt-2.5 text-sm leading-relaxed">
                Everything you need to digest literature, organize topic taxonomies, and collaborate on paper analysis.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {features.map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.title}
                    className="p-6 sm:p-7 rounded-2xl bg-theme-card border border-theme-subtle hover:border-violet-500/40 hover:-translate-y-0.5 transition-all duration-200 hover:shadow-lg group flex flex-col"
                  >
                    <div
                      className={`w-11 h-11 rounded-xl border ${f.accent} flex items-center justify-center mb-5 group-hover:scale-105 transition-transform`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-bold text-theme-main mb-2">{f.title}</h3>
                    <p className="text-theme-secondary text-sm leading-relaxed">{f.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Summary Showcase Section */}
        <section className="py-16 sm:py-20 bg-theme-main border-t border-theme-subtle">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="p-6 sm:p-10 rounded-3xl bg-theme-card border border-violet-500/25 shadow-sm">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                <div className="md:col-span-7">
                  <Badge variant="indigo">Perspective Engine</Badge>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-theme-main mt-3 mb-4">
                    Multiple Lenses on Every Paper
                  </h2>
                  <div className="space-y-3 text-theme-secondary text-sm">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-theme-main">Layman Summary:</strong> Plain-language explanations for newcomers and interdisciplinary readers.
                      </span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-theme-main">Brief &amp; Comprehensive:</strong> Structured Background, Methodology, Results, and Limitations.
                      </span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-theme-main">Technical Analysis:</strong> Architectural details, models, and source-grounded citations.
                      </span>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-5">
                  <div className="p-5 rounded-2xl bg-theme-elevated border border-theme-subtle space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-theme-main">
                        Source-Grounded Breakdown
                      </span>
                      <Badge variant="primary" size="xs">Exportable PDF</Badge>
                    </div>
                    <div className="space-y-2 text-xs text-theme-secondary">
                      <div className="p-2.5 rounded-lg bg-theme-card border border-theme-subtle">
                        <span className="font-semibold text-violet-400">Background:</span> Problem framing &amp; prior literature context.
                      </div>
                      <div className="p-2.5 rounded-lg bg-theme-card border border-theme-subtle">
                        <span className="font-semibold text-cyan-400">Methodology:</span> Experimental setup &amp; model architecture.
                      </div>
                      <div className="p-2.5 rounded-lg bg-theme-card border border-theme-subtle">
                        <span className="font-semibold text-emerald-400">Results &amp; Limits:</span> Verified findings with page citations.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-theme-subtle bg-theme-secondary py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-theme-muted">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-violet-400" />
            <span>ScholarSphere — Collaborative Research Paper Explorer</span>
          </div>
          <div className="flex items-center gap-5 flex-wrap justify-center">
            <Link to="/explore" className="hover:text-theme-main transition">Explore Papers</Link>
            <Link to="/feed" className="hover:text-theme-main transition">Public Feed</Link>
            <div className="flex items-center gap-1.5 text-theme-secondary">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Role-Based Access Control</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
