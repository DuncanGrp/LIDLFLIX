import { BadgeCheck } from 'lucide-react';

interface VerifiedBadgeProps {
  size?: 'sm' | 'md';
  label?: string;
}

export function VerifiedBadge({
  size = 'md',
  label = 'Verified account',
}: VerifiedBadgeProps) {
  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <span
      title={label}
      aria-label={label}
      className="inline-flex items-center justify-center shrink-0 align-middle"
    >
      <BadgeCheck
        className={`${iconSize} text-[#FFFFFF] fill-[#0EA5E9]`}
        aria-hidden="true"
      />
    </span>
  );
}
