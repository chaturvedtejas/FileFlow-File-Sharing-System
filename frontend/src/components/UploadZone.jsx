import { useRef, useState } from 'react';
import {
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Copy,
  Check,
  X,
  FileUp,
} from 'lucide-react';
import { uploadSingleFile, getErrorMessage } from '../services/api';
import {
  formatBytes,
  getFileExtension,
  getSharePageUrl,
  MAX_FILE_SIZE_MB,
  validateClientFile,
} from '../utils/formatters';
import { useToast } from '../hooks/useToast';
import { useAuth } from '../hooks/useAuth';

export default function UploadZone({ onUploadComplete, compact = false }) {
  const { user } = useAuth();
  const maxFileSizeMB = user?.max_file_size_bytes
    ? Math.max(1, Math.ceil(user.max_file_size_bytes / (1024 * 1024)))
    : MAX_FILE_SIZE_MB;
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [queue, setQueue] = useState([]);
  const [copiedId, setCopiedId] = useState(null);
  const { addToast } = useToast();

  const updateQueueItem = (itemId, patch) => {
    setQueue((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, ...patch } : item))
    );
  };

  const processFiles = async (fileList) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const newEntries = incoming.map((file) => {
      const validation = validateClientFile(file, maxFileSizeMB);
      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        name: file.name,
        size: file.size,
        ext: getFileExtension(file.name) || 'file',
        progress: 0,
        status: validation.valid ? 'uploading' : 'error',
        error: validation.valid ? null : validation.error,
        uploadedFile: null,
      };
    });

    setQueue((prev) => [...newEntries, ...prev].slice(0, 12));

    let successCount = 0;

    await Promise.all(
      newEntries.map(async (entry) => {
        if (entry.status === 'error') {
          addToast({
            type: 'error',
            title: `Rejected ${entry.name}`,
            description: entry.error,
          });
          return;
        }

        try {
          const response = await uploadSingleFile(entry.file, (percent) => {
            updateQueueItem(entry.id, { progress: percent });
          });

          const uploadedRecord = response?.files?.[0];
          successCount += 1;
          updateQueueItem(entry.id, {
            status: 'success',
            progress: 100,
            uploadedFile: uploadedRecord || null,
          });
          addToast({
            type: 'success',
            title: 'File uploaded',
            description: `${entry.name} is ready to share.`,
          });
        } catch (err) {
          const msg = getErrorMessage(err, 'Upload failed');
          updateQueueItem(entry.id, {
            status: 'error',
            error: msg,
          });
          addToast({
            type: 'error',
            title: `Failed to upload ${entry.name}`,
            description: msg,
          });
        }
      })
    );

    if (successCount > 0 && onUploadComplete) {
      onUploadComplete();
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer?.files?.length) {
      processFiles(e.dataTransfer.files);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleFileChange = (e) => {
    if (e.target.files?.length) {
      processFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleCopyShareLink = async (item) => {
    const token = item.uploadedFile?.share_token;
    if (!token) return;
    const url = getSharePageUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(item.id);
      addToast({
        type: 'success',
        title: 'Sharing link copied',
        description: url,
      });
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      addToast({
        type: 'error',
        title: 'Copy failed',
        description: 'Please copy the link from the file card.',
      });
    }
  };

  const removeQueueItem = (id) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const clearFinished = () => {
    setQueue((prev) => prev.filter((item) => item.status === 'uploading'));
  };

  return (
    <div className="space-y-4">
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`relative cursor-pointer rounded-2xl border-2 border-dashed transition-all duration-200 ${
          compact ? 'p-6' : 'p-8 sm:p-10'
        } ${
          isDragging
            ? 'border-indigo-400 bg-indigo-500/10 shadow-[0_0_40px_-10px_rgba(99,102,241,0.35)]'
            : 'border-white/[0.12] bg-[#11131A]/80 hover:border-indigo-500/50 hover:bg-[#131622]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex flex-col items-center text-center">
          <div
            className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border transition-transform duration-200 ${
              isDragging
                ? 'scale-110 border-indigo-400/50 bg-indigo-500/20 text-indigo-300'
                : 'border-white/[0.08] bg-white/[0.04] text-indigo-400'
            }`}
          >
            <UploadCloud className="h-7 w-7" />
          </div>

          <h3 className="text-base sm:text-lg font-semibold text-zinc-100">
            {isDragging ? 'Drop files to start uploading' : 'Drag & drop files here'}
          </h3>
          <p className="mt-1.5 text-sm text-zinc-400 max-w-md">
            Or click to browse from your computer. Supports multiple files up to{' '}
            <span className="text-zinc-200 font-medium">{maxFileSizeMB} MB</span> each.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-3.5 py-1.5 text-xs font-medium text-indigo-300">
              <FileUp className="h-3.5 w-3.5" />
              Select Files
            </span>
            <span className="text-xs text-zinc-500">
              Documents, Images, Video, Audio, Archives
            </span>
          </div>
        </div>
      </div>

      {queue.length > 0 && (
        <div className="rounded-2xl border border-white/[0.07] bg-[#11131A] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Transfer Queue ({queue.length})
            </span>
            <button
              type="button"
              onClick={clearFinished}
              className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
            >
              Clear completed
            </button>
          </div>

          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {queue.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-white/[0.06] bg-[#0C0E14] p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.status === 'uploading' && (
                      <Loader2 className="h-4 w-4 text-indigo-400 animate-spin shrink-0" />
                    )}
                    {item.status === 'success' && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    )}
                    {item.status === 'error' && (
                      <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-100 truncate">{item.name}</p>
                      <div className="flex items-center gap-2 text-xs text-zinc-500">
                        <span className="uppercase font-mono text-[11px] text-zinc-400">
                          .{item.ext}
                        </span>
                        <span>•</span>
                        <span>{formatBytes(item.size)}</span>
                        {item.status === 'uploading' && (
                          <>
                            <span>•</span>
                            <span className="text-indigo-400 font-medium">{item.progress}%</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.status === 'success' && item.uploadedFile?.share_token && (
                      <button
                        type="button"
                        onClick={() => handleCopyShareLink(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors"
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy Link
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeQueueItem(item.id)}
                      className="rounded-lg p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200 transition-colors"
                      aria-label="Remove item"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {item.status === 'uploading' && (
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-150"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                )}

                {item.status === 'error' && item.error && (
                  <p className="mt-1.5 text-xs text-rose-400">{item.error}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
