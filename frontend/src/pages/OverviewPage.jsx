import StatsCards from '../components/StatsCards';
import UploadZone from '../components/UploadZone';
import FileList from '../components/FileList';

export default function OverviewPage({
  files,
  stats,
  loading,
  error,
  filters,
  onUpdateFilter,
  onRefresh,
  onViewDetails,
  onShare,
  onDelete,
  onOpenUpload,
}) {
  return (
    <div className="space-y-8">
      <StatsCards stats={stats} loading={loading} />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">Quick Transfer</h2>
            <p className="text-xs text-zinc-400">
              Drop files below to store them and generate unique sharing links instantly.
            </p>
          </div>
        </div>
        <UploadZone onUploadComplete={onRefresh} />
      </section>

      <section>
        <FileList
          title="Recent Files"
          subtitle="Manage your uploaded files, copy sharing links, or inspect file details."
          files={files}
          loading={loading}
          error={error}
          filters={filters}
          onUpdateFilter={onUpdateFilter}
          onRefresh={onRefresh}
          onViewDetails={onViewDetails}
          onShare={onShare}
          onDelete={onDelete}
          onOpenUpload={onOpenUpload}
          defaultView="grid"
        />
      </section>
    </div>
  );
}
