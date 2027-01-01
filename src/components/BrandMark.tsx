import { Play } from 'lucide-react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

export function BrandMark({
  size = 'md',
  className = '',
}: BrandMarkProps) {
  const textSize =
    size === 'sm'
      ? 'text-lg tracking-[-0.02em]'
      : size === 'lg'
        ? 'text-3xl sm:text-4xl tracking-[-0.03em]'
        : 'text-xl sm:text-[24px] tracking-[-0.025em]';

  const emblemSize =
    size === 'sm' ? 'w-6 h-6' : size === 'lg' ? 'w-10 h-10 sm:w-11 sm:h-11' : 'w-8 h-8';
  const iconSize =
    size === 'sm' ? 'w-3 h-3' : size === 'lg' ? 'w-[18px] h-[18px]' : 'w-3.5 h-3.5';

  return (
    <span className={`inline-flex flex-col items-start select-none ${className}`}>
      <span className="inline-flex items-center gap-2 leading-none">
        <span className={`brand-emblem ${emblemSize}`} aria-hidden="true">
          <Play className={`${iconSize} fill-current -ml-px`} strokeWidth={0} />
        </span>
        <span
          className={`inline-flex items-center font-display font-extrabold uppercase leading-none ${textSize}`}
        >
          <span className="text-[#F8F7F3]">LIDL</span>
          <span className="brand-flix">FLIX</span>
        </span>
      </span>
      <span className="grant-brand-subtext">
        Made custom for Grant
      </span>
    </span>
  );
}
