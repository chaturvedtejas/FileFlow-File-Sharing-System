import { useState } from 'react';
import { Copy, Check, ExternalLink, Download, Trash2, Share2, Link2 } from 'lucide-react';
import FileTypeIcon from '../components/FileTypeIcon';
import { formatBytes, formatDate, getSharePageUrl } from '../utils/formatters';
import { getShareDownloadEndpoint, triggerBrowserDownload } from '../services/api';
import { useToast } from '../hooks/useToast';

export default function SharedFilesPage({
  files,
  loading,
  onShare,
  onDelete,
  onRefresh,
  onOpenUpload,
}) {
  const [copiedId, setCopiedId] = useState(null);
  const { addToast } = useToast();

  const handleCopy = async (file) => {
    const url = getSharePageUrl(file.share_token);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(file.id);
      addToast({ type: 'success', title: 'Share link copied', description: url });
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onShare(file);
    }
  };

  const handleDownloadViaShare = (file) => {
    triggerBrowserDownload(getShareDownloadEndpoint(file.share_token), file.original_name);
    addToast({ type: 'info', title: 'Downloading shared file', description: file.original_name });
    setTimeout(() => onRefresh(), 900);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">Shared Links</h2>
          <p className="text-xs text-zinc-400">
            Every uploaded file has a unique UUID sharing URL ready to send to recipients.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-300">
          <Link2 className="h-3.5 w-3.5" />
          {files.length} active {files.length === 1 ? 'link' : 'links'}
        </span>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-2xl border border-white/[0.06] bg-[#11131A] animate-pulse"
            />
          ))}
        </div>
      ) : files.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-[#11131A] py-14 px-6 text-center">
          <Share2 className="h-9 w-9 text-zinc-500 mb-3" />
          <h3 className="text-base font-semibold text-zinc-100">No shared links yet</h3>
          <p className="mt-1 text-sm text-zinc-400">
            Upload a file to automatically generate a shareable link.
          </p>
          <button
            type="button"
            onClick={onOpenUpload}
            className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 transition-colors"
          >
            Upload Files
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {files.map((file) => {
            const shareUrl = getSharePageUrl(file.share_token);
            const isCopied = copiedId === file.id;
            return (
              <div
                key={file.id}
                className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#11131A] p-4 sm:p-5 hover:border-white/[0.14] transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <FileTypeIcon category={file.category} />
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-zinc-100 truncate">
                      {file.original_name}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
                      <span>{formatBytes(file.file_size)}</span>
                      <span>•</span>
                      <span>Uploaded {formatDate(file.uploaded_at)}</span>
                      <span>•</span>
                      <span className="text-emerald-400 font-medium">
                        {file.download_count} {file.download_count === 1 ? 'download' : 'downloads'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:max-w-xl w-full lg:w-auto">
                  <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0B0C11] px-3 py-2 flex-1 min-w-0">
                    <span className="truncate font-mono text-xs text-indigo-300">{shareUrl}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(file)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 transition-colors"
                    >
                      {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {isCopied ? 'Copied' : 'Copy'}
                    </button>
                    <a
                      href={shareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-2 text-zinc-300 hover:bg-white/[0.1] hover:text-white transition-colors"
                      title="Open share page"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDownloadViaShare(file)}
                      className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-2 text-zinc-300 hover:bg-emerald-500/15 hover:text-emerald-300 transition-colors"
                      title="Download via share link"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(file)}
                      className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-2 text-zinc-300 hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
                      title="Delete & revoke link"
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
    </div>
  );
}
