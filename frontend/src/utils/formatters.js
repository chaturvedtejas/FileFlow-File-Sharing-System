export const MAX_FILE_SIZE_MB = 100;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const BLOCKED_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'com', 'msi', 'scr', 'pif', 'vbs', 'vbe', 'vba',
  'js', 'jse', 'wsf', 'wsh', 'ps1', 'psm1', 'psd1', 'sh', 'bash', 'zsh',
  'dll', 'so', 'dylib', 'sys', 'drv', 'app', 'apk', 'ipa', 'deb', 'rpm',
  'hta', 'cpl', 'reg', 'inf', 'jar', 'php', 'phtml', 'asp', 'aspx', 'jsp',
  'cgi', 'pl', 'py', 'rb',
]);

const ALLOWED_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico', 'tiff', 'avif', 'psd',
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'rtf', 'txt', 'md', 'csv', 'epub',
  'mp4', 'mov', 'webm', 'avi', 'mkv', 'm4v',
  'mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac',
  'zip', 'tar', 'gz', 'tgz', '7z', 'rar',
  'json', 'xml', 'yaml', 'yml', 'toml', 'sql', 'log', 'fig', 'ai', 'sketch',
]);

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value >= 10 || i === 0 ? value.toFixed(i === 0 ? 0 : 1) : value.toFixed(2)} ${units[i]}`;
}

export function formatDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatRelativeDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '—';
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'Just now';
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
  if (diffSeconds < 604800) return `${Math.floor(diffSeconds / 86400)}d ago`;
  return formatDate(dateString);
}

export function getFileExtension(filename) {
  if (!filename || !filename.includes('.')) return '';
  const parts = filename.split('.');
  return parts[parts.length - 1].toLowerCase().trim();
}

export function validateClientFile(file, maxFileSizeMB = MAX_FILE_SIZE_MB) {
  if (!file) return { valid: false, error: 'Invalid file' };
  if (file.size <= 0) {
    return { valid: false, error: 'File is empty (0 bytes)' };
  }
  const maxBytes = maxFileSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `Exceeds ${maxFileSizeMB} MB limit (${formatBytes(file.size)})`,
    };
  }
  const ext = getFileExtension(file.name);
  if (!ext) {
    return { valid: false, error: 'File must have a valid extension' };
  }
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return { valid: false, error: `Executable or script (.${ext}) is blocked` };
  }
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return { valid: false, error: `Unsupported file type (.${ext})` };
  }
  return { valid: true, error: null };
}

export function getSharePageUrl(shareToken) {
  if (!shareToken) return '';
  return `${window.location.origin}/share/${shareToken}`;
}

export const CATEGORY_LABELS = {
  all: 'All Types',
  images: 'Images',
  documents: 'Documents',
  videos: 'Videos',
  audio: 'Audio',
  archives: 'Archives',
  code: 'Data & Config',
  other: 'Other',
};

export const CATEGORY_COLORS = {
  images: { bg: 'bg-sky-500/10', text: 'text-sky-400', border: 'border-sky-500/20', bar: 'bg-sky-500' },
  documents: { bg: 'bg-indigo-500/10', text: 'text-indigo-400', border: 'border-indigo-500/20', bar: 'bg-indigo-500' },
  videos: { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/20', bar: 'bg-purple-500' },
  audio: { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/20', bar: 'bg-amber-500' },
  archives: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/20', bar: 'bg-emerald-500' },
  code: { bg: 'bg-cyan-500/10', text: 'text-cyan-400', border: 'border-cyan-500/20', bar: 'bg-cyan-500' },
  other: { bg: 'bg-zinc-500/10', text: 'text-zinc-400', border: 'border-zinc-500/20', bar: 'bg-zinc-500' },
};
