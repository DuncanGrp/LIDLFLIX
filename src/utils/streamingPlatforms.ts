export type WatchRegionCode = 'GB' | 'US' | 'CA' | 'AU' | 'DE' | 'FR';

export interface WatchRegionOption {
  code: WatchRegionCode;
  label: string;
  shortLabel: string;
}

export const WATCH_REGIONS: WatchRegionOption[] = [
  { code: 'GB', label: 'United Kingdom (UK)', shortLabel: 'UK' },
  { code: 'US', label: 'United States (US)', shortLabel: 'US' },
  { code: 'CA', label: 'Canada (CA)', shortLabel: 'CA' },
  { code: 'AU', label: 'Australia (AU)', shortLabel: 'AU' },
  { code: 'DE', label: 'Germany (DE)', shortLabel: 'DE' },
  { code: 'FR', label: 'France (FR)', shortLabel: 'FR' },
];

export interface StreamingPlatformDef {
  id: string;
  name: string;
  shortMark: string;
  tmdbProviderIds: string;
  excludeProviderIds: string;
  tmdbNetworkIds: string;
  primaryTmdbId: number;
  tagline: string;
  brandColor: string;
  availableRegions: WatchRegionCode[];
  fallbackRegion?: WatchRegionCode;
}

export const STREAMING_PLATFORMS: StreamingPlatformDef[] = [
  {
    id: 'netflix',
    name: 'Netflix',
    shortMark: 'N',
    tmdbProviderIds: '8',
    excludeProviderIds: '337|9|350|1899|531|15',
    tmdbNetworkIds: '213',
    primaryTmdbId: 8,
    tagline: 'Original films, global series & documentaries',
    brandColor: '#E50914',
    availableRegions: ['GB', 'US', 'CA', 'AU', 'DE', 'FR'],
  },
  {
    id: 'disney-plus',
    name: 'Disney+',
    shortMark: 'D+',
    tmdbProviderIds: '337',
    excludeProviderIds: '8|9|350|1899|531|15',
    tmdbNetworkIds: '2739',
    primaryTmdbId: 337,
    tagline: 'Disney, Pixar, Marvel, Star Wars & National Geographic',
    brandColor: '#113CCF',
    availableRegions: ['GB', 'US', 'CA', 'AU', 'DE', 'FR'],
  },
  {
    id: 'prime-video',
    name: 'Amazon Prime Video',
    shortMark: 'prime',
    tmdbProviderIds: '9',
    excludeProviderIds: '8|337|350|1899|531|15',
    tmdbNetworkIds: '1024',
    primaryTmdbId: 9,
    tagline: 'Amazon Originals, blockbusters & acclaimed series',
    brandColor: '#00A8E1',
    availableRegions: ['GB', 'US', 'CA', 'AU', 'DE', 'FR'],
  },
  {
    id: 'apple-tv',
    name: 'Apple TV+',
    shortMark: 'tv+',
    tmdbProviderIds: '350',
    excludeProviderIds: '8|337|9|1899|531|15',
    tmdbNetworkIds: '2552',
    primaryTmdbId: 350,
    tagline: 'Apple Originals & prestige cinema',
    brandColor: '#E2E8F0',
    availableRegions: ['GB', 'US', 'CA', 'AU', 'DE', 'FR'],
  },
  {
    id: 'max',
    name: 'Max (HBO)',
    shortMark: 'MAX',
    tmdbProviderIds: '1899',
    excludeProviderIds: '8|337|9|350|531|15',
    tmdbNetworkIds: '49|3186',
    primaryTmdbId: 1899,
    tagline: 'HBO Originals, Warner Bros. films & DC',
    brandColor: '#002BE7',
    availableRegions: ['US'],
    fallbackRegion: 'US',
  },
  {
    id: 'paramount-plus',
    name: 'Paramount+',
    shortMark: 'P+',
    tmdbProviderIds: '531',
    excludeProviderIds: '8|337|9|350|1899|15',
    tmdbNetworkIds: '4330',
    primaryTmdbId: 531,
    tagline: 'Paramount Pictures, Showtime & CBS hits',
    brandColor: '#0064FF',
    availableRegions: ['GB', 'US', 'CA', 'AU', 'DE', 'FR'],
  },
  {
    id: 'hulu',
    name: 'Hulu',
    shortMark: 'hulu',
    tmdbProviderIds: '15',
    excludeProviderIds: '8|337|9|350|1899|531',
    tmdbNetworkIds: '453',
    primaryTmdbId: 15,
    tagline: 'Hulu Originals, FX series & next-day TV',
    brandColor: '#1CE783',
    availableRegions: ['US'],
    fallbackRegion: 'US',
  },
];

const REGION_STORAGE_KEY = 'lidlflix_watch_region';

export function readPreferredWatchRegion(): WatchRegionCode {
  try {
    const raw = window.localStorage.getItem(REGION_STORAGE_KEY)?.toUpperCase();
    if (WATCH_REGIONS.some((r) => r.code === raw)) {
      return raw as WatchRegionCode;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'GB';
}

export function writePreferredWatchRegion(region: WatchRegionCode): void {
  try {
    window.localStorage.setItem(REGION_STORAGE_KEY, region);
  } catch {
    // Ignore storage quota errors
  }
}

export function getStreamingPlatformById(id?: string): StreamingPlatformDef {
  return STREAMING_PLATFORMS.find((p) => p.id === id) || STREAMING_PLATFORMS[0];
}

export function resolveEffectiveRegion(
  platform: StreamingPlatformDef,
  selectedRegion: WatchRegionCode
): { effectiveRegion: WatchRegionCode; usedFallback: boolean } {
  if (platform.availableRegions.includes(selectedRegion)) {
    return { effectiveRegion: selectedRegion, usedFallback: false };
  }
  return {
    effectiveRegion: platform.fallbackRegion || 'US',
    usedFallback: true,
  };
}
