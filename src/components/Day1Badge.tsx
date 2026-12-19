interface Day1BadgeProps {
  size?: 'sm' | 'md';
  showLabel?: boolean;
  label?: string;
}

export function Day1Badge({
  size = 'sm',
  showLabel = false,
  label = 'Day 1 Blessed Supporter',
}: Day1BadgeProps) {
  const iconDim = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <span
      title={label}
      aria-label={label}
      className="inline-flex items-center gap-1 shrink-0 align-middle text-[#F6D365]"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={`${iconDim} shrink-0 drop-shadow-[0_0_6px_rgba(246,211,101,0.45)]`}
        aria-hidden="true"
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeOpacity="0.85"
        />
        <path
          d="M12 4.5L13.95 9.35L19 10.1L15.25 13.65L16.2 18.75L12 16.3L7.8 18.75L8.75 13.65L5 10.1L10.05 9.35L12 4.5Z"
          fill="currentColor"
        />
      </svg>
      {showLabel && (
        <span className="text-[11px] font-mono font-bold tracking-wide uppercase text-[#F6D365] whitespace-nowrap">
          Day 1
        </span>
      )}
    </span>
  );
}
