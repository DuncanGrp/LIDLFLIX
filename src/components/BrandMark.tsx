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

  return (
    <span className={`inline-flex flex-col items-start select-none ${className}`}>
      <span
        className={`inline-flex items-center font-display font-extrabold uppercase leading-none ${textSize}`}
      >
        <span className="text-[#F8FAFC]">LIDL</span>
        <span className="text-[#E61E2A]">FLIX</span>
      </span>
      {size !== 'sm' && (
        <span className="grant-brand-subtext">
          Made custom for Grant
        </span>
      )}
    </span>
  );
}
