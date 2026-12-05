import { LogOut, Menu, Search, Upload, X } from 'lucide-react';

export default function Header({
  searchValue,
  onSearchChange,
  onOpenUpload,
  onOpenMobileNav,
  pageTitle = 'Welcome back',
  pageSubtitle = 'Upload, manage, and share files with instant links.',
  userEmail,
  onLogout,
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#090A0F]/85 backdrop-blur-xl px-4 sm:px-6 lg:px-8 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="lg:hidden rounded-xl border border-white/[0.08] bg-[#11131A] p-2 text-zinc-300 hover:text-white"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-semibold text-zinc-100 leading-tight">
              {pageTitle}
            </h1>
            <p className="text-xs text-zinc-400 hidden sm:block">{pageSubtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-1 sm:flex-initial justify-end">
          {/* Search bar */}
          <div className="relative flex-1 sm:w-64 md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search files..."
              className="w-full rounded-xl border border-white/[0.08] bg-[#11131A] pl-9 pr-8 py-2 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none transition-colors"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Upload CTA */}
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs sm:text-sm font-medium text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-500 transition-colors shrink-0"
          >
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">Upload Files</span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2.5 rounded-xl border border-white/[0.08] bg-[#11131A] px-1.5 sm:px-2.5 py-1.5">
            <div className="hidden sm:flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-tr from-indigo-500 to-cyan-400 text-xs font-bold text-white">
              {userEmail?.slice(0, 1).toUpperCase() || 'U'}
            </div>
            <span className="hidden lg:block max-w-40 truncate text-xs text-zinc-300" title={userEmail}>{userEmail}</span>
            <button type="button" onClick={onLogout} aria-label="Sign out" title="Sign out" className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
