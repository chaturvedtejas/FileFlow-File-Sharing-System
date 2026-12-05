import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 120000,
  withCredentials: true,
});

export function getErrorMessage(error, fallback = 'Something went wrong') {
  if (error?.response?.data?.error) {
    return error.response.data.error;
  }
  if (error?.message) {
    return error.message;
  }
  return fallback;
}

export async function checkHealth() {
  const { data } = await api.get('/health');
  return data;
}

export async function registerUser(email, password) {
  const { data } = await api.post('/auth/register', { email, password });
  return data.user;
}

export async function loginUser(email, password) {
  const { data } = await api.post('/auth/login', { email, password });
  return data.user;
}

export async function getCurrentUser() {
  const { data } = await api.get('/auth/me');
  return data.user;
}

export async function logoutUser() {
  const { data } = await api.post('/auth/logout');
  return data;
}

export async function fetchFiles({ search = '', type = 'all', sort = 'date', order = 'desc' } = {}) {
  const params = {};
  if (search.trim()) params.search = search.trim();
  if (type && type !== 'all') params.type = type;
  if (sort) params.sort = sort;
  if (order) params.order = order;

  const { data } = await api.get('/files', { params });
  return data;
}

export async function fetchFileById(id) {
  const { data } = await api.get(`/files/${encodeURIComponent(id)}`);
  return data.file;
}

export async function uploadSingleFile(file, onProgress) {
  const formData = new FormData();
  formData.append('files', file);

  const { data } = await api.post('/files/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (progressEvent) => {
      if (!onProgress) return;
      const total = progressEvent.total || file.size || 1;
      const percent = Math.min(100, Math.round((progressEvent.loaded * 100) / total));
      onProgress(percent, progressEvent.loaded, total);
    },
  });

  return data;
}

export async function deleteFileById(id) {
  const { data } = await api.delete(`/files/${encodeURIComponent(id)}`);
  return data;
}

export function getFileDownloadEndpoint(id) {
  return `${API_BASE_URL}/api/files/${encodeURIComponent(id)}/download`;
}

export async function fetchSharedFileInfo(token) {
  const { data } = await api.get(`/share/${encodeURIComponent(token)}`);
  return data.file;
}

export function getShareDownloadEndpoint(token) {
  return `${API_BASE_URL}/api/share/${encodeURIComponent(token)}/download`;
}

export function triggerBrowserDownload(url, filename) {
  const link = document.createElement('a');
  link.href = url;
  if (filename) {
    link.setAttribute('download', filename);
  }
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default api;
