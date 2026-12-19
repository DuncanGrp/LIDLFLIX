import type { MediaQuality } from '../utils/mediaQuality';

interface QualityBadgeProps {
  quality: MediaQuality | null | undefined;
  variant?: 'overlay' | 'inline';
  className?: string;
}

export function QualityBadge({
  quality,
  variant = 'overlay',
  className = '',
}: QualityBadgeProps) {
  if (!quality) return null;

  const isCam = quality === 'CAM';

  const baseTone = isCam
    ? 'bg-black/75 border-amber-400/70 text-amber-300'
    : 'bg-black/65 border-emerald-400/60 text-emerald-300';

  const inlineTone = isCam
    ? 'bg-amber-500/15 border-amber-400/50 text-amber-300'
    : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300';

  if (variant === 'inline') {
    return (
      <span
        className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold tracking-wider leading-none uppercase select-none ${inlineTone} ${className}`}
        title={isCam ? 'Theatrical CAM release' : 'HD quality available'}
      >
        {quality}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded-md border backdrop-blur-md text-[10px] font-mono font-bold tracking-wider leading-none uppercase shadow-sm select-none pointer-events-none ${baseTone} ${className}`}
      title={isCam ? 'Theatrical CAM release' : 'HD quality available'}
    >
      {quality}
    </span>
  );
}
