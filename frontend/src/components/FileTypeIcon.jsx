import {
  Image,
  FileText,
  Film,
  Music,
  FileArchive,
  FileCode2,
  File as FileIcon,
} from 'lucide-react';
import { CATEGORY_COLORS } from '../utils/formatters';

const ICONS = {
  images: Image,
  documents: FileText,
  videos: Film,
  audio: Music,
  archives: FileArchive,
  code: FileCode2,
  other: FileIcon,
};

export default function FileTypeIcon({ category = 'other', size = 'md' }) {
  const Icon = ICONS[category] || FileIcon;
  const palette = CATEGORY_COLORS[category] || CATEGORY_COLORS.other;

  const boxSize = size === 'lg' ? 'h-12 w-12 rounded-xl' : size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-10 w-10 rounded-xl';
  const iconSize = size === 'lg' ? 'h-6 w-6' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  return (
    <div
      className={`flex items-center justify-center shrink-0 border ${boxSize} ${palette.bg} ${palette.text} ${palette.border}`}
    >
      <Icon className={iconSize} />
    </div>
  );
}
