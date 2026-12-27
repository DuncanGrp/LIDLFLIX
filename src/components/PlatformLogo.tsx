import { useEffect, useState } from 'react';
import { getTmdbPosterUrl } from '../services/tmdb';
import { StreamingPlatformDef } from '../utils/streamingPlatforms';

interface PlatformLogoProps {
  platform: StreamingPlatformDef;
  logoPath?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'tile';
}

function PlatformSvgMark({ platformId }: { platformId: string }) {
  switch (platformId) {
    case 'netflix':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="#181818" />
          <path d="M18 12h9v40l-9-2.5V12z" fill="#B20710" />
          <path d="M37 12h9v37.5l-9 2.5V12z" fill="#B20710" />
          <path d="M18 12h9l19 40h-9L18 12z" fill="#E50914" />
        </svg>
      );
    case 'disney-plus':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="disneyGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#041E5C" />
              <stop offset="100%" stopColor="#113CCF" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="14" fill="url(#disneyGrad)" />
          <path
            d="M12 31c8-11 26-14 39-5"
            fill="none"
            stroke="#5CD6FF"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M50 22l1.2 2.8 2.8 1.2-2.8 1.2L50 30l-1.2-2.8L46 26l2.8-1.2L50 22z"
            fill="#FFFFFF"
          />
          <text
            x="29"
            y="45"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="15"
            fontWeight="800"
            fontFamily="Georgia, serif"
            letterSpacing="-0.5"
          >
            Disney
          </text>
          <path d="M51 35v8M47 39h8" stroke="#5CD6FF" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'prime-video':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="#001D3D" />
          <text
            x="32"
            y="33"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="16"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
            letterSpacing="-0.4"
          >
            prime
          </text>
          <path
            d="M17 40c9 6.5 21 6.5 30 0"
            fill="none"
            stroke="#00A8E1"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M44 37.5l4.5 2.2-1.8 4.6"
            fill="none"
            stroke="#00A8E1"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'apple-tv':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="#1A1A1A" />
          <path
            d="M24.2 21.8c.8-1 1.3-2.3 1.2-3.6-1.2.1-2.6.8-3.4 1.8-.7.8-1.4 2.2-1.2 3.5 1.3.1 2.6-.7 3.4-1.7z"
            fill="#FFFFFF"
          />
          <path
            d="M27.6 31.1c0-2.5 2-3.7 2.1-3.8-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.2 1-4.1 2.5-1.8 3-.5 7.5 1.2 9.9.9 1.2 1.9 2.5 3.2 2.5 1.3-.1 1.8-.8 3.3-.8 1.5 0 2 .8 3.3.8 1.4 0 2.3-1.2 3.1-2.4 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.8-1.1-2.8-3.8z"
            fill="#FFFFFF"
          />
          <text
            x="43"
            y="38"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="14"
            fontWeight="700"
            fontFamily="system-ui, sans-serif"
          >
            tv+
          </text>
        </svg>
      );
    case 'max':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="maxGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#00178F" />
              <stop offset="100%" stopColor="#0044FF" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="14" fill="url(#maxGrad)" />
          <text
            x="32"
            y="38"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="20"
            fontWeight="900"
            fontFamily="system-ui, sans-serif"
            letterSpacing="-0.8"
          >
            max
          </text>
          <circle cx="33.5" cy="33.5" r="2.2" fill="#002BE7" />
        </svg>
      );
    case 'paramount-plus':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="paraGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0038A8" />
              <stop offset="100%" stopColor="#0064FF" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="14" fill="url(#paraGrad)" />
          <path d="M16 44L32 20l16 24H16z" fill="#FFFFFF" opacity="0.95" />
          <path d="M24 44l8-13 8 13H24z" fill="#0038A8" opacity="0.45" />
          <circle cx="32" cy="12" r="1.6" fill="#FFFFFF" />
          <circle cx="23" cy="14" r="1.5" fill="#FFFFFF" />
          <circle cx="41" cy="14" r="1.5" fill="#FFFFFF" />
          <circle cx="16" cy="20" r="1.4" fill="#FFFFFF" />
          <circle cx="48" cy="20" r="1.4" fill="#FFFFFF" />
          <circle cx="12" cy="28" r="1.3" fill="#FFFFFF" />
          <circle cx="52" cy="28" r="1.3" fill="#FFFFFF" />
          <path d="M47 41v8M43 45h8" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'hulu':
    default:
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="#041E15" />
          <text
            x="32"
            y="38"
            textAnchor="middle"
            fill="#1CE783"
            fontSize="19"
            fontWeight="900"
            fontFamily="system-ui, sans-serif"
            letterSpacing="-0.6"
          >
            hulu
          </text>
        </svg>
      );
  }
}

export function PlatformLogo({ platform, logoPath, size = 'md' }: PlatformLogoProps) {
  const [imgError, setImgError] = useState(false);
  const logoUrl = logoPath ? getTmdbPosterUrl(logoPath, 'w185') : '';

  useEffect(() => {
    setImgError(false);
  }, [logoUrl]);

  const sizeClass =
    size === 'tile'
      ? 'w-14 h-14 sm:w-16 sm:h-16 rounded-2xl'
      : size === 'lg'
        ? 'w-12 h-12 rounded-xl'
        : size === 'sm'
          ? 'w-7 h-7 rounded-lg'
          : 'w-10 h-10 rounded-xl';

  if (logoUrl && !imgError) {
    return (
      <div
        className={`${sizeClass} overflow-hidden shrink-0 bg-[#141414] border border-[#FFFFFF]/15 shadow-md`}
      >
        <img
          src={logoUrl}
          alt={platform.name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} overflow-hidden shrink-0 border border-[#FFFFFF]/15 shadow-md`}
    >
      <PlatformSvgMark platformId={platform.id} />
    </div>
  );
}
