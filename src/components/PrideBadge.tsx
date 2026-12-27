interface PrideBadgeProps {
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}

export function PrideBadge({
  size = 'sm',
  showLabel = false,
  className = '',
}: PrideBadgeProps) {
  const dimensions =
    size === 'xs' ? 'w-3.5 h-3.5' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <span
      className={`inline-flex items-center gap-1 select-none shrink-0 ${className}`}
      title="Grant Theme"
    >
      <svg
        viewBox="0 0 24 24"
        className={`${dimensions} rounded-[4px] shrink-0 ring-1 ring-[#FFFFFF]/25`}
        aria-hidden="true"
      >
        <rect x="0" y="0" width="24" height="4" fill="#FB7185" />
        <rect x="0" y="4" width="24" height="4" fill="#FB923C" />
        <rect x="0" y="8" width="24" height="4" fill="#FACC15" />
        <rect x="0" y="12" width="24" height="4" fill="#34D399" />
        <rect x="0" y="16" width="24" height="4" fill="#FFD100" />
        <rect x="0" y="20" width="24" height="4" fill="#C084FC" />
      </svg>
      {showLabel && (
        <span
          className="text-[11px] font-mono font-bold tracking-wide bg-clip-text text-transparent"
          style={{
            backgroundImage:
              'linear-gradient(90deg, #FDA4AF 0%, #FDE047 35%, #6EE7B7 68%, #C4B5FD 100%)',
          }}
        >
          Grant
        </span>
      )}
    </span>
  );
}
