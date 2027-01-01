import React, { useId } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';

export type AdminAccent = 'red' | 'gold' | 'emerald' | 'sky' | 'violet' | 'rose' | 'neutral';
export type AdminIconComponent = React.ComponentType<{ className?: string }>;

const ACCENT_TILE: Record<AdminAccent, string> = {
  red: 'bg-[#FF3B4E]/18 border border-[#FF3B4E]/40 text-[#FF9AA6]',
  gold: 'bg-[#E2B857]/14 border border-[#E2B857]/32 text-[#E2B857]',
  emerald: 'bg-emerald-500/14 border border-emerald-400/32 text-emerald-300',
  sky: 'bg-sky-500/14 border border-sky-400/32 text-sky-300',
  violet: 'bg-violet-500/16 border border-violet-400/34 text-violet-300',
  rose: 'bg-rose-500/14 border border-rose-400/32 text-rose-300',
  neutral: 'glass-control text-[#CDD2E1]',
};

export function AdminIconTile({
  icon: Icon,
  accent = 'neutral',
  size = 'md',
  className = '',
}: {
  icon: AdminIconComponent;
  accent?: AdminAccent;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
        ? 'w-12 h-12 rounded-2xl'
        : 'w-10 h-10 rounded-xl';
  const iconClass = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-4.5 h-4.5';
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 ${sizeClass} ${ACCENT_TILE[accent]} ${className}`}
    >
      <Icon className={iconClass} />
    </span>
  );
}

export type AdminPillTone =
  | 'neutral'
  | 'success'
  | 'danger'
  | 'warning'
  | 'info'
  | 'gold'
  | 'violet'
  | 'solid';

const PILL_TONES: Record<AdminPillTone, string> = {
  neutral: 'bg-[#F8F7F3]/8 border-[#F8F7F3]/16 text-[#CDD2E1]',
  success: 'bg-emerald-500/12 border-emerald-400/32 text-emerald-300',
  danger: 'bg-[#FF3B4E]/16 border-[#FF3B4E]/45 text-[#FF9AA6]',
  warning: 'bg-amber-500/12 border-amber-400/32 text-amber-300',
  info: 'bg-sky-500/12 border-sky-400/32 text-sky-300',
  gold: 'bg-[#E2B857]/12 border-[#E2B857]/32 text-[#E2B857]',
  violet: 'bg-violet-500/14 border-violet-400/34 text-violet-300',
  solid: 'glass-cobalt border-transparent text-[#07080F]',
};

const PILL_DOTS: Record<AdminPillTone, string> = {
  neutral: 'bg-[#A9B0C4]',
  success: 'bg-emerald-400',
  danger: 'bg-[#F87171]',
  warning: 'bg-amber-400',
  info: 'bg-sky-400',
  gold: 'bg-[#E2B857]',
  violet: 'bg-violet-400',
  solid: 'bg-[#07080F]',
};

export function AdminPill({
  tone = 'neutral',
  dot = false,
  pulse = false,
  children,
  className = '',
}: {
  tone?: AdminPillTone;
  dot?: boolean;
  pulse?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono font-bold uppercase tracking-[0.14em] leading-none whitespace-nowrap ${PILL_TONES[tone]} ${className}`}
    >
      {dot && (
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${PILL_DOTS[tone]} ${pulse ? 'animate-pulse' : ''}`}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

export function AdminSectionHeader({
  icon,
  accent = 'red',
  eyebrow,
  title,
  description,
  actions,
  className = '',
}: {
  icon?: AdminIconComponent;
  accent?: AdminAccent;
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
    >
      <div className="flex items-start gap-3.5 min-w-0">
        {icon && <AdminIconTile icon={icon} accent={accent} size="lg" />}
        <div className="min-w-0 space-y-1">
          {eyebrow && (
            <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#A9B0C4]">
              {eyebrow}
            </p>
          )}
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F8F7F3] leading-tight">
            {title}
          </h2>
          {description && (
            <p className="text-xs sm:text-sm text-[#A9B0C4] leading-relaxed">{description}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function AdminStatCard({
  icon,
  accent = 'neutral',
  label,
  value,
  hint,
  badge,
  onClick,
  className = '',
}: {
  icon: AdminIconComponent;
  accent?: AdminAccent;
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  badge?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const inner = (
    <>
      <div className="flex items-start justify-between gap-3">
        <AdminIconTile icon={icon} accent={accent} size="md" />
        <div className="flex items-center gap-1.5">
          {badge}
          {onClick && (
            <ArrowUpRight
              className="w-4 h-4 text-[#7E8599] transition-all duration-200 group-hover:text-[#F8F7F3] group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          )}
        </div>
      </div>
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[#A9B0C4]">{label}</p>
        <p className="font-display text-3xl font-extrabold text-[#F8F7F3] tabular-nums leading-none">
          {value}
        </p>
        {hint && <p className="text-xs text-[#A9B0C4] tabular-nums pt-0.5">{hint}</p>}
      </div>
    </>
  );

  const baseClass = `group w-full text-left glass-surface-interactive rounded-2xl p-5 space-y-4 ${
    onClick ? 'cursor-pointer' : ''
  } ${className}`;

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={baseClass}>
        {inner}
      </button>
    );
  }
  return <div className={baseClass}>{inner}</div>;
}

export interface AdminSegmentedOption<T extends string> {
  id: T;
  label: string;
}

export function AdminSegmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
}: {
  options: ReadonlyArray<AdminSegmentedOption<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl glass-control ${className}`}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-all tabular-nums ${
              active
                ? 'glass-cobalt text-[#07080F] font-bold'
                : 'text-[#CDD2E1] hover:text-[#F8F7F3]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function AdminSearchField({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className = '',
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search
        className="w-4 h-4 text-[#A9B0C4] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
      />
    </div>
  );
}

export function AdminEmptyState({
  icon,
  title,
  description,
  action,
  accent = 'neutral',
  className = '',
}: {
  icon?: AdminIconComponent;
  title: string;
  description?: string;
  action?: React.ReactNode;
  accent?: AdminAccent;
  className?: string;
}) {
  return (
    <div
      className={`glass-surface rounded-2xl p-10 text-center flex flex-col items-center gap-3 ${className}`}
    >
      {icon && <AdminIconTile icon={icon} accent={accent} size="lg" />}
      <div className="space-y-1 max-w-md">
        <p className="font-display text-lg font-semibold text-[#F8F7F3]">{title}</p>
        {description && (
          <p className="text-sm text-[#A9B0C4] leading-relaxed">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

export function AdminSparkline({
  values,
  height = 36,
  stroke = '#34D399',
  className = '',
}: {
  values: number[];
  height?: number;
  stroke?: string;
  className?: string;
}) {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const width = 100;
  const points = values.length > 0 ? values : [0, 0];
  const max = Math.max(...points);
  const min = Math.min(...points);
  const span = max - min;
  const topPad = 4;
  const usable = Math.max(1, height - topPad * 2);

  const coords = points.map((v, i) => {
    const x = points.length === 1 ? width / 2 : (i / (points.length - 1)) * width;
    const ratio = span === 0 ? (max === 0 ? 0 : 0.5) : (v - min) / span;
    const y = height - topPad - ratio * usable;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  const line = coords.join(' ');
  const area = `0,${height} ${line} ${width},${height}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={`w-full ${className}`}
      style={{ height }}
      role="img"
      aria-label="Live viewers trend"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.35" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#${gradientId})`} />
      <polyline
        points={line}
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function AdminSkeleton({
  rows = 3,
  className = '',
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div className={`space-y-3 ${className}`}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-24 rounded-2xl glass-surface animate-pulse" />
      ))}
    </div>
  );
}
