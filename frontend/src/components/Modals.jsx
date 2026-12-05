import { useState } from 'react';
import {
  X,
  Copy,
  Check,
  Download,
  Trash2,
  ExternalLink,
  AlertTriangle,
  ShieldCheck,
  Loader2,
  Calendar,
  HardDrive,
  FileType,
  Hash,
} from 'lucide-react';
import FileTypeIcon from './FileTypeIcon';
import UploadZone from './UploadZone';
import { formatBytes, formatDate, getSharePageUrl } from '../utils/formatters';
import { getFileDownloadEndpoint, triggerBrowserDownload } from '../services/api';
import { useToast } from '../hooks/useToast';

function ModalBackdrop({ onClose, children, maxWidth = 'max-w-lg' }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} rounded-2xl border border-white/[0.1] bg-[#11131A] shadow-2xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export function UploadModal({ isOpen, onClose, onUploadComplete }) {
  if (!isOpen) return null;

  return (
    <ModalBackdrop onClose={onClose} maxWidth="max-w-2xl">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-4">
        <div>
          <h3 className="text-base font-semibold text-zinc-100">Upload Files</h3>
          <p className="text-xs text-zinc-400">Files get instant UUID sharing links after upload</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="p-6">
        <UploadZone onUploadComplete={onUploadComplete} compact />
      </div>
    </ModalBackdrop>
  );
}

export function FileDetailsModal({ file, onClose, onDelete, onRefresh }) {
  const [copied, setCopied] = useState(false);
  const { addToast } = useToast();

  if (!file) return null;
  const shareUrl = getSharePageUrl(file.share_token);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      addToast({ type: 'success', title: 'Sharing link copied' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast({ type: 'error', title: 'Failed to copy link' });
    }
  };

  const handleDownload = () => {
    triggerBrowserDownload(getFileDownloadEndpoint(file.id), file.original_name);
    addToast({ type: 'info', title: 'Download started', description: file.original_name });
    setTimeout(() => onRefresh?.(), 900);
  };

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-4">
        <h3 className="text-base font-semibold text-zinc-100">File Details</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-6 space-y-5">
        <div className="flex items-center gap-4">
          <FileTypeIcon category={file.category} size="lg" />
          <div className="min-w-0 flex-1">
            <h4 className="text-base font-semibold text-zinc-100 break-all">
              {file.original_name}
            </h4>
            <p className="mt-0.5 text-xs text-zinc-400 font-mono">{file.mime_type}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-white/[0.06] bg-[#0B0C11] p-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <HardDrive className="h-3.5 w-3.5" />
              Size
            </div>
            <p className="mt-1 text-sm font-medium text-zinc-100">{formatBytes(file.file_size)}</p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#0B0C11] p-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <FileType className="h-3.5 w-3.5" />
              Extension
            </div>
            <p className="mt-1 text-sm font-medium uppercase font-mono text-zinc-100">
              .{file.file_extension}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#0B0C11] p-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Calendar className="h-3.5 w-3.5" />
              Uploaded
            </div>
            <p className="mt-1 text-xs font-medium text-zinc-100">{formatDate(file.uploaded_at)}</p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#0B0C11] p-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Download className="h-3.5 w-3.5" />
              Downloads
            </div>
            <p className="mt-1 text-sm font-medium text-zinc-100">{file.download_count}</p>
          </div>
          {file.expires_at && (
            <div className="col-span-2 rounded-xl border border-white/[0.06] bg-[#0B0C11] p-3">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <Calendar className="h-3.5 w-3.5" />
                Expires
              </div>
              <p className="mt-1 text-xs font-medium text-zinc-100">{formatDate(file.expires_at)}</p>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
            <Hash className="h-3.5 w-3.5" />
            Public Sharing Link
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="flex-1 rounded-xl border border-white/[0.08] bg-[#0B0C11] px-3 py-2 font-mono text-xs text-zinc-300 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500 transition-colors shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-white/[0.07] bg-[#0D0F15] px-6 py-4">
        <button
          type="button"
          onClick={() => {
            onClose();
            onDelete(file);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/20 transition-colors"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete File
        </button>

        <div className="flex items-center gap-2">
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.09] transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Link
          </a>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-500 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}

export function ShareLinkModal({ file, onClose }) {
  const [copied, setCopied] = useState(false);
  const { addToast } = useToast();

  if (!file) return null;
  const shareUrl = getSharePageUrl(file.share_token);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      addToast({
        type: 'success',
        title: 'Sharing link copied',
        description: 'Anyone with this link can download the file.',
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast({ type: 'error', title: 'Unable to access clipboard' });
    }
  };

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-4">
        <div>
          <h3 className="text-base font-semibold text-zinc-100">Share File</h3>
          <p className="text-xs text-zinc-400 truncate max-w-xs">{file.original_name}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-6 space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-[#0B0C11] p-3.5">
          <FileTypeIcon category={file.category} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-zinc-100 truncate">{file.original_name}</p>
            <p className="text-xs text-zinc-400">
              {formatBytes(file.file_size)} • {file.download_count} downloads
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-zinc-300">Unique UUID Share URL</label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.target.select()}
              className="flex-1 rounded-xl border border-white/[0.08] bg-[#0B0C11] px-3 py-2.5 font-mono text-xs text-indigo-300 focus:border-indigo-500/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-500 transition-colors shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied!' : 'Copy Link'}
            </button>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3 text-xs text-zinc-400">
          <ShieldCheck className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5" />
          <span>
            Anyone with this link can view and download the file. Deleting the file immediately invalidates this URL.
          </span>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-white/[0.07] bg-[#0D0F15] px-6 py-4">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition-colors"
        >
          Done
        </button>
        <a
          href={shareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.08] px-4 py-2 text-xs font-medium text-zinc-100 hover:bg-white/[0.14] transition-colors"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Preview Share Page
        </a>
      </div>
    </ModalBackdrop>
  );
}

export function DeleteConfirmModal({ file, deleting, onCancel, onConfirm }) {
  if (!file) return null;

  return (
    <ModalBackdrop onClose={deleting ? undefined : onCancel} maxWidth="max-w-md">
      <div className="p-6 space-y-4">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 shrink-0">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-zinc-100">Delete File Permanently?</h3>
            <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
              You are about to delete{' '}
              <span className="font-medium text-zinc-200">{file.original_name}</span> (
              {formatBytes(file.file_size)}). This removes the file from disk, erases its database record, and immediately invalidates its sharing link.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.07] bg-[#0D0F15] px-6 py-4">
        <button
          type="button"
          disabled={deleting}
          onClick={onCancel}
          className="rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] disabled:opacity-50 transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={deleting}
          onClick={() => onConfirm(file)}
          className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-500 disabled:opacity-60 transition-colors"
        >
          {deleting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Deleting...
            </>
          ) : (
            <>
              <Trash2 className="h-3.5 w-3.5" />
              Delete File
            </>
          )}
        </button>
      </div>
    </ModalBackdrop>
  );
}
