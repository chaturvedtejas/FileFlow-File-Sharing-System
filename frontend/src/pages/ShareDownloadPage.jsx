import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Download,
  Zap,
  ShieldCheck,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  HardDrive,
  FileType,
  Loader2,
} from 'lucide-react';
import FileTypeIcon from '../components/FileTypeIcon';
import {
  fetchSharedFileInfo,
  getErrorMessage,
  getShareDownloadEndpoint,
  triggerBrowserDownload,
} from '../services/api';
import { formatBytes, formatDate } from '../utils/formatters';

export default function ShareDownloadPage() {
  const { token } = useParams();
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const loadInfo = async () => {
    setLoading(true);
    setError(null);
    try {
      const info = await fetchSharedFileInfo(token);
      setFile(info);
    } catch (err) {
      setError(getErrorMessage(err, 'This sharing link is invalid, expired, or has been deleted.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInfo();
  }, [token]);

  const handleDownload = () => {
    if (!file) return;
    setDownloading(true);
    triggerBrowserDownload(getShareDownloadEndpoint(token), file.original_name);
    setTimeout(() => {
      setDownloading(false);
      loadInfo();
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-[#090A0F] text-zinc-100 flex flex-col justify-between px-4 py-8">
      <div className="mx-auto w-full max-w-lg flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/20">
            <Zap className="h-5 w-5 text-white" />
          </div>
          <span className="text-base font-bold tracking-tight text-white group-hover:text-indigo-300 transition-colors">
            FileFlow
          </span>
        </Link>

        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Dashboard
        </Link>
      </div>

      <main className="mx-auto w-full max-w-lg my-10">
        {loading && (
          <div className="rounded-3xl border border-white/[0.08] bg-[#11131A] p-10 text-center space-y-4">
            <Loader2 className="h-8 w-8 text-indigo-400 animate-spin mx-auto" />
            <p className="text-sm text-zinc-400">Verifying shared file...</p>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-3xl border border-rose-500/20 bg-[#11131A] p-8 sm:p-10 text-center space-y-4 shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/25 bg-rose-500/10 text-rose-400">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-semibold text-zinc-100">Link Unavailable</h1>
            <p className="text-sm text-zinc-400 leading-relaxed">{error}</p>
            <div className="pt-2">
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors"
              >
                Go to FileFlow
              </Link>
            </div>
          </div>
        )}

        {!loading && !error && file && (
          <div className="rounded-3xl border border-white/[0.09] bg-[#11131A] p-7 sm:p-9 shadow-2xl space-y-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <FileTypeIcon category={file.category} size="lg" />
              <div className="space-y-1 max-w-full">
                <span className="inline-flex items-center rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                  Ready for Download
                </span>
                <h1 className="text-xl font-semibold text-zinc-100 break-all pt-1">
                  {file.original_name}
                </h1>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/[0.06] bg-[#0B0C11] p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <HardDrive className="h-3.5 w-3.5" />
                  File Size
                </div>
                <p className="mt-1 text-sm font-semibold text-zinc-100">
                  {formatBytes(file.file_size)}
                </p>
              </div>
              {file.expires_at && (
                <div className="col-span-2 rounded-2xl border border-white/[0.06] bg-[#0B0C11] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                    <Calendar className="h-3.5 w-3.5" />
                    Link expires
                  </div>
                  <p className="mt-1 text-xs font-medium text-zinc-200">{formatDate(file.expires_at)}</p>
                </div>
              )}
              <div className="rounded-2xl border border-white/[0.06] bg-[#0B0C11] p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <FileType className="h-3.5 w-3.5" />
                  Format
                </div>
                <p className="mt-1 text-sm font-semibold uppercase font-mono text-zinc-100">
                  .{file.file_extension}
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.06] bg-[#0B0C11] p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <Calendar className="h-3.5 w-3.5" />
                  Uploaded
                </div>
                <p className="mt-1 text-xs font-medium text-zinc-200">
                  {formatDate(file.uploaded_at)}
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.06] bg-[#0B0C11] p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <Download className="h-3.5 w-3.5" />
                  Downloads
                </div>
                <p className="mt-1 text-sm font-semibold text-zinc-100">
                  {file.download_count}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-70 transition-all cursor-pointer"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {downloading ? 'Starting Download...' : 'Download File'}
            </button>

            <div className="flex items-center justify-center gap-2 text-xs text-zinc-500">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Served securely via FileFlow transfer vault</span>
            </div>
          </div>
        )}
      </main>

      <footer className="text-center text-xs text-zinc-600">
        FileFlow — Modern File Sharing System
      </footer>
    </div>
  );
}
