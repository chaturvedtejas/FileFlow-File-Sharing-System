import FileList from '../components/FileList';

export default function AllFilesPage({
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
}) {
  return (
    <div className="space-y-6">
      <FileList
        title="All Files"
        subtitle={`Showing ${files.length} ${files.length === 1 ? 'file' : 'files'} matching your current filters`}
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
        defaultView="list"
      />
    </div>
  );
}
