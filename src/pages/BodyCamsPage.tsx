import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { BodyCamCard } from '../components/BodyCamCard';
import { useBodyCams } from '../context/BodyCamsContext';
import type { BodyCamRegion } from '../types/bodycam';
import { loadYouTubeIframeApi } from '../utils/youtubeIframeApi';

interface BodyCamsPageProps {
  onSelectVideo: (videoId: string) => void;
}

export function BodyCamsPage({ onSelectVideo }: BodyCamsPageProps) {
  useEffect(() => {
    void loadYouTubeIframeApi().catch(() => {
      // Ignore preload errors; watch page handles fallback gracefully
    });
  }, []);
  const {
    videos,
    channels,
    loading,
    refreshing,
    error,
    failedChannels,
    stale,
    refreshFeed,
  } = useBodyCams();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<'all' | BodyCamRegion>('all');
  const [selectedChannel, setSelectedChannel] = useState('all');
  const [selectedAgency, setSelectedAgency] = useState('all');
  const [selectedCity, setSelectedCity] = useState('all');
  const [selectedIncidentType, setSelectedIncidentType] = useState('all');
  const [sortOrder, setSortOrder] = useState<'latest' | 'oldest'>('latest');

  const enabledChannels = useMemo(
    () => channels.filter((c) => c.enabled),
    [channels]
  );

  const regionCounts = useMemo(() => {
    let us = 0;
    let uk = 0;
    for (const v of videos) {
      if (v.region === 'UK') uk += 1;
      else us += 1;
    }
    return { all: videos.length, US: us, UK: uk };
  }, [videos]);

  const regionVideos = useMemo(
    () =>
      selectedRegion === 'all'
        ? videos
        : videos.filter((v) => (v.region || 'US') === selectedRegion),
    [videos, selectedRegion]
  );

  const visibleChannels = useMemo(
    () =>
      selectedRegion === 'all'
        ? enabledChannels
        : enabledChannels.filter((c) => (c.region || 'US') === selectedRegion),
    [enabledChannels, selectedRegion]
  );

  const availableAgencies = useMemo(() => {
    const set = new Set<string>();
    for (const v of regionVideos) {
      if (v.agency && v.agency !== 'Unspecified Agency') set.add(v.agency);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [regionVideos]);

  const availableCities = useMemo(() => {
    const set = new Set<string>();
    for (const v of regionVideos) {
      if (v.city && v.city !== 'United States' && v.city !== 'United Kingdom') {
        set.add(v.city);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [regionVideos]);

  const availableIncidentTypes = useMemo(() => {
    const set = new Set<string>();
    for (const v of regionVideos) {
      if (v.incidentType) set.add(v.incidentType);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [regionVideos]);

  const handleRegionChange = (region: 'all' | BodyCamRegion) => {
    setSelectedRegion(region);
    setSelectedChannel('all');
    setSelectedAgency('all');
    setSelectedCity('all');
    setSelectedIncidentType('all');
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedRegion !== 'all' ||
    selectedChannel !== 'all' ||
    selectedAgency !== 'all' ||
    selectedCity !== 'all' ||
    selectedIncidentType !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedRegion('all');
    setSelectedChannel('all');
    setSelectedAgency('all');
    setSelectedCity('all');
    setSelectedIncidentType('all');
  };

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = regionVideos.filter((v) => {
      if (selectedChannel !== 'all' && v.channelId !== selectedChannel) return false;
      if (selectedAgency !== 'all' && v.agency !== selectedAgency) return false;
      if (selectedCity !== 'all' && v.city !== selectedCity) return false;
      if (selectedIncidentType !== 'all' && v.incidentType !== selectedIncidentType) {
        return false;
      }
      if (q) {
        const haystack = `${v.title} ${v.agency} ${v.city} ${v.region || 'US'} ${v.incidentType} ${v.channelName} ${v.description}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) =>
      sortOrder === 'latest'
        ? b.publishedAtMs - a.publishedAtMs
        : a.publishedAtMs - b.publishedAtMs
    );
  }, [
    regionVideos,
    searchQuery,
    selectedChannel,
    selectedAgency,
    selectedCity,
    selectedIncidentType,
    sortOrder,
  ]);

  const warningCount = useMemo(
    () => filteredVideos.filter((v) => v.discretionRequired).length,
    [filteredVideos]
  );

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#FFFFFF]/10 pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-mono text-[#FFFFFF] tracking-wide">
            US &amp; UK Public Law Enforcement Feeds
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#FFFFFF] flex items-center gap-3 [text-wrap:balance]">
            <ShieldAlert className="w-7 h-7 sm:w-8 sm:h-8 text-[#FFFFFF] shrink-0" aria-hidden="true" />
            <span>Police Body Cams</span>
          </h1>
          <p className="text-sm text-[#B3B3B3] leading-relaxed">
            Auto-updated from US body camera channels and UK police shows including Police Interceptors, Traffic Cops, and Road Wars. Sensitive clips display a viewer discretion prompt before playback.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshFeed(true)}
          disabled={loading || refreshing}
          className="self-start sm:self-auto px-4 py-2 rounded-xl glass-control hover:!border-[#FFFFFF] text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-[#FFFFFF] ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{refreshing ? 'Refreshing...' : 'Refresh Feed'}</span>
        </button>
      </section>

      {/* Filter Bar */}
      <section className="glass-surface rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search */}
          <div className="md:col-span-4 relative">
            <Search
              className="w-4 h-4 text-[#B3B3B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, agency, or city..."
              aria-label="Search body cam videos"
              className="w-full pl-10 pr-9 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="w-7 h-7 rounded-lg text-[#B3B3B3] hover:text-[#FFFFFF] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Agency Filter */}
          <div className="md:col-span-2">
            <label className="sr-only" htmlFor="bodycam-agency-filter">
              Filter by Agency
            </label>
            <select
              id="bodycam-agency-filter"
              value={selectedAgency}
              onChange={(e) => setSelectedAgency(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF] focus:outline-none text-xs sm:text-sm text-[#FFFFFF] cursor-pointer"
            >
              <option value="all">All Agencies</option>
              {availableAgencies.map((agency) => (
                <option key={agency} value={agency}>
                  {agency}
                </option>
              ))}
            </select>
          </div>

          {/* City Filter */}
          <div className="md:col-span-2">
            <label className="sr-only" htmlFor="bodycam-city-filter">
              Filter by City
            </label>
            <select
              id="bodycam-city-filter"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF] focus:outline-none text-xs sm:text-sm text-[#FFFFFF] cursor-pointer"
            >
              <option value="all">All Locations</option>
              {availableCities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          {/* Incident Type Filter */}
          <div className="md:col-span-2">
            <label className="sr-only" htmlFor="bodycam-incident-filter">
              Filter by Incident Type
            </label>
            <select
              id="bodycam-incident-filter"
              value={selectedIncidentType}
              onChange={(e) => setSelectedIncidentType(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF] focus:outline-none text-xs sm:text-sm text-[#FFFFFF] cursor-pointer"
            >
              <option value="all">All Incidents</option>
              {availableIncidentTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {/* Sort */}
          <div className="md:col-span-2">
            <label className="sr-only" htmlFor="bodycam-sort">
              Sort videos
            </label>
            <select
              id="bodycam-sort"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'latest' | 'oldest')}
              className="w-full px-3 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF] focus:outline-none text-xs sm:text-sm text-[#FFFFFF] cursor-pointer"
            >
              <option value="latest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </div>

        {/* Region Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#FFFFFF]/10">
          {(
            [
              { id: 'all', label: 'All Regions', count: regionCounts.all },
              { id: 'US', label: 'US Police', count: regionCounts.US },
              { id: 'UK', label: 'UK Police', count: regionCounts.UK },
            ] as const
          ).map((tab) => {
            const active = selectedRegion === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleRegionChange(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                  active
                    ? 'glass-gold'
                    : 'text-[#D2D2D2] hover:text-[#FFFFFF] bg-[#FFFFFF]/[0.04] hover:bg-[#FFFFFF]/[0.08]'
                }`}
              >
                {tab.label}
                {videos.length > 0 ? ` · ${tab.count}` : ''}
              </button>
            );
          })}
        </div>

        {/* Channel Switcher & Summary Count */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#FFFFFF]/10">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedChannel('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                selectedChannel === 'all'
                  ? 'glass-cobalt text-[#141414]'
                  : 'text-[#B3B3B3] hover:text-[#FFFFFF] bg-[#FFFFFF]/[0.04] hover:bg-[#FFFFFF]/[0.08]'
              }`}
            >
              {selectedRegion === 'all' ? 'All Channels' : `All ${selectedRegion} Channels`}
            </button>
            {visibleChannels.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedChannel(ch.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selectedChannel === ch.id
                    ? 'glass-cobalt text-[#141414]'
                    : 'text-[#B3B3B3] hover:text-[#FFFFFF] bg-[#FFFFFF]/[0.04] hover:bg-[#FFFFFF]/[0.08]'
                }`}
              >
                {ch.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-[#B3B3B3] tabular-nums">
            <span>
              <strong className="text-[#FFFFFF] font-semibold">{filteredVideos.length}</strong>{' '}
              {filteredVideos.length === 1 ? 'video' : 'videos'}
            </span>
            {warningCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#FDE68A]">
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                  <span>{warningCount} discretion flagged</span>
                </span>
              </>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-[#FFFFFF] hover:underline font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Clear Filters</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Feed warnings / errors */}
      {(stale || failedChannels.length > 0) && !error && (
        <div
          role="status"
          className="glass-control rounded-xl px-4 py-2.5 text-xs text-[#FDE68A] flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {stale
              ? 'Showing cached clips while YouTube feeds reconnect.'
              : `${failedChannels.length} channel ${failedChannels.length === 1 ? 'feed' : 'feeds'} could not be reached just now; showing available clips.`}
          </span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="glass-surface rounded-2xl p-6 text-center space-y-3 border-[#E61E2A]/40"
        >
          <AlertTriangle className="w-6 h-6 text-[#FCA5A5] mx-auto" aria-hidden="true" />
          <p className="text-sm text-[#FFFFFF] font-semibold">{error}</p>
          <button
            type="button"
            onClick={() => void refreshFeed(true)}
            className="px-4 py-2 rounded-xl glass-gold text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Try Again</span>
          </button>
        </div>
      )}

      {/* Grid */}
      {loading && videos.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="space-y-2.5">
              <div className="aspect-video w-full rounded-2xl bg-[#FFFFFF]/5 animate-pulse" />
              <div className="h-4 w-5/6 rounded bg-[#FFFFFF]/5 animate-pulse" />
              <div className="h-3 w-3/5 rounded bg-[#FFFFFF]/5 animate-pulse" />
            </div>
          ))}
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="glass-surface rounded-2xl p-10 text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-[#B3B3B3] mx-auto" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-[#FFFFFF]">No matching videos</h2>
          <p className="text-sm text-[#B3B3B3] max-w-md mx-auto">
            {hasActiveFilters
              ? 'Try clearing one of your agency, city, or incident-type filters to see more footage.'
              : 'No public body cam videos are currently available from the enabled channels.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="px-4 py-2 rounded-xl glass-gold text-xs font-bold cursor-pointer"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredVideos.map((video, idx) => (
            <BodyCamCard
              key={video.videoId}
              video={video}
              index={idx}
              onSelect={onSelectVideo}
            />
          ))}
        </div>
      )}
    </div>
  );
}
