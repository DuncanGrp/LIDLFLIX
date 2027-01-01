import React, { useState } from 'react';
import { formatUkNumber } from '../../utils/ukFormat';
import {
  Activity,
  Film,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Tv,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  AdminLiveTelemetryResponse,
  MediaWatchStatItem,
} from '../../types/admin';
import type { MediaKind } from '../../types/tmdb';
import { getTmdbPosterUrl } from '../../services/tmdb';
import { AdminIconTile, AdminPill } from './AdminUI';

interface AdminLiveAnalyticsTabProps {
  telemetry: AdminLiveTelemetryResponse | null;
  telemetryLoading: boolean;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onRefreshTelemetry: () => void;
  onCloseRoom: (code: string) => Promise<void>;
  topMovies: MediaWatchStatItem[];
  topShows: MediaWatchStatItem[];
  analyticsLoading: boolean;
  onWatchCatalog: (mediaType: MediaKind, tmdbId: number) => void;
  onWatchCustom: (customId: string) => void;
}

function formatDurationSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const rem = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatSecondsAgo(lastSeenMs: number, serverNowMs: number): string {
  const diff = Math.max(0, Math.floor((serverNowMs - lastSeenMs) / 1000));
  if (diff < 5) return 'Just now';
  if (diff < 60) return `${diff}s ago`;
  return `${Math.floor(diff / 60)}m ago`;
}

function formatViewLabel(view: string): string {
  switch (view) {
    case 'home':
      return 'Browsing Home';
    case 'movies':
      return 'Browsing Movies';
    case 'tv':
      return 'Browsing TV Shows';
    case 'coming-soon':
      return 'Browsing Coming Soon';
    case 'search':
      return 'Searching Catalogue';
    case 'details':
      return 'Viewing Details';
    case 'watch':
    case 'customWatch':
      return 'In Video Player';
    case 'account':
      return 'Account Library';
    case 'welcome':
      return 'Welcome Screen';
    case 'admin':
      return 'Admin Dashboard';
    default:
      return view || 'Browsing';
  }
}

export function AdminLiveAnalyticsTab({
  telemetry,
  telemetryLoading,
  autoRefresh,
  onToggleAutoRefresh,
  onRefreshTelemetry,
  onCloseRoom,
  topMovies,
  topShows,
  analyticsLoading,
  onWatchCatalog,
  onWatchCustom,
}: AdminLiveAnalyticsTabProps) {
  const [closingRoomCode, setClosingRoomCode] = useState<string | null>(null);
  const [confirmCloseCode, setConfirmCloseCode] = useState<string | null>(null);

  const activeViewers = telemetry?.activeViewers || [];
  const activeRooms = telemetry?.activeRooms || [];
  const serverNow = telemetry?.serverTimeMs || Date.now();

  const handleConfirmClose = async (code: string) => {
    setClosingRoomCode(code);
    try {
      await onCloseRoom(code);
      setConfirmCloseCode(null);
    } finally {
      setClosingRoomCode(null);
    }
  };

  return (
    <section className="space-y-8">
      {/* Live Status Bar */}
      <div className="glass-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <AdminIconTile icon={Activity} accent="emerald" size="lg" />
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <AdminPill tone="success" dot pulse>
                Live
              </AdminPill>
              <span className="text-xs font-mono uppercase tracking-wider text-emerald-300">
                Real-Time Server Telemetry
              </span>
            </div>
            <p className="text-sm text-[#CDD2E1] tabular-nums">
              <span className="font-bold text-[#F8F7F3]">{telemetry?.activeViewersCount ?? 0}</span>{' '}
              active viewers ({telemetry?.activeWatchingCount ?? 0} streaming now) ·{' '}
              <span className="font-bold text-[#F8F7F3]">{activeRooms.length}</span> active Watch Together{' '}
              {activeRooms.length === 1 ? 'room' : 'rooms'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all ${
              autoRefresh ? 'glass-cobalt text-[#07080F]' : 'glass-control text-[#CDD2E1]'
            }`}
          >
            <Radio className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{autoRefresh ? 'Live Poll: 15s ON' : 'Live Poll: OFF'}</span>
          </button>

          <button
            type="button"
            onClick={onRefreshTelemetry}
            disabled={telemetryLoading}
            className="px-3.5 py-2 rounded-xl glass-control text-xs font-semibold text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${telemetryLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Now</span>
          </button>
        </div>
      </div>

      {/* Live Viewers + Active Watch Together Rooms */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Currently Active Viewers */}
        <div className="glass-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-[#F8F7F3]/10 pb-3">
            <div className="flex items-center gap-2.5">
              <AdminIconTile icon={Activity} accent="emerald" size="sm" />
              <h2 className="font-display text-base font-bold text-[#F8F7F3]">
                Currently Active Viewers
              </h2>
            </div>
            <AdminPill tone="info">{activeViewers.length} online</AdminPill>
          </div>

          {activeViewers.length === 0 ? (
            <div className="py-8 flex flex-col items-center text-center gap-2">
              <AdminIconTile icon={Users} accent="emerald" size="md" />
              <p className="text-sm font-semibold text-[#F8F7F3]">No active viewers detected</p>
              <p className="text-xs text-[#A9B0C4] max-w-xs">
                Active browser tabs heartbeat every 25 seconds while browsing or streaming.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F7F3]/10 max-h-[380px] overflow-y-auto pr-1">
              {activeViewers.map((viewer) => (
                <div
                  key={viewer.sessionId}
                  className="py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                          viewer.watchingTitle ? 'bg-[#F8F7F3]' : 'bg-emerald-400'
                        }`}
                      />
                      <span className="font-semibold text-[#F8F7F3] truncate">
                        {viewer.displayName}
                      </span>
                      <span className="font-mono text-[11px] text-[#A9B0C4] shrink-0">
                        {viewer.isAuthenticated ? 'Member' : 'Guest'}
                      </span>
                      {viewer.partyCode && (
                        <span className="font-mono text-[11px] text-[#F8F7F3] shrink-0">
                          Room {viewer.partyCode}
                        </span>
                      )}
                    </div>

                    <p className="text-[#CDD2E1] truncate pl-3.5">
                      {viewer.watchingTitle
                        ? `Watching: ${viewer.watchingTitle}`
                        : formatViewLabel(viewer.view)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {viewer.watchingTitle && (viewer.tmdbId > 0 || viewer.customId) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (viewer.customId) {
                            onWatchCustom(viewer.customId);
                          } else if (viewer.tmdbId > 0) {
                            onWatchCatalog(
                              viewer.mediaType === 'tv' ? 'tv' : 'movie',
                              viewer.tmdbId
                            );
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg glass-control text-[11px] font-semibold text-[#F8F7F3] hover:border-[#F8F7F3]/60 cursor-pointer"
                      >
                        Open
                      </button>
                    )}
                    <span className="font-mono text-[11px] text-[#A9B0C4] tabular-nums">
                      {formatSecondsAgo(viewer.lastSeenMs, serverNow)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Watch Together Rooms Currently Active */}
        <div className="glass-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-[#F8F7F3]/10 pb-3">
            <div className="flex items-center gap-2.5">
              <AdminIconTile icon={Users} accent="violet" size="sm" />
              <h2 className="font-display text-base font-bold text-[#F8F7F3]">
                Watch Together Rooms Active
              </h2>
            </div>
            <AdminPill tone="violet">{activeRooms.length} live</AdminPill>
          </div>

          {activeRooms.length === 0 ? (
            <div className="py-8 flex flex-col items-center text-center gap-2">
              <AdminIconTile icon={Users} accent="violet" size="md" />
              <p className="text-sm font-semibold text-[#F8F7F3]">No Watch Together rooms active</p>
              <p className="text-xs text-[#A9B0C4] max-w-xs">
                Rooms created from the video player appear here with live member counts and host controls.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {activeRooms.map((room) => {
                const confirming = confirmCloseCode === room.code;
                const closing = closingRoomCode === room.code;
                return (
                  <article
                    key={room.code}
                    className="rounded-xl glass-control p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-[#F8F7F3] tabular-nums">
                            {room.code}
                          </span>
                          <span className="text-[#7E8599]">·</span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#CDD2E1]">
                            {room.isPlaying ? (
                              <>
                                <Play className="w-3 h-3 text-emerald-400 fill-current" />
                                <span>Playing</span>
                              </>
                            ) : (
                              <>
                                <Pause className="w-3 h-3 text-[#A9B0C4]" />
                                <span>Paused</span>
                              </>
                            )}
                          </span>
                          <span className="font-mono text-[11px] text-[#A9B0C4] tabular-nums">
                            {formatDurationSeconds(room.playbackSeconds)}
                          </span>
                        </div>
                        <p className="font-display text-sm font-bold text-[#F8F7F3] truncate">
                          {room.title}
                          {room.mediaType === 'tv' && room.season > 0
                            ? ` (S${room.season} E${room.episode})`
                            : ''}
                        </p>
                        <p className="text-xs text-[#A9B0C4] truncate">
                          Host: <span className="text-[#CDD2E1]">{room.hostName}</span> ·{' '}
                          <span className="tabular-nums">{room.memberCount}</span>{' '}
                          {room.memberCount === 1 ? 'viewer' : 'viewers'}
                          {room.members.length > 0
                            ? ` (${room.members.map((m) => m.displayName).join(', ')})`
                            : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {room.mediaType !== 'bodycam' && room.tmdbId > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              onWatchCatalog(
                                room.mediaType === 'tv' ? 'tv' : 'movie',
                                room.tmdbId
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#F8F7F3] cursor-pointer"
                          >
                            Watch
                          </button>
                        )}
                        {confirming ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={closing}
                              onClick={() => void handleConfirmClose(room.code)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#FF3B4E] text-[#07080F] text-xs font-bold cursor-pointer disabled:opacity-60"
                            >
                              {closing ? 'Closing...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCloseCode(null)}
                              className="px-2 py-1.5 rounded-lg glass-control text-xs text-[#CDD2E1] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCloseCode(room.code)}
                            className="px-2.5 py-1.5 rounded-lg glass-control hover:!border-[#FF3B4E]/70 text-xs font-semibold text-[#FF9AA6] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>End Room</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Most Watched Films & Most Popular TV Shows Leaderboards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Most Watched Films */}
        <div className="glass-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-[#F8F7F3]/10 pb-3">
            <div className="flex items-center gap-2.5">
              <AdminIconTile icon={Film} accent="gold" size="sm" />
              <h2 className="font-display text-base font-bold text-[#F8F7F3]">Most Watched Films</h2>
            </div>
            <AdminPill tone="gold">Top {topMovies.length}</AdminPill>
          </div>

          {analyticsLoading && topMovies.length === 0 ? (
            <div className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-14 rounded-xl glass-control animate-pulse" />
              ))}
            </div>
          ) : topMovies.length === 0 ? (
            <div className="py-8 flex flex-col items-center text-center gap-2">
              <AdminIconTile icon={Film} accent="gold" size="md" />
              <p className="text-sm font-semibold text-[#F8F7F3]">No movie playback stats yet</p>
              <p className="text-xs text-[#A9B0C4] max-w-xs">
                Play counts increment automatically whenever a user opens a movie player.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F7F3]/10">
              {topMovies.map((item, idx) => {
                const poster = getTmdbPosterUrl(item.posterPath, 'w185');
                return (
                  <div key={item.id} className="py-2.5 flex items-center gap-3">
                    <span className="w-6 text-xs font-mono font-bold text-[#F8F7F3] tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    <div className="w-9 h-13 rounded-md overflow-hidden bg-black/40 shrink-0">
                      {poster ? (
                        <img
                          src={poster}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#7E8599]">
                          <Film className="w-4 h-4" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="font-display text-sm font-semibold text-[#F8F7F3] truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] font-mono text-[#A9B0C4] tabular-nums">
                        {item.releaseYear || 'Film'}
                        {item.voteAverage > 0 ? ` · ★ ${item.voteAverage.toFixed(1)}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono text-xs font-bold text-[#F8F7F3] tabular-nums">
                        {formatUkNumber(item.watchCount)}{' '}
                        <span className="text-[#A9B0C4] font-normal">plays</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (item.customId) {
                            onWatchCustom(item.customId);
                          } else if (item.tmdbId > 0) {
                            onWatchCatalog('movie', item.tmdbId);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg glass-control text-[11px] font-semibold text-[#F8F7F3] cursor-pointer"
                      >
                        Watch
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Most Popular TV Shows */}
        <div className="glass-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-[#F8F7F3]/10 pb-3">
            <div className="flex items-center gap-2.5">
              <AdminIconTile icon={Tv} accent="sky" size="sm" />
              <h2 className="font-display text-base font-bold text-[#F8F7F3]">
                Most Popular TV Shows
              </h2>
            </div>
            <AdminPill tone="info">Top {topShows.length}</AdminPill>
          </div>

          {analyticsLoading && topShows.length === 0 ? (
            <div className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-14 rounded-xl glass-control animate-pulse" />
              ))}
            </div>
          ) : topShows.length === 0 ? (
            <div className="py-8 flex flex-col items-center text-center gap-2">
              <AdminIconTile icon={Tv} accent="sky" size="md" />
              <p className="text-sm font-semibold text-[#F8F7F3]">No TV playback stats yet</p>
              <p className="text-xs text-[#A9B0C4] max-w-xs">
                Play counts increment automatically whenever a user streams an episode.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F7F3]/10">
              {topShows.map((item, idx) => {
                const poster = getTmdbPosterUrl(item.posterPath, 'w185');
                return (
                  <div key={item.id} className="py-2.5 flex items-center gap-3">
                    <span className="w-6 text-xs font-mono font-bold text-[#F8F7F3] tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    <div className="w-9 h-13 rounded-md overflow-hidden bg-black/40 shrink-0">
                      {poster ? (
                        <img
                          src={poster}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#7E8599]">
                          <Tv className="w-4 h-4" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="font-display text-sm font-semibold text-[#F8F7F3] truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] font-mono text-[#A9B0C4] tabular-nums">
                        {item.releaseYear || 'Series'}
                        {item.voteAverage > 0 ? ` · ★ ${item.voteAverage.toFixed(1)}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono text-xs font-bold text-[#F8F7F3] tabular-nums">
                        {formatUkNumber(item.watchCount)}{' '}
                        <span className="text-[#A9B0C4] font-normal">plays</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (item.customId) {
                            onWatchCustom(item.customId);
                          } else if (item.tmdbId > 0) {
                            onWatchCatalog('tv', item.tmdbId);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg glass-control text-[11px] font-semibold text-[#F8F7F3] cursor-pointer"
                      >
                        Watch
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
