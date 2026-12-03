import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import AdminRoute from './AdminRoute';
import AppLayout from '../components/layout/AppLayout';
import ScrollToTop from '../components/common/ScrollToTop';
import ErrorBoundary from '../components/common/ErrorBoundary';
import { Loader2 } from 'lucide-react';

// Route-level code splitting via React.lazy()
const LandingPage = lazy(() => import('../pages/LandingPage/LandingPage'));
const LoginPage = lazy(() => import('../pages/LoginPage/LoginPage'));
const RegisterPage = lazy(() => import('../pages/RegisterPage/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('../pages/ForgotPasswordPage/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('../pages/ResetPasswordPage/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('../pages/VerifyEmailPage/VerifyEmailPage'));

const PublicFeedLayout = lazy(() => import('../pages/PublicFeedPage/PublicFeedLayout'));
const PublicFeedPage = lazy(() => import('../pages/PublicFeedPage/PublicFeedPage'));
const PublicPostPage = lazy(() => import('../pages/PublicFeedPage/PublicPostPage'));
const SharedPostPage = lazy(() => import('../pages/SharedPostPage/SharedPostPage'));

const MyPostsPage = lazy(() => import('../pages/PrivatePostsPage/MyPostsPage'));
const PrivatePostPage = lazy(() => import('../pages/PrivatePostsPage/PrivatePostPage'));

const DashboardPage = lazy(() => import('../pages/DashboardPage/DashboardPage'));
const ExplorePapersPage = lazy(() => import('../pages/ExplorePapersPage/ExplorePapersPage'));
const MyPapersPage = lazy(() => import('../pages/MyPapersPage/MyPapersPage'));
const AccessRequestsPage = lazy(() => import('../pages/AccessRequestsPage/AccessRequestsPage'));
const PaperDetailsPage = lazy(() => import('../pages/PaperDetailsPage/PaperDetailsPage'));
const LibraryPage = lazy(() => import('../pages/LibraryPage/LibraryPage'));
const CollectionsPage = lazy(() => import('../pages/CollectionsPage/CollectionsPage'));
const CollaborationsPage = lazy(() => import('../pages/CollaborationsPage/CollaborationsPage'));
const DiscussionsPage = lazy(() => import('../pages/DiscussionsPage/DiscussionsPage'));
const TopicTaxonomyPage = lazy(() => import('../pages/TopicTaxonomyPage/TopicTaxonomyPage'));
const PaperTaggingPage = lazy(() => import('../pages/PaperTaggingPage/PaperTaggingPage'));
const ProfilePage = lazy(() => import('../pages/ProfilePage/ProfilePage'));
const SettingsPage = lazy(() => import('../pages/SettingsPage/SettingsPage'));
const ResearcherSearchPage = lazy(() => import('../pages/ResearcherSearchPage/ResearcherSearchPage'));
const ResearcherProfilePage = lazy(() => import('../pages/ResearcherProfilePage/ResearcherProfilePage'));
const DirectMessaging = lazy(() => import('../components/DirectMessaging'));
const AdminMonitoringPage = lazy(() => import('../pages/AdminMonitoringPage/AdminMonitoringPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage/NotFoundPage'));

// Route Suspense Loading Fallback
function PageLoader() {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 select-none animate-fadeIn">
      <div className="relative mb-3">
        <div className="w-10 h-10 rounded-2xl bg-violet-500/10 border border-violet-500/25 flex items-center justify-center text-violet-400 shadow-sm animate-pulse">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      </div>
      <span className="text-xs font-semibold uppercase tracking-wider text-theme-muted">
        Loading workspace view...
      </span>
    </div>
  );
}

export default function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      <ErrorBoundary title="ScholarSphere Application Error">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public Auth & Marketing Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />

            <Route element={<PublicFeedLayout />}>
              <Route path="/feed" element={<PublicFeedPage />} />
              <Route path="/feed/:postId" element={<PublicPostPage />} />
            </Route>

            {/* FR-29: Shared Post Link Resolution */}
            <Route path="/share/posts/:token" element={<SharedPostPage />} />
            <Route path="/posts/share/:token" element={<SharedPostPage />} />

            {/* Authenticated Workspace Routes */}
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/posts" element={<MyPostsPage />} />
              <Route path="/posts/:postId" element={<PrivatePostPage />} />
              <Route path="/explore" element={<ExplorePapersPage />} />
              <Route path="/my-papers" element={<MyPapersPage />} />
              <Route path="/access-requests" element={<AccessRequestsPage />} />
              <Route path="/papers/:id" element={<PaperDetailsPage />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/bookmarks" element={<Navigate to="/library" replace />} />
              <Route path="/collections" element={<CollectionsPage />} />
              <Route path="/collaborations" element={<CollaborationsPage />} />
              <Route path="/discussions" element={<DiscussionsPage />} />
              <Route path="/taxonomy" element={<TopicTaxonomyPage />} />
              <Route path="/tags" element={<Navigate to="/taxonomy" replace />} />
              <Route path="/tagging" element={<PaperTaggingPage />} />
              <Route path="/paper-tags" element={<Navigate to="/tagging" replace />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/researchers" element={<ResearcherSearchPage />} />
              <Route path="/researchers/:id" element={<ResearcherProfilePage />} />
              <Route path="/messages" element={<DirectMessaging />} />

              {/* Admin Protected Routes */}
              <Route
                path="/admin/monitoring"
                element={
                  <AdminRoute>
                    <AdminMonitoringPage />
                  </AdminRoute>
                }
              />

              {/* 404 inside layout */}
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </>
  );
}
