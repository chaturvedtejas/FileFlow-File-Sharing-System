import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Files,
  Share2,
  HardDrive,
  Settings,
  Zap,
  X,
} from 'lucide-react';
import { formatBytes } from '../utils/formatters';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/files', label: 'All Files', icon: Files },
  { to: '/shared', label: 'Shared Files', icon: Share2 },
  { to: '/storage', label: 'Storage', icon: HardDrive },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ stats, mobileOpen, onCloseMobile }) {
  const totalBytes = stats?.total_size || 0;
  // Visual reference bar against 1 GB local workspace soft target
  const referenceCap = 1024 * 1024 * 1024;
  const pct = Math.min(100, Math.max(totalBytes > 0 ? 4 : 0, Math.round((totalBytes / referenceCap) * 100)));

  const content = (
    <div className="flex h-full flex-col justify-between bg-[#0C0D13] border-r border-white/[0.07] px-4 py-5">
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/20">
              <Zap className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-white">FileFlow</span>
              <span className="block text-[10px] font-medium uppercase tracking-widest text-indigo-400">
                Cloud Vault
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="space-y-1">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
            Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 shadow-sm'
                      : 'text-zinc-400 border border-transparent hover:bg-white/[0.04] hover:text-zinc-100'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Storage widget */}
      <div className="rounded-2xl border border-white/[0.07] bg-[#11131C] p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-zinc-300">Local Storage</span>
          <span className="font-mono text-zinc-400">{formatBytes(totalBytes)}</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-[11px] text-zinc-500">
          {stats?.total_files ?? 0} active {(stats?.total_files ?? 0) === 1 ? 'file' : 'files'} • 100 MB/file max
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">{content}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 w-64 h-full">{content}</aside>
        </div>
      )}
    </>
  );
}
