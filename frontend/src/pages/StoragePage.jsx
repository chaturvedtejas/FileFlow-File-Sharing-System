import { HardDrive, Trash2 } from 'lucide-react';
import FileTypeIcon from '../components/FileTypeIcon';
import { CATEGORY_COLORS, CATEGORY_LABELS, formatBytes } from '../utils/formatters';

const CATEGORIES = ['images', 'documents', 'videos', 'audio', 'archives', 'code', 'other'];

export default function StoragePage({ files, stats, loading, onDelete }) {
  const totalBytes = stats?.total_size || 0;
  const byCat = stats?.by_category || {};

  const largestFiles = [...files]
    .sort((a, b) => b.file_size - a.file_size)
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/[0.07] bg-[#11131A] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/10 text-sky-400">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">Storage Breakdown</h2>
              <p className="text-xs text-zinc-400">
                {formatBytes(totalBytes)} used across {stats?.total_files ?? 0} files
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-zinc-400">Per-file Upload Limit</p>
            <p className="text-sm font-semibold text-zinc-100">100 MB</p>
          </div>
        </div>

        {/* Stacked usage bar */}
        <div className="h-3 w-full overflow-hidden rounded-full bg-white/[0.06] flex">
          {totalBytes > 0 &&
            CATEGORIES.map((cat) => {
              const catBytes = byCat[cat] || 0;
              if (catBytes <= 0) return null;
              const widthPct = Math.max(2, (catBytes / totalBytes) * 100);
              const color = CATEGORY_COLORS[cat]?.bar || 'bg-zinc-500';
              return (
                <div
                  key={cat}
                  className={`${color} h-full transition-all duration-300`}
                  style={{ width: `${widthPct}%` }}
                  title={`${CATEGORY_LABELS[cat]}: ${formatBytes(catBytes)}`}
                />
              );
            })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {CATEGORIES.map((cat) => {
            const catBytes = byCat[cat] || 0;
            const palette = CATEGORY_COLORS[cat] || CATEGORY_COLORS.other;
            const pct = totalBytes > 0 ? Math.round((catBytes / totalBytes) * 100) : 0;
            return (
              <div
                key={cat}
                className="rounded-xl border border-white/[0.06] bg-[#0B0C11] p-3"
              >
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${palette.bar}`} />
                  <span className="text-xs font-medium text-zinc-300 truncate">
                    {CATEGORY_LABELS[cat]}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-zinc-100">{formatBytes(catBytes)}</p>
                <p className="text-[11px] text-zinc-500">{pct}% of total</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-white/[0.07] bg-[#11131A] p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-zinc-100">Largest Files</h3>
          <p className="text-xs text-zinc-400">Quickly identify and clean up heavy files.</p>
        </div>

        {loading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-14 rounded-xl bg-white/[0.05] animate-pulse" />
            ))}
          </div>
        ) : largestFiles.length === 0 ? (
          <p className="text-sm text-zinc-500 py-4">No files stored yet.</p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {largestFiles.map((file) => (
              <div key={file.id} className="flex items-center justify-between gap-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <FileTypeIcon category={file.category} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-100 truncate">
                      {file.original_name}
                    </p>
                    <p className="text-xs text-zinc-500 uppercase font-mono">
                      .{file.file_extension}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono font-medium text-zinc-200">
                    {formatBytes(file.file_size)}
                  </span>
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
