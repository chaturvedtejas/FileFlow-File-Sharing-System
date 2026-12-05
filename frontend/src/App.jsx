import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ToastContainer from './components/ToastContainer';
import {
  DeleteConfirmModal,
  FileDetailsModal,
  ShareLinkModal,
  UploadModal,
} from './components/Modals';
import OverviewPage from './pages/OverviewPage';
import AllFilesPage from './pages/AllFilesPage';
import SharedFilesPage from './pages/SharedFilesPage';
import StoragePage from './pages/StoragePage';
import SettingsPage from './pages/SettingsPage';
import ShareDownloadPage from './pages/ShareDownloadPage';
import AuthPage from './pages/AuthPage';
import { ToastProvider, useToast } from './hooks/useToast';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { useFiles } from './hooks/useFiles';
import { deleteFileById, getErrorMessage } from './services/api';

const PAGE_META = {
  '/': {
    title: 'Welcome to FileFlow',
    subtitle: 'Upload, track, and share files securely from your local vault.',
  },
  '/files': {
    title: 'All Files',
    subtitle: 'Search, filter, sort, and manage every uploaded file.',
  },
  '/shared': {
    title: 'Shared Files',
    subtitle: 'Manage active UUID download links and monitor transfers.',
  },
  '/storage': {
    title: 'Storage Analytics',
    subtitle: 'Inspect space usage across categories and largest files.',
  },
  '/settings': {
    title: 'Settings',
    subtitle: 'System diagnostics, limits, and active security controls.',
  },
};

function DashboardShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { files, stats, filters, loading, error, updateFilter, refresh } = useFiles();
  const { addToast } = useToast();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [detailsFile, setDetailsFile] = useState(null);
  const [shareFile, setShareFile] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const meta = PAGE_META[location.pathname] || PAGE_META['/'];

  const handleConfirmDelete = async (file) => {
    setDeleting(true);
    try {
      await deleteFileById(file.id);
      addToast({
        type: 'success',
        title: 'File deleted',
        description: `${file.original_name} and its sharing link were removed.`,
      });
      setDeleteTarget(null);
      if (detailsFile?.id === file.id) setDetailsFile(null);
      if (shareFile?.id === file.id) setShareFile(null);
      refresh();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Delete failed',
        description: getErrorMessage(err, 'Could not delete the file.'),
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Sign out failed',
        description: getErrorMessage(err, 'Could not end the session.'),
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#090A0F] text-zinc-100 flex">
      <Sidebar
        stats={stats}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          searchValue={filters.search}
          onSearchChange={(value) => updateFilter({ search: value })}
          onOpenUpload={() => setUploadModalOpen(true)}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          pageTitle={meta.title}
          pageSubtitle={meta.subtitle}
          userEmail={user?.email}
          onLogout={handleLogout}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          <Routes>
            <Route
              path="/"
              element={
                <OverviewPage
                  files={files}
                  stats={stats}
                  loading={loading}
                  error={error}
                  filters={filters}
                  onUpdateFilter={updateFilter}
                  onRefresh={refresh}
                  onViewDetails={setDetailsFile}
                  onShare={setShareFile}
                  onDelete={setDeleteTarget}
                  onOpenUpload={() => setUploadModalOpen(true)}
                />
              }
            />
            <Route
              path="/files"
              element={
                <AllFilesPage
                  files={files}
                  loading={loading}
                  error={error}
                  filters={filters}
                  onUpdateFilter={updateFilter}
                  onRefresh={refresh}
                  onViewDetails={setDetailsFile}
                  onShare={setShareFile}
                  onDelete={setDeleteTarget}
                  onOpenUpload={() => setUploadModalOpen(true)}
                />
              }
            />
            <Route
              path="/shared"
              element={
                <SharedFilesPage
                  files={files}
                  loading={loading}
                  onShare={setShareFile}
                  onDelete={setDeleteTarget}
                  onRefresh={refresh}
                  onOpenUpload={() => setUploadModalOpen(true)}
                />
              }
            />
            <Route
              path="/storage"
              element={
                <StoragePage
                  files={files}
                  stats={stats}
                  loading={loading}
                  onDelete={setDeleteTarget}
                />
              }
            />
            <Route path="/settings" element={<SettingsPage user={user} />} />
          </Routes>
        </main>
      </div>

      <UploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onUploadComplete={refresh}
      />

      <FileDetailsModal
        file={detailsFile}
        onClose={() => setDetailsFile(null)}
        onDelete={setDeleteTarget}
        onRefresh={refresh}
      />

      <ShareLinkModal file={shareFile} onClose={() => setShareFile(null)} />

      <DeleteConfirmModal
        file={deleteTarget}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

function ProtectedDashboard() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return <div className="min-h-screen grid place-items-center bg-[#090A0F] text-zinc-400">Checking session…</div>;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <DashboardShell />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/share/:token" element={<ShareDownloadPage />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="/*" element={<ProtectedDashboard />} />
          </Routes>
        </BrowserRouter>
        <ToastContainer />
      </AuthProvider>
    </ToastProvider>
  );
}
