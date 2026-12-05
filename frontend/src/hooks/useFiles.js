import { useCallback, useEffect, useState } from 'react';
import { fetchFiles, getErrorMessage } from '../services/api';

export function useFiles(initialFilters = {}) {
  const [files, setFiles] = useState([]);
  const [stats, setStats] = useState({
    total_files: 0,
    total_size: 0,
    total_downloads: 0,
    shared_files: 0,
    by_category: {},
  });
  const [filters, setFilters] = useState({
    search: initialFilters.search || '',
    type: initialFilters.type || 'all',
    sort: initialFilters.sort || 'date',
    order: initialFilters.order || 'desc',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadFiles = useCallback(async (overrideFilters) => {
    const active = overrideFilters || filters;
    try {
      setError(null);
      const data = await fetchFiles(active);
      setFiles(Array.isArray(data.files) ? data.files : []);
      if (data.stats) {
        setStats(data.stats);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load files from server'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadFiles(filters);
    }, filters.search ? 180 : 0);
    return () => clearTimeout(timer);
  }, [filters, loadFiles]);

  const updateFilter = useCallback((patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const refresh = useCallback(() => {
    setLoading(true);
    return loadFiles(filters);
  }, [filters, loadFiles]);

  return {
    files,
    stats,
    filters,
    loading,
    error,
    updateFilter,
    refresh,
  };
}
