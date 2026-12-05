import { useState } from 'react';
import {
  Copy,
  Check,
  Download,
  Trash2,
  Eye,
  Share2,
  ArrowUpDown,
  LayoutGrid,
  List,
  FolderOpen,
  AlertCircle,
  RefreshCw,
  Upload,
} from 'lucide-react';
import FileTypeIcon from './FileTypeIcon';
import {
  CATEGORY_LABELS,
  formatBytes,
  formatRelativeDate,
  getSharePageUrl,
} from '../utils/formatters';
import { getFileDownloadEndpoint, triggerBrowserDownload } from '../services/api';
import { useToast } from '../hooks/useToast';

const CATEGORIES = ['all', 'images', 'documents', 'videos', 'audio', 'archives', 'code', 'other'];

export default function FileList({
  files,
  loading,
  error,
  filters,
  onUpdateFilter,
  onRefresh,
  onViewDetails,
  onShare,
  onDelete,
  onOpenUpload,
  title = 'Files',
  subtitle,
  defaultView = 'grid',
}) {
  const [viewMode, setViewMode] = useState(defaultView);
  const [copiedId, setCopiedId] = useState(null);
  const { addToast } = useToast();

  const handleCopyLink = async (file) => {
    const shareUrl = getSharePageUrl(file.share_token);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(file.id);
      addToast({
        type: 'success',
        title: 'Link copied to clipboard',
        description: file.original_name,
      });
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onShare(file);
    }
  };

  const handleDownload = (file) => {
    const url = getFileDownloadEndpoint(file.id);
    triggerBrowserDownload(url, file.original_name);
    addToast({
      type: 'info',
      title: 'Download started',
      description: file.original_name,
    });
    setTimeout(() => {
      onRefresh();
    }, 900);
  };

  const toggleOrder = () => {
    onUpdateFilter({ order: filters.order === 'asc' ? 'desc' : 'asc' });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">{title}</h2>
          {subtitle && <p className="text-xs text-zinc-400 mt-0.5">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filters.sort}
            onChange={(e) => onUpdateFilter({ sort: e.target.value })}
            className="rounded-xl border border-white/[0.08] bg-[#11131A] px-3 py-2 text-xs font-medium text-zinc-200 focus:border-indigo-500/60 focus:outline-none"
            aria-label="Sort files"
          >
            <option value="date">Sort: Upload Date</option>
            <option value="size">Sort: File Size</option>
            <option value="name">Sort: Alphabetical</option>
            <option value="downloads">Sort: Downloads</option>
          </select>

          <button
            type="button"
            onClick={toggleOrder}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#11131A] px-3 py-2 text-xs font-medium text-zinc-300 hover:border-white/[0.16] hover:text-white transition-colors"
            title={`Order: ${filters.order === 'asc' ? 'Ascending' : 'Descending'}`}
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-indigo-400" />
            {filters.order === 'asc' ? 'Asc' : 'Desc'}
          </button>

          <div className="flex items-center rounded-xl border border-white/[0.08] bg-[#11131A] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === 'list'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
              aria-label="List view"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Category filter pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => {
          const active = filters.type === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onUpdateFilter({ type: cat })}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${
                active
                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                  : 'bg-[#11131A] text-zinc-400 border border-white/[0.06] hover:text-zinc-200 hover:border-white/[0.12]'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          );
        })}
      </div>

      {/* States */}
      {error && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-500/25 bg-rose-500/5 p-10 text-center">
          <AlertCircle className="h-8 w-8 text-rose-400 mb-3" />
          <p className="text-sm font-medium text-zinc-100">Could not load files</p>
          <p className="mt-1 text-xs text-zinc-400 max-w-md">{error}</p>
          <button
            type="button"
            onClick={onRefresh}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.06] px-4 py-2 text-xs font-medium text-zinc-100 hover:bg-white/[0.12] transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try Again
          </button>
        </div>
      )}

      {!error && loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-white/[0.06] bg-[#11131A] p-5 space-y-4 animate-pulse"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-white/[0.06]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-3/4 rounded bg-white/[0.06]" />
                  <div className="h-3 w-1/2 rounded bg-white/[0.04]" />
                </div>
              </div>
              <div className="h-8 rounded-lg bg-white/[0.04]" />
              <div className="flex justify-between pt-2">
                <div className="h-7 w-24 rounded-lg bg-white/[0.05]" />
                <div className="h-7 w-20 rounded-lg bg-white/[0.05]" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!error && !loading && files.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-[#11131A] py-14 px-6 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-zinc-400">
            <FolderOpen className="h-7 w-7" />
          </div>
          <h3 className="text-base font-semibold text-zinc-100">
            {filters.search || filters.type !== 'all'
              ? 'No matching files found'
              : 'No files uploaded yet'}
          </h3>
          <p className="mt-1.5 text-sm text-zinc-400 max-w-md">
            {filters.search || filters.type !== 'all'
              ? 'Try clearing your search query or switching the file type filter.'
              : 'Upload your first file to generate an instant UUID sharing link.'}
          </p>
          <div className="mt-5 flex items-center gap-2.5">
            {(filters.search || filters.type !== 'all') && (
              <button
                type="button"
                onClick={() => onUpdateFilter({ search: '', type: 'all' })}
                className="rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.1] transition-colors"
              >
                Reset Filters
              </button>
            )}
            {onOpenUpload && (
              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 transition-colors"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Files
              </button>
            )}
          </div>
        </div>
      )}

      {/* Grid View */}
      {!error && !loading && files.length > 0 && viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {files.map((file) => {
            const shareUrl = getSharePageUrl(file.share_token);
            const isCopied = copiedId === file.id;
            return (
              <div
                key={file.id}
                className="group flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#11131A] p-5 transition-all duration-200 hover:border-white/[0.16] hover:bg-[#141722]"
              >
                <div>
                  <div className="flex items-start gap-3.5">
                    <FileTypeIcon category={file.category} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3
                          className="text-sm font-semibold text-zinc-100 truncate"
                          title={file.original_name}
                        >
                          {file.original_name}
                        </h3>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
                        <span className="inline-flex items-center rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-300">
                          .{file.file_extension}
                        </span>
                        <span>{formatBytes(file.file_size)}</span>
                        <span>•</span>
                        <span>{formatRelativeDate(file.uploaded_at)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Share link preview */}
                  <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-[#0B0C11] px-3 py-2">
                    <Share2 className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                    <span className="flex-1 truncate font-mono text-[11px] text-zinc-400">
                      {shareUrl}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyLink(file)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2 py-1 text-[11px] font-medium text-zinc-200 hover:bg-indigo-500/20 hover:text-indigo-200 transition-colors shrink-0"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3.5">
                  <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                    <Download className="h-3.5 w-3.5 text-zinc-500" />
                    {file.download_count} {file.download_count === 1 ? 'download' : 'downloads'}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onViewDetails(file)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.07] hover:text-zinc-100 transition-colors"
                      title="View file details"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onShare(file)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-indigo-500/15 hover:text-indigo-300 transition-colors"
                      title="Share options"
                    >
                      <Share2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(file)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-emerald-500/15 hover:text-emerald-300 transition-colors"
                      title="Download file"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(file)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
                      title="Delete file"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* List / Table View */}
      {!error && !loading && files.length > 0 && viewMode === 'list' && (
        <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#11131A]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.07] text-[11px] font-semibold uppercase tracking-wider text-zinc-400 bg-[#0D0F15]">
                  <th className="py-3.5 px-4">File</th>
                  <th className="py-3.5 px-4">Size</th>
                  <th className="py-3.5 px-4 hidden sm:table-cell">Uploaded</th>
                  <th className="py-3.5 px-4 hidden md:table-cell">Downloads</th>
                  <th className="py-3.5 px-4 hidden lg:table-cell">Share Link</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-sm">
                {files.map((file) => {
                  const shareUrl = getSharePageUrl(file.share_token);
                  const isCopied = copiedId === file.id;
                  return (
                    <tr
                      key={file.id}
                      className="hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-0 max-w-xs">
                          <FileTypeIcon category={file.category} size="sm" />
                          <div className="min-w-0">
                            <p className="font-medium text-zinc-100 truncate">
                              {file.original_name}
                            </p>
                            <span className="font-mono text-[11px] uppercase text-zinc-500">
                              .{file.file_extension}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-300 whitespace-nowrap">
                        {formatBytes(file.file_size)}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-400 whitespace-nowrap hidden sm:table-cell">
                        {formatRelativeDate(file.uploaded_at)}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-300 hidden md:table-cell">
                        {file.download_count}
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell max-w-[220px]">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(file)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#0A0B10] px-2.5 py-1 text-xs text-zinc-300 hover:border-indigo-500/40 hover:text-indigo-200 transition-colors max-w-full"
                        >
                          {isCopied ? (
                            <Check className="h-3 w-3 text-emerald-400 shrink-0" />
                          ) : (
                            <Copy className="h-3 w-3 text-zinc-400 shrink-0" />
                          )}
                          <span className="truncate font-mono text-[11px]">
                            {isCopied ? 'Copied!' : shareUrl}
                          </span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopyLink(file)}
                            className="lg:hidden rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100"
                            title="Copy link"
                          >
                            {isCopied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => onViewDetails(file)}
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100"
                            title="Details"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onShare(file)}
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-indigo-500/15 hover:text-indigo-300"
                            title="Share"
                          >
                            <Share2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(file)}
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-emerald-500/15 hover:text-emerald-300"
                            title="Download"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(file)}
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-400"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
