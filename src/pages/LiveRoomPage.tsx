import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Clock,
  Film,
  Info,
  ListVideo,
  Play,
  Radio,
  RefreshCw,
  ShieldAlert,
  Tv,
} from 'lucide-react';
import { LiveChannelGuide } from '../components/LiveChannelGuide';
import { LivePoliceChannelPlayer } from '../components/LivePoliceChannelPlayer';
import { useBodyCams } from '../context/BodyCamsContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { getTmdbBackdropUrl, getTmdbPosterUrl } from '../services/tmdb';
import type { LiveChannel, LiveChannelItem } from '../types/admin';
import type { MediaKind } from '../types/tmdb';
import {
  filterBodyCamVideosForLive,
  formatRuntimeMinutes,
  getLiveChannelItemDurationMinutes,
  getLiveChannelStatus,
  getLiveChannelTotalDurationMinutes,
  pickDefaultLiveChannel,
  resolveLiveChannelPlayback,
} from '../utils/liveChannels';
import {
  formatCountdownClock,
  formatElapsedSeconds,
  getLiveElapsedSeconds,
  splitCountdown,
} from '../utils/liveRoom';
import { formatGmtDateTime, formatGmtTime } from '../utils/ukFormat';
import { CustomWatchPage } from './CustomWatchPage';
import { WatchPage } from './WatchPage';

interface LiveRoomPageProps {
  onBack: () => void;
  onOpenDetails: (mediaType: MediaKind, tmdbId: number) => void;
}

function itemMetaLabel(item: LiveChannelItem): string {
  const base = item.mediaType === 'tv' ? `TV · S${item.seasonNumber} E${item.episodeNumber}` : 'Movie';
  const year = item.year ? ` · ${item.year}` : '';
  return `${base}${year} · ${getLiveChannelItemDurationMinutes(item)} min`;
}

function LivePlaylistStrip({
  channel,
  activeItemId,
  elapsedInActiveSeconds,
}: {
  channel: LiveChannel;
  activeItemId: string;
  elapsedInActiveSeconds: number;
}) {
  if (channel.items.length === 0) return null;
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-[#B3B3B3]">
          <ListVideo className="w-3.5 h-3.5" aria-hidden="true" />
          Playlist · {channel.items.length} title{channel.items.length === 1 ? '' : 's'} ·{' '}
          {formatRuntimeMinutes(getLiveChannelTotalDurationMinutes(channel))} loop
        </p>
        <p className="text-[11px] font-mono text-[#808080]">
          {channel.kind === 'alwaysOn'
            ? 'Plays back-to-back 24/7'
            : 'Plays back-to-back in sync for everyone'}
        </p>
      </div>
      <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
        {channel.items.map((item, index) => {
          const active = item.id === activeItemId;
          const poster = getTmdbPosterUrl(item.posterUrl || item.backdropUrl, 'w185');
          const durationSeconds = getLiveChannelItemDurationMinutes(item) * 60;
          const progressPct = active
            ? Math.max(0, Math.min(100, (elapsedInActiveSeconds / durationSeconds) * 100))
            : 0;
          return (
            <div
              key={item.id}
              className={`relative shrink-0 w-[210px] rounded-xl border p-2.5 flex items-center gap-2.5 transition-colors ${
                active
                  ? 'border-[#E61E2A]/60 bg-[#E61E2A]/[0.08]'
                  : 'border-[#FFFFFF]/10 glass-control'
              }`}
            >
              {poster ? (
                <img
                  src={poster}
                  alt=""
                  loading="lazy"
                  className="w-11 h-16 object-cover rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-black/40"
                />
              ) : (
                <span className="w-11 h-16 rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-[#FFFFFF]/[0.05] flex items-center justify-center">
                  {item.mediaType === 'tv' ? (
                    <Tv className="w-4 h-4 text-[#808080]" aria-hidden="true" />
                  ) : (
                    <Film className="w-4 h-4 text-[#808080]" aria-hidden="true" />
                  )}
                </span>
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#808080] flex items-center gap-1.5">
                  {active ? (
                    <span className="inline-flex items-center gap-1.5 text-[#FCA5A5] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E61E2A] animate-pulse" />
                      On Now
                    </span>
                  ) : (
                    <span>Up Next #{index + 1}</span>
                  )}
                </p>
                <p className="text-xs font-semibold text-[#FFFFFF] truncate">{item.title}</p>
                <p className="text-[10px] font-mono text-[#B3B3B3] tabular-nums truncate">
                  {itemMetaLabel(item)}
                </p>
              </div>
              {active && (
                <span
                  className="absolute left-2 right-2 bottom-1 h-0.5 rounded-full bg-[#FFFFFF]/15 overflow-hidden"
                  aria-hidden="true"
                >
                  <span
                    className="block h-full bg-[#E61E2A] rounded-full transition-[width] duration-1000"
                    style={{ width: `${progressPct}%` }}
                  />
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LiveRoomPage({ onBack, onOpenDetails }: LiveRoomPageProps) {
  const { liveRoomLoaded, liveChannels, liveChannelsLoaded } = useSiteConfig();
  const {
    videos: bodyCamVideos,
    loading: bodyCamLoading,
    error: bodyCamError,
    refreshFeed: refreshBodyCamFeed,
  } = useBodyCams();
  const [now, setNow] = useState(() => Date.now());
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  const enabledChannels = useMemo(
    () => liveChannels.filter((c) => c.enabled),
    [liveChannels]
  );

  const selectedChannel = useMemo<LiveChannel | null>(() => {
    if (selectedChannelId) {
      const chosen = enabledChannels.find((c) => c.id === selectedChannelId);
      if (chosen) return chosen;
    }
    return pickDefaultLiveChannel(liveChannels, now);
  }, [enabledChannels, liveChannels, now, selectedChannelId]);

  const policeVideos = useMemo(
    () => filterBodyCamVideosForLive(bodyCamVideos, selectedChannel?.bodyCamFilter),
    [bodyCamVideos, selectedChannel]
  );

  if (!liveChannelsLoaded || !liveRoomLoaded) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-10 space-y-6">
        <div className="aspect-[21/9] rounded-3xl glass-surface animate-pulse" />
      </div>
    );
  }

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-1 min-w-0">
        <p className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-[#F6D365]">
          <Radio className="w-3.5 h-3.5" aria-hidden="true" />
          LIDLFLIX Live
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#FFFFFF] tracking-tight">
          Live Channels
        </h1>
        <p className="text-xs sm:text-sm text-[#B3B3B3] leading-relaxed max-w-2xl">
          Tune into always-on 24/7 rooms or join scheduled movie nights where every title plays
          back-to-back in sync for everyone.
        </p>
      </div>
      <button
        type="button"
        onClick={onBack}
        className="px-4 py-2 rounded-xl glass-control hover:!border-[#FFFFFF]/70 text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
      >
        <ArrowLeft className="w-4 h-4 text-[#FFFFFF]" aria-hidden="true" />
        <span>Back to Home</span>
      </button>
    </div>
  );

  const guide = (
    <LiveChannelGuide
      channels={enabledChannels}
      selectedChannelId={selectedChannel?.id ?? null}
      now={now}
      onSelect={setSelectedChannelId}
    />
  );

  if (!selectedChannel) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-6 pb-20 space-y-6">
        {header}
        {guide}
        <div className="max-w-xl mx-auto glass-elevated rounded-3xl p-8 sm:p-10 text-center space-y-5 border border-[#FFFFFF]/12 mt-6">
          <div className="w-14 h-14 rounded-2xl glass-control mx-auto flex items-center justify-center">
            <Tv className="w-7 h-7 text-[#D2D2D2]" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-[#FFFFFF]">
              No live channels on air right now
            </h2>
            <p className="text-sm text-[#D2D2D2] leading-relaxed">
              An admin has not switched a live channel on yet. Check back soon.
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Built-in 24/7 police channels ---------- */
  if (selectedChannel.isDefault || selectedChannel.bodyCamFilter) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-6 pb-20 space-y-6">
        {header}
        {guide}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-[#FCA5A5]">
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                24/7 Police Channel
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FFFFFF] tracking-tight truncate">
                {selectedChannel.name}
              </h2>
              {selectedChannel.tagline && (
                <p className="text-xs sm:text-sm text-[#B3B3B3] leading-relaxed max-w-2xl">
                  {selectedChannel.tagline}
                </p>
              )}
            </div>
          </div>

          {policeVideos.length === 0 && bodyCamLoading ? (
            <div className="aspect-video w-full rounded-2xl glass-surface flex flex-col items-center justify-center gap-3">
              <span className="w-10 h-10 rounded-full border-2 border-[#FFFFFF] border-t-transparent animate-spin" />
              <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#D2D2D2]">
                Loading police channels…
              </p>
            </div>
          ) : policeVideos.length === 0 ? (
            <div className="glass-elevated rounded-3xl p-8 sm:p-10 text-center space-y-4 border border-[#FFFFFF]/12">
              <ShieldAlert className="w-8 h-8 text-[#F6D365] mx-auto" aria-hidden="true" />
              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-bold text-[#FFFFFF]">
                  Police feed unavailable right now
                </h3>
                <p className="text-sm text-[#D2D2D2] max-w-md mx-auto leading-relaxed">
                  {bodyCamError ||
                    'The public police body cam feed could not be loaded. Try refreshing in a moment.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void refreshBodyCamFeed(true)}
                className="px-5 py-2.5 rounded-xl glass-gold text-sm font-bold inline-flex items-center gap-2 cursor-pointer mx-auto"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Refresh Feed</span>
              </button>
            </div>
          ) : (
            <LivePoliceChannelPlayer
              key={selectedChannel.id}
              channel={selectedChannel}
              videos={policeVideos}
            />
          )}
        </div>
      </div>
    );
  }

  /* ---------- Scheduled & custom 24/7 playlist channels ---------- */
  const status = getLiveChannelStatus(selectedChannel, now);
  const playback = resolveLiveChannelPlayback(selectedChannel, now);
  const firstItem = selectedChannel.items[0];
  const firstBackdrop = getTmdbBackdropUrl(
    firstItem?.backdropUrl || firstItem?.posterUrl,
    'w1280'
  );
  const firstPoster = getTmdbPosterUrl(firstItem?.posterUrl, 'w500');
  const canOpenFirstDetails = Boolean(
    firstItem && firstItem.source === 'catalog' && firstItem.tmdbId >= 1
  );

  if (status === 'live' && playback) {
    const activeItem = playback.item;
    const livePlayback = {
      startsAtMs: playback.itemStartsAtMs,
      endsAtMs: playback.itemEndsAtMs,
    };
    const playerKey = `${selectedChannel.id}_${activeItem.id}_${playback.itemStartsAtMs}`;
    const elapsedSeconds = getLiveElapsedSeconds(playback.itemStartsAtMs, now);
    const isAlwaysOn = selectedChannel.kind === 'alwaysOn';

    return (
      <div className="space-y-5 pb-20">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 pt-6 space-y-6">
          {header}
          {guide}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#E61E2A]/15 border border-[#E61E2A]/55 text-[#FFFFFF] text-[11px] font-mono font-bold uppercase tracking-[0.16em]">
                <span className="relative flex w-2 h-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-[#E61E2A] opacity-70 animate-ping" />
                  <span className="relative inline-flex rounded-full w-2 h-2 bg-[#E61E2A]" />
                </span>
                {isAlwaysOn ? '24/7 Live' : 'Live Now'}
              </span>
              <span className="font-display text-base sm:text-lg font-bold text-[#FFFFFF] truncate max-w-[50vw]">
                {selectedChannel.name}
              </span>
              <span className="text-[11px] font-mono text-[#B3B3B3] tabular-nums">
                {activeItem.title} · {formatElapsedSeconds(elapsedSeconds)} in · started{' '}
                {formatGmtTime(playback.itemStartsAtMs, true)}
              </span>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2 rounded-xl glass-control hover:!border-[#FFFFFF]/70 text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-[#FFFFFF]" aria-hidden="true" />
              <span>Leave Live Room</span>
            </button>
          </div>
        </div>

        {activeItem.source === 'custom' ? (
          <CustomWatchPage
            key={playerKey}
            customId={activeItem.customId}
            livePlayback={livePlayback}
            onBack={onBack}
          />
        ) : (
          <WatchPage
            key={playerKey}
            mediaType={activeItem.mediaType}
            tmdbId={activeItem.tmdbId}
            season={activeItem.mediaType === 'tv' ? activeItem.seasonNumber || 1 : undefined}
            episode={activeItem.mediaType === 'tv' ? activeItem.episodeNumber || 1 : undefined}
            livePlayback={livePlayback}
            onReturnToDetails={onOpenDetails}
            onSelectDetails={onOpenDetails}
            onChangeWatchTarget={(kind, id) => onOpenDetails(kind, id)}
          />
        )}

        <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 space-y-3">
          {selectedChannel.tagline && (
            <p className="text-xs sm:text-sm text-[#B3B3B3] leading-relaxed max-w-3xl">
              {selectedChannel.tagline}
            </p>
          )}
          <LivePlaylistStrip
            channel={selectedChannel}
            activeItemId={activeItem.id}
            elapsedInActiveSeconds={playback.elapsedInItemSeconds}
          />
          {selectedChannel.endsAtMs && selectedChannel.kind === 'scheduled' && (
            <p className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#B3B3B3] tabular-nums">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Channel closes {formatGmtTime(selectedChannel.endsAtMs, true)} ·{' '}
              {formatCountdownClock(Math.max(0, selectedChannel.endsAtMs - now))} remaining
            </p>
          )}
        </div>
      </div>
    );
  }

  if (status === 'scheduled' && firstItem) {
    const remainingMs = Math.max(0, selectedChannel.startsAtMs - now);
    const countdown = splitCountdown(remainingMs);
    const units = [
      ...(countdown.days > 0 ? [{ label: 'Days', value: countdown.days }] : []),
      { label: 'Hours', value: countdown.hours },
      { label: 'Minutes', value: countdown.minutes },
      { label: 'Seconds', value: countdown.seconds },
    ];
    const playlistRuntime = formatRuntimeMinutes(
      getLiveChannelTotalDurationMinutes(selectedChannel)
    );

    return (
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-6 pb-20 space-y-6">
        {header}
        {guide}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 rounded-xl glass-control hover:!border-[#FFFFFF]/70 text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#FFFFFF]" aria-hidden="true" />
            <span>Back to Home</span>
          </button>
          {canOpenFirstDetails && (
            <button
              type="button"
              onClick={() => onOpenDetails(firstItem.mediaType, firstItem.tmdbId)}
              className="px-4 py-2 rounded-xl glass-control hover:!border-[#FFFFFF]/70 text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Info className="w-4 h-4 text-[#FFFFFF]" aria-hidden="true" />
              <span>Movie Details</span>
            </button>
          )}
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-[#FFFFFF]/12 glass-surface shadow-[0_24px_80px_-24px_rgba(0,0,0,0.9)]">
          {firstBackdrop && (
            <img
              src={firstBackdrop}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#0B0B0F] via-[#0B0B0F]/85 to-[#0B0B0F]/35"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0B0B0F] via-transparent to-transparent"
            aria-hidden="true"
          />

          <div className="relative p-6 sm:p-8 lg:p-10 grid gap-8 lg:grid-cols-[200px_1fr] lg:items-start">
            {firstPoster && (
              <img
                src={firstPoster}
                alt={firstItem.title}
                className="hidden lg:block w-full rounded-2xl border border-[#FFFFFF]/15 shadow-2xl"
              />
            )}

            <div className="space-y-5 min-w-0">
              <div className="space-y-2.5">
                <p className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-[#F6D365]">
                  <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                  LIDLFLIX Live · Scheduled Movie Night
                </p>
                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#FFFFFF] leading-tight tracking-[-0.02em]">
                  {selectedChannel.name}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#D2D2D2] tabular-nums">
                  <span>
                    Starts with {firstItem.title}
                    {firstItem.year ? ` (${firstItem.year})` : ''}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5 text-[#FFFFFF]">
                    <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                    Starts {formatGmtDateTime(selectedChannel.startsAtMs)}
                  </span>
                </div>
                {firstItem.overview && (
                  <p className="text-sm sm:text-[15px] text-[#D2D2D2] leading-relaxed max-w-3xl">
                    {firstItem.overview}
                  </p>
                )}
                <p className="text-xs text-[#B3B3B3] leading-relaxed">
                  {selectedChannel.tagline ? `${selectedChannel.tagline} · ` : ''}
                  {selectedChannel.items.length} title
                  {selectedChannel.items.length === 1 ? '' : 's'} playing back-to-back (
                  {playlistRuntime} total playlist).
                </p>
              </div>

              <div className="space-y-3">
                <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#B3B3B3]">
                  Showtime countdown
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl">
                  {units.map((unit) => (
                    <div
                      key={unit.label}
                      className="glass-elevated rounded-2xl px-4 py-4 text-center border border-[#FFFFFF]/12"
                    >
                      <p className="font-display text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tabular-nums leading-none">
                        {String(unit.value).padStart(2, '0')}
                      </p>
                      <p className="mt-2 text-[10px] font-mono uppercase tracking-[0.18em] text-[#B3B3B3]">
                        {unit.label}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-[#B3B3B3] leading-relaxed max-w-xl">
                  Everyone joins the same channel at the same moment. When the countdown hits zero,
                  the playlist starts automatically in sync — no need to refresh.
                </p>
              </div>

              <div className="inline-flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-[#B3B3B3] tabular-nums">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFFFF]/[0.06] border border-[#FFFFFF]/12 text-[#FFFFFF] font-semibold">
                  <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                  {formatCountdownClock(remainingMs)} to showtime
                </span>
                {selectedChannel.endsAtMs && selectedChannel.endsAtMs > selectedChannel.startsAtMs && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFFFF]/[0.06] border border-[#FFFFFF]/12">
                    Ends {formatGmtTime(selectedChannel.endsAtMs, true)}
                  </span>
                )}
              </div>

              {selectedChannel.items.length > 1 && (
                <div className="space-y-2 pt-1">
                  <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#B3B3B3]">
                    Tonight&apos;s lineup
                  </p>
                  <ol className="space-y-1.5 max-w-2xl">
                    {selectedChannel.items.map((item, index) => (
                      <li
                        key={item.id}
                        className="flex items-center gap-3 rounded-xl glass-control border border-[#FFFFFF]/10 px-3 py-2"
                      >
                        <span className="w-6 h-6 rounded-lg bg-[#FFFFFF]/[0.07] text-[#D2D2D2] text-[11px] font-mono font-bold inline-flex items-center justify-center shrink-0 tabular-nums">
                          {index + 1}
                        </span>
                        <span className="text-xs sm:text-sm font-semibold text-[#FFFFFF] truncate flex-1">
                          {item.title}
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-mono text-[#B3B3B3] tabular-nums whitespace-nowrap">
                          {itemMetaLabel(item)}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isEnded = status === 'ended';

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-6 pb-20 space-y-6">
      {header}
      {guide}
      <div className="max-w-xl mx-auto glass-elevated rounded-3xl p-8 sm:p-10 text-center space-y-5 border border-[#FFFFFF]/12 mt-2">
        <div className="w-14 h-14 rounded-2xl glass-control mx-auto flex items-center justify-center">
          {isEnded ? (
            <Film className="w-7 h-7 text-[#F6D365]" aria-hidden="true" />
          ) : (
            <Tv className="w-7 h-7 text-[#D2D2D2]" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-2">
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#B3B3B3]">
            {selectedChannel.name}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFFFFF]">
            {isEnded ? "That's a wrap" : 'This channel is off air'}
          </h2>
          <p className="text-sm text-[#D2D2D2] leading-relaxed">
            {isEnded
              ? `${selectedChannel.name} has finished for now. Check back soon or tune into one of the 24/7 channels above.`
              : 'This live channel is not on air right now. Pick another channel above or check back soon.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onBack}
            className="px-5 py-2.5 rounded-xl glass-gold text-sm font-bold cursor-pointer"
          >
            Back to Home
          </button>
          {isEnded && firstItem && canOpenFirstDetails && (
            <button
              type="button"
              onClick={() => onOpenDetails(firstItem.mediaType, firstItem.tmdbId)}
              className="px-5 py-2.5 rounded-xl glass-control hover:!border-[#FFFFFF]/70 text-sm font-semibold text-[#FFFFFF] cursor-pointer transition-colors"
            >
              View Movie Details
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
