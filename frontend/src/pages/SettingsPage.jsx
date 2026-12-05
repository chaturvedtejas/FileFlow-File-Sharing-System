import { useEffect, useState } from 'react';
import { Activity, CheckCircle2, AlertCircle, RefreshCw, Shield, Server } from 'lucide-react';
import { checkHealth, getErrorMessage } from '../services/api';

export default function SettingsPage({ user }) {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadHealth = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await checkHealth();
      setHealth(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Backend API unreachable'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHealth();
  }, []);

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-lg font-semibold text-zinc-100">System & Settings</h2>
        <p className="text-xs text-zinc-400">
          Inspect backend health, storage limits, and active security policies.
        </p>
      </div>

      {/* Health card */}
      <div className="rounded-2xl border border-white/[0.07] bg-[#11131A] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/10 text-indigo-400">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">Backend Service Status</h3>
              <p className="text-xs text-zinc-400">Live check against /api/health</p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadHealth}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {error ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3.5 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : health ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-white/[0.06] bg-[#0B0C11] p-3.5">
              <p className="text-xs text-zinc-400">API Status</p>
              <div className="mt-1 flex items-center gap-1.5 text-sm font-medium text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <span className="capitalize">{health.status}</span>
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-[#0B0C11] p-3.5">
              <p className="text-xs text-zinc-400">SQLite Database</p>
              <div className="mt-1 flex items-center gap-1.5 text-sm font-medium text-zinc-100">
                <Activity className="h-4 w-4 text-sky-400" />
                <span className="uppercase">{health.database}</span>
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-[#0B0C11] p-3.5">
              <p className="text-xs text-zinc-400">Storage Directory</p>
              <div className="mt-1 flex items-center gap-1.5 text-sm font-medium text-zinc-100">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span className="uppercase">{health.storage}</span>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Security Policies */}
      <div className="rounded-2xl border border-white/[0.07] bg-[#11131A] p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-400">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">Active Security & Limits</h3>
            <p className="text-xs text-zinc-400">Enforced on the Go backend</p>
          </div>
        </div>

        <ul className="space-y-2.5 text-xs text-zinc-300">
          <li className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-[#0B0C11] px-4 py-3">
            <span className="text-zinc-400">Maximum Upload File Size</span>
            <span className="font-mono font-medium text-zinc-100">
              {health?.max_user_file_size_mb ?? health?.max_file_size_mb ?? 100} MB per file
            </span>
          </li>
          <li className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-[#0B0C11] px-4 py-3">
            <span className="text-zinc-400">Account Storage Used</span>
            <span className="font-mono font-medium text-zinc-100">
              {formatBytes(user?.storage_used || 0)} / {formatBytes(user?.max_storage_bytes || 0)}
            </span>
          </li>
          <li className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-[#0B0C11] px-4 py-3">
            <span className="text-zinc-400">File & Share Expiration</span>
            <span className="font-mono text-zinc-200">
              {!health || health.file_expiration_hours === 0 ? 'Disabled' : `${health.file_expiration_hours} hours`}
            </span>
          </li>
          <li className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-[#0B0C11] px-4 py-3">
            <span className="text-zinc-400">Request Rate Limits</span>
            <span className="font-mono text-zinc-200">
              Auth {health?.auth_rate_limit_per_minute ?? '—'} · Upload {health?.upload_rate_limit_per_minute ?? '—'} · Download {health?.download_rate_limit_per_minute ?? '—'} / min
            </span>
          </li>
          <li className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-[#0B0C11] px-4 py-3">
            <span className="text-zinc-400">Storage Naming Strategy</span>
            <span className="font-mono text-zinc-200">Random UUID + sanitized extension</span>
          </li>
          <li className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-[#0B0C11] px-4 py-3">
            <span className="text-zinc-400">Executable & Script Protection</span>
            <span className="font-mono text-emerald-400">Extension + Magic Byte Inspection</span>
          </li>
          <li className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-[#0B0C11] px-4 py-3">
            <span className="text-zinc-400">Download Response Isolation</span>
            <span className="font-mono text-zinc-200">attachment + nosniff + sandbox CSP</span>
          </li>
        </ul>
      </div>
    </div>
  );
}

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / (1024 ** index)).toFixed(index ? 1 : 0)} ${units[index]}`;
}
