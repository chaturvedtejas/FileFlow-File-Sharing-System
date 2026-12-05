import { Files, HardDrive, Download, Share2 } from 'lucide-react';
import { formatBytes } from '../utils/formatters';

export default function StatsCards({ stats, loading }) {
  const cards = [
    {
      label: 'Total Files',
      value: stats?.total_files ?? 0,
      sub: 'Stored securely',
      icon: Files,
      accent: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      label: 'Storage Used',
      value: formatBytes(stats?.total_size ?? 0),
      sub: 'Local vault capacity',
      icon: HardDrive,
      accent: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    },
    {
      label: 'Total Downloads',
      value: stats?.total_downloads ?? 0,
      sub: 'Across all transfers',
      icon: Download,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      label: 'Shared Files',
      value: stats?.shared_files ?? 0,
      sub: 'Active UUID links',
      icon: Share2,
      accent: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="group relative rounded-2xl border border-white/[0.07] bg-[#11131A] p-5 transition-all duration-200 hover:border-white/[0.14] hover:bg-[#141721]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                  {card.label}
                </p>
                {loading ? (
                  <div className="mt-2.5 h-7 w-20 rounded-md bg-white/[0.06] animate-pulse" />
                ) : (
                  <p className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-100">
                    {card.value}
                  </p>
                )}
                <p className="mt-1 text-xs text-zinc-500">{card.sub}</p>
              </div>
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${card.accent}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
