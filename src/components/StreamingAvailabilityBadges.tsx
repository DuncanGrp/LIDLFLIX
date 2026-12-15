import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Globe, Tv } from 'lucide-react';
import {
  getTitleWatchProviders,
  getTmdbPosterUrl,
  TmdbRegionProviders,
  TmdbTitleWatchProviders,
  TmdbWatchProviderEntry,
} from '../services/tmdb';
import { MediaKind } from '../types/tmdb';
import {
  readPreferredWatchRegion,
  WATCH_REGIONS,
  WatchRegionCode,
  writePreferredWatchRegion,
} from '../utils/streamingPlatforms';

interface StreamingAvailabilityBadgesProps {
  mediaType: MediaKind;
  tmdbId: number;
  initialRegion?: WatchRegionCode;
  variant?: 'card' | 'badge-row';
  className?: string;
}

// Clean and deduplicate providers (e.g., merge "Netflix" & "Netflix with Ads" into "Netflix")
function deduplicateProviders(list: TmdbWatchProviderEntry[] = []): TmdbWatchProviderEntry[] {
  const seen = new Set<string>();
  const result: TmdbWatchProviderEntry[] = [];

  for (const item of list) {
    // Normalize names like "Netflix Standard with Ads" -> "Netflix"
    const normalizedName = item.provider_name
      .replace(/\s+(Standard\s+)?with\s+Ads/i, '')
      .replace(/\s+Amazon\s+Channel/i, '')
      .replace(/\s+Apple\s+TV\s+Channel/i, '')
      .trim();

    const key = normalizedName.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push({
        ...item,
        provider_name: normalizedName,
      });
    }
  }

  return result;
}

export function StreamingAvailabilityBadges({
  mediaType,
  tmdbId,
  initialRegion,
  variant = 'card',
  className = '',
}: StreamingAvailabilityBadgesProps) {
  const [data, setData] = useState<TmdbTitleWatchProviders | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeRegion, setActiveRegion] = useState<WatchRegionCode>(
    () => initialRegion || readPreferredWatchRegion()
  );
  const [failedLogos, setFailedLogos] = useState<Record<number, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    getTitleWatchProviders(mediaType, tmdbId)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mediaType, tmdbId]);

  const handleSelectRegion = (code: WatchRegionCode) => {
    setActiveRegion(code);
    writePreferredWatchRegion(code);
  };

  const regionData: TmdbRegionProviders | undefined = data?.results?.[activeRegion];

  const flatrate = useMemo(
    () => deduplicateProviders(regionData?.flatrate || []),
    [regionData?.flatrate]
  );
  const free = useMemo(
    () => deduplicateProviders([...(regionData?.free || []), ...(regionData?.ads || [])]),
    [regionData?.ads, regionData?.free]
  );
  const rentBuy = useMemo(
    () => deduplicateProviders([...(regionData?.buy || []), ...(regionData?.rent || [])]),
    [regionData?.buy, regionData?.rent]
  );

  const totalProviders = flatrate.length + free.length + rentBuy.length;
  const justWatchLink = regionData?.link;

  const currentRegionLabel =
    WATCH_REGIONS.find((r) => r.code === activeRegion)?.shortLabel || activeRegion;

  // Compact 1-line badge strip variant (e.g. for cards or summaries)
  if (variant === 'badge-row') {
    if (loading) {
      return (
        <div className={`flex items-center gap-1.5 animate-pulse ${className}`}>
          <div className="w-5 h-5 rounded bg-white/10" />
          <div className="w-5 h-5 rounded bg-white/10" />
          <div className="w-16 h-3 rounded bg-white/10" />
        </div>
      );
    }

    const highlightProviders = [...flatrate, ...free].slice(0, 4);

    if (highlightProviders.length === 0) {
      return null;
    }

    return (
      <div className={`flex items-center gap-1.5 overflow-hidden ${className}`}>
        {highlightProviders.map((prov) => {
          const logo = prov.logo_path ? getTmdbPosterUrl(prov.logo_path, 'w185') : '';
          const failed = failedLogos[prov.provider_id];

          return (
            <div
              key={prov.provider_id}
              className="w-5 h-5 rounded overflow-hidden bg-[#07090F] border border-white/15 shrink-0"
              title={`${prov.provider_name} (${currentRegionLabel})`}
            >
              {logo && !failed ? (
                <img
                  src={logo}
                  alt={prov.provider_name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedLogos((prev) => ({ ...prev, [prov.provider_id]: true }))
                  }
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[9px] font-bold text-white bg-[#0050AA]">
                  {prov.provider_name.slice(0, 1)}
                </div>
              )}
            </div>
          );
        })}
        <span className="text-[11px] font-mono text-[#94A3B8] tabular-nums whitespace-nowrap">
          {highlightProviders[0]?.provider_name}
          {highlightProviders.length > 1 && ` +${highlightProviders.length - 1}`}
        </span>
      </div>
    );
  }

  // Full detailed card variant for Movie Details, TV Details, Surprise Me, etc.
  return (
    <section
      className={`bg-[#0F1420] border border-white/10 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4 ${className}`}
      aria-label="Streaming availability"
    >
      {/* Top Header Row: Title + Region Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-2">
          <Tv className="w-4 h-4 text-[#FFF000] shrink-0" aria-hidden="true" />
          <h2 className="font-display text-sm sm:text-base font-bold text-white">
            Where to Stream
          </h2>
          <span className="text-xs text-[#94A3B8] hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="text-xs text-[#94A3B8] hidden sm:inline">
            Official Streaming Availability
          </span>
        </div>

        {/* Region Selector Pills */}
        <div className="flex items-center gap-1.5">
          <Globe className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#07090F] border border-white/10">
            {WATCH_REGIONS.map((r) => {
              const isSelected = r.code === activeRegion;
              return (
                <button
                  key={r.code}
                  type="button"
                  onClick={() => handleSelectRegion(r.code)}
                  aria-pressed={isSelected}
                  className={`px-2 py-1 rounded text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#0050AA] text-white shadow-sm'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                  title={`View streaming availability in ${r.label}`}
                >
                  {r.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="space-y-3 py-2">
          <div className="h-4 w-32 bg-white/10 rounded animate-pulse" />
          <div className="flex gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white/10 animate-pulse" />
            <div className="w-10 h-10 rounded-xl bg-white/10 animate-pulse" />
            <div className="w-10 h-10 rounded-xl bg-white/10 animate-pulse" />
          </div>
        </div>
      ) : totalProviders > 0 ? (
        <div className="space-y-4">
          {/* Subscription Streaming Platforms */}
          {flatrate.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono text-[#CBD5E1]">
                <span className="text-[#FFF000] font-semibold">Subscription</span>
                <span aria-hidden="true">·</span>
                <span>Stream with membership</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {flatrate.map((prov) => {
                  const logo = prov.logo_path ? getTmdbPosterUrl(prov.logo_path, 'w185') : '';
                  const failed = failedLogos[prov.provider_id];

                  return (
                    <div
                      key={prov.provider_id}
                      className="px-3 py-2 rounded-xl bg-[#182032] border border-white/15 hover:border-white/30 transition-colors inline-flex items-center gap-2.5 text-xs text-white"
                    >
                      <div className="w-6 h-6 rounded-lg overflow-hidden bg-[#07090F] border border-white/10 shrink-0">
                        {logo && !failed ? (
                          <img
                            src={logo}
                            alt={prov.provider_name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedLogos((prev) => ({ ...prev, [prov.provider_id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-white bg-[#0050AA]">
                            {prov.provider_name.slice(0, 1)}
                          </div>
                        )}
                      </div>
                      <span className="font-semibold whitespace-nowrap">{prov.provider_name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Free with Ads Platforms */}
          {free.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono text-[#CBD5E1]">
                <span className="text-emerald-400 font-semibold">Free to Watch</span>
                <span aria-hidden="true">·</span>
                <span>Ad-supported streaming</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {free.map((prov) => {
                  const logo = prov.logo_path ? getTmdbPosterUrl(prov.logo_path, 'w185') : '';
                  const failed = failedLogos[prov.provider_id];

                  return (
                    <div
                      key={prov.provider_id}
                      className="px-3 py-2 rounded-xl bg-[#182032] border border-white/15 hover:border-white/30 transition-colors inline-flex items-center gap-2.5 text-xs text-white"
                    >
                      <div className="w-6 h-6 rounded-lg overflow-hidden bg-[#07090F] border border-white/10 shrink-0">
                        {logo && !failed ? (
                          <img
                            src={logo}
                            alt={prov.provider_name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedLogos((prev) => ({ ...prev, [prov.provider_id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-white bg-emerald-600">
                            {prov.provider_name.slice(0, 1)}
                          </div>
                        )}
                      </div>
                      <span className="font-semibold whitespace-nowrap">{prov.provider_name}</span>
                      <span className="text-[10px] font-mono uppercase text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-1.5 py-0.5 rounded">
                        Free
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Buy or Rent Platforms */}
          {rentBuy.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono text-[#CBD5E1]">
                <span className="text-[#94A3B8] font-semibold">Rent or Buy</span>
                <span aria-hidden="true">·</span>
                <span>Digital on-demand stores</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {rentBuy.map((prov) => {
                  const logo = prov.logo_path ? getTmdbPosterUrl(prov.logo_path, 'w185') : '';
                  const failed = failedLogos[prov.provider_id];

                  return (
                    <div
                      key={prov.provider_id}
                      className="px-2.5 py-1.5 rounded-lg bg-[#182032]/70 border border-white/10 inline-flex items-center gap-2 text-xs text-[#CBD5E1]"
                      title={prov.provider_name}
                    >
                      <div className="w-5 h-5 rounded overflow-hidden bg-[#07090F] border border-white/10 shrink-0">
                        {logo && !failed ? (
                          <img
                            src={logo}
                            alt={prov.provider_name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedLogos((prev) => ({ ...prev, [prov.provider_id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[9px] font-bold text-white bg-[#1E293B]">
                            {prov.provider_name.slice(0, 1)}
                          </div>
                        )}
                      </div>
                      <span className="truncate max-w-[140px] text-xs">{prov.provider_name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl bg-[#07090F] border border-white/10 p-4 text-xs text-[#CBD5E1] space-y-1">
          <p className="font-semibold text-white">
            Not currently available on major third-party streaming subscription services in {currentRegionLabel}.
          </p>
          <p className="text-[#94A3B8]">
            You can still stream this title directly on Lidlflix using the player above, or toggle to another country region to check global availability.
          </p>
        </div>
      )}

      {/* Footer bar: Lidlflix availability note + JustWatch link */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-xs text-[#94A3B8]">
        <span className="inline-flex items-center gap-1.5 text-[#CBD5E1]">
          <span className="w-2 h-2 rounded-full bg-[#FFF000]" aria-hidden="true" />
          <span>Available on <strong>LIDLFLIX</strong> ad-free with remote player controls</span>
        </span>

        {justWatchLink && (
          <a
            href={justWatchLink}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer text-[11px] font-medium"
          >
            <span>Provided by JustWatch</span>
            <ExternalLink className="w-3 h-3 text-[#FFF000]" aria-hidden="true" />
          </a>
        )}
      </div>
    </section>
  );
}
