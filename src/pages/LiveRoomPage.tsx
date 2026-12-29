import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarClock, Film, Info, Play, Radio, Tv } from 'lucide-react';
import { useSiteConfig } from '../context/SiteConfigContext';
import { getTmdbBackdropUrl, getTmdbPosterUrl } from '../services/tmdb';
import type { MediaKind } from '../types/tmdb';
import {
  formatCountdownClock,
  formatElapsedSeconds,
  getLiveElapsedSeconds,
  getLiveRoomStatus,
  splitCountdown,
} from '../utils/liveRoom';
import { formatGmtDateTime, formatGmtTime } from '../utils/ukFormat';
import { CustomWatchPage } from './CustomWatchPage';
import { WatchPage } from './WatchPage';

interface LiveRoomPageProps {
  onBack: () => void;
  onOpenDetails: (mediaType: MediaKind, tmdbId: number) => void;
}

export function LiveRoomPage({ onBack, onOpenDetails }: LiveRoomPageProps) {
  const { liveRoom, liveRoomLoaded } = useSiteConfig();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  if (!liveRoomLoaded) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-10">
        <div className="aspect-[21/9] rounded-3xl glass-surface animate-pulse" />
      </div>
    );
  }

  const status = getLiveRoomStatus(liveRoom, now);
  const backdropUrl = getTmdbBackdropUrl(liveRoom.backdropUrl || liveRoom.posterUrl, 'w1280');
  const posterUrl = getTmdbPosterUrl(liveRoom.posterUrl, 'w500');
  const canOpenDetails = liveRoom.source === 'catalog' && liveRoom.tmdbId >= 1;

  if (status === 'live') {
    const elapsedSeconds = getLiveElapsedSeconds(liveRoom.startsAtMs, now);
    const playerKey = `${liveRoom.source}_${liveRoom.source === 'custom' ? liveRoom.customId : liveRoom.tmdbId}_${liveRoom.startsAtMs}`;
    return (
      <div>
        <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#E61E2A]/15 border border-[#E61E2A]/55 text-[#FFFFFF] text-[11px] font-mono font-bold uppercase tracking-[0.16em]">
                <span className="relative flex w-2 h-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-[#E61E2A] opacity-70 animate-ping" />
                  <span className="relative inline-flex rounded-full w-2 h-2 bg-[#E61E2A]" />
                </span>
                Live Now
              </span>
              <span className="font-display text-base sm:text-lg font-bold text-[#FFFFFF] truncate max-w-[55vw]">
                {liveRoom.title}
              </span>
              <span className="text-[11px] font-mono text-[#B3B3B3] tabular-nums">
                Started {formatGmtTime(liveRoom.startsAtMs, true)} · {formatElapsedSeconds(elapsedSeconds)} in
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

        {liveRoom.source === 'custom' ? (
          <CustomWatchPage
            key={playerKey}
            customId={liveRoom.customId}
            livePlayback={{ startsAtMs: liveRoom.startsAtMs, endsAtMs: liveRoom.endsAtMs }}
            onBack={onBack}
          />
        ) : (
          <WatchPage
            key={playerKey}
            mediaType={liveRoom.mediaType}
            tmdbId={liveRoom.tmdbId}
            season={liveRoom.mediaType === 'tv' ? 1 : undefined}
            episode={liveRoom.mediaType === 'tv' ? 1 : undefined}
            livePlayback={{ startsAtMs: liveRoom.startsAtMs, endsAtMs: liveRoom.endsAtMs }}
            onReturnToDetails={onOpenDetails}
            onSelectDetails={onOpenDetails}
            onChangeWatchTarget={(kind, id) => onOpenDetails(kind, id)}
          />
        )}
      </div>
    );
  }

  if (status === 'scheduled') {
    const remainingMs = Math.max(0, liveRoom.startsAtMs - now);
    const countdown = splitCountdown(remainingMs);
    const units = [
      ...(countdown.days > 0 ? [{ label: 'Days', value: countdown.days }] : []),
      { label: 'Hours', value: countdown.hours },
      { label: 'Minutes', value: countdown.minutes },
      { label: 'Seconds', value: countdown.seconds },
    ];

    return (
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-6 pb-20 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 rounded-xl glass-control hover:!border-[#FFFFFF]/70 text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#FFFFFF]" aria-hidden="true" />
            <span>Back to Home</span>
          </button>
          {canOpenDetails && (
            <button
              type="button"
              onClick={() => onOpenDetails(liveRoom.mediaType, liveRoom.tmdbId)}
              className="px-4 py-2 rounded-xl glass-control hover:!border-[#FFFFFF]/70 text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Info className="w-4 h-4 text-[#FFFFFF]" aria-hidden="true" />
              <span>Movie Details</span>
            </button>
          )}
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-[#FFFFFF]/12 glass-surface shadow-[0_24px_80px_-24px_rgba(0,0,0,0.9)]">
          {backdropUrl && (
            <img
              src={backdropUrl}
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
            {posterUrl && (
              <img
                src={posterUrl}
                alt={liveRoom.title}
                className="hidden lg:block w-full rounded-2xl border border-[#FFFFFF]/15 shadow-2xl"
              />
            )}

            <div className="space-y-5 min-w-0">
              <div className="space-y-2.5">
                <p className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-[#F6D365]">
                  <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                  LIDLFLIX Live Public Movie Room
                </p>
                <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#FFFFFF] leading-tight tracking-[-0.02em]">
                  {liveRoom.title}
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#D2D2D2] tabular-nums">
                  {liveRoom.year && (
                    <>
                      <span>{liveRoom.year}</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className="inline-flex items-center gap-1.5 text-[#FFFFFF]">
                    <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                    Starts {formatGmtDateTime(liveRoom.startsAtMs)}
                  </span>
                </div>
                {liveRoom.overview && (
                  <p className="text-sm sm:text-[15px] text-[#D2D2D2] leading-relaxed max-w-3xl">
                    {liveRoom.overview}
                  </p>
                )}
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
                  Everyone joins the same screening at the same moment. When the countdown hits zero, the
                  movie starts automatically in sync — no need to refresh.
                </p>
              </div>

              <div className="inline-flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-[#B3B3B3] tabular-nums">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFFFF]/[0.06] border border-[#FFFFFF]/12 text-[#FFFFFF] font-semibold">
                  <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                  {formatCountdownClock(remainingMs)} to showtime
                </span>
                {liveRoom.endsAtMs && liveRoom.endsAtMs > liveRoom.startsAtMs && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFFFF]/[0.06] border border-[#FFFFFF]/12">
                    Ends {formatGmtTime(liveRoom.endsAtMs, true)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isEnded = status === 'ended';

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-10 pb-20">
      <div className="max-w-xl mx-auto glass-elevated rounded-3xl p-8 sm:p-10 text-center space-y-5 border border-[#FFFFFF]/12">
        <div className="w-14 h-14 rounded-2xl glass-control mx-auto flex items-center justify-center">
          {isEnded ? (
            <Film className="w-7 h-7 text-[#F6D365]" aria-hidden="true" />
          ) : (
            <Tv className="w-7 h-7 text-[#D2D2D2]" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-2">
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#B3B3B3]">
            LIDLFLIX Live Public Movie Room
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#FFFFFF]">
            {isEnded ? "That's a wrap" : 'No live movie night scheduled right now'}
          </h1>
          <p className="text-sm text-[#D2D2D2] leading-relaxed">
            {isEnded
              ? `The live screening of ${liveRoom.title || 'tonight\u2019s movie'} has ended. Check back soon for the next public movie night.`
              : 'An admin has not scheduled the next public screening yet. Check back soon — when a movie is set, the countdown will appear right here.'}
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
          {isEnded && canOpenDetails && (
            <button
              type="button"
              onClick={() => onOpenDetails(liveRoom.mediaType, liveRoom.tmdbId)}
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
