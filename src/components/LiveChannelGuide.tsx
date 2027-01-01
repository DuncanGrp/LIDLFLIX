import { CalendarClock, Radio, ShieldAlert } from 'lucide-react';
import { getTmdbBackdropUrl } from '../services/tmdb';
import type { LiveChannel } from '../types/admin';
import {
  formatRuntimeMinutes,
  getLiveChannelArtwork,
  getLiveChannelStatus,
  getLiveChannelTotalDurationMinutes,
} from '../utils/liveChannels';
import { formatCountdownClock } from '../utils/liveRoom';

interface LiveChannelGuideProps {
  channels: LiveChannel[];
  selectedChannelId: string | null;
  now: number;
  onSelect: (channelId: string) => void;
}

export function LiveChannelGuide({
  channels,
  selectedChannelId,
  now,
  onSelect,
}: LiveChannelGuideProps) {
  if (channels.length === 0) return null;

  return (
    <section className="space-y-3" aria-label="Live channel guide">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E2B857]">
            Channel Guide
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F8F7F3] tracking-tight">
            Always-on rooms &amp; movie nights
          </h2>
        </div>
        <p className="text-[11px] font-mono text-[#A9B0C4] tabular-nums">
          {channels.length} channel{channels.length === 1 ? '' : 's'} on air
        </p>
      </div>

      <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
        {channels.map((channel) => {
          const status = getLiveChannelStatus(channel, now);
          const selected = channel.id === selectedChannelId;
          const artworkSrc = channel.isDefault
            ? ''
            : getTmdbBackdropUrl(getLiveChannelArtwork(channel), 'w780');
          const isAlwaysOn = channel.kind === 'alwaysOn' || channel.isDefault;
          const statusLabel =
            status === 'live'
              ? isAlwaysOn
                ? '24/7 LIVE'
                : 'LIVE NOW'
              : status === 'scheduled'
                ? 'UPCOMING'
                : status === 'ended'
                  ? 'ENDED'
                  : 'OFF AIR';

          return (
            <button
              key={channel.id}
              type="button"
              onClick={() => onSelect(channel.id)}
              aria-pressed={selected}
              className={`group relative shrink-0 w-[240px] sm:w-[260px] rounded-2xl overflow-hidden text-left border transition-all cursor-pointer ${
                selected
                  ? 'border-[#E2B857]/70 shadow-[0_0_0_1px_rgba(246,211,101,0.35),0_18px_40px_-18px_rgba(0,0,0,0.9)]'
                  : 'border-[#F8F7F3]/12 hover:border-[#F8F7F3]/40'
              }`}
            >
              <div className="relative h-[118px] bg-gradient-to-br from-[#1B1B22] via-[#141419] to-[#03040A]">
                {artworkSrc ? (
                  <img
                    src={artworkSrc}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover opacity-70 group-hover:opacity-90 transition-opacity"
                  />
                ) : channel.isDefault ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(255, 59, 78,0.35),transparent_60%),radial-gradient(circle_at_75%_75%,rgba(246,211,101,0.22),transparent_55%)]">
                    <ShieldAlert className="w-10 h-10 text-[#F8F7F3]/70" aria-hidden="true" />
                  </div>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(84,160,255,0.28),transparent_60%)]">
                    <Radio className="w-9 h-9 text-[#F8F7F3]/65" aria-hidden="true" />
                  </div>
                )}
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#03040A] via-[#03040A]/35 to-transparent"
                  aria-hidden="true"
                />
                <span
                  className={`absolute top-2 left-2 inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[9px] font-mono font-bold uppercase tracking-[0.14em] border backdrop-blur-md ${
                    status === 'live'
                      ? 'bg-[#FF3B4E]/85 border-[#F8F7F3]/20 text-[#F8F7F3]'
                      : status === 'scheduled'
                        ? 'bg-[#E2B857]/90 border-[#07080F]/20 text-[#07080F]'
                        : 'bg-black/65 border-[#F8F7F3]/15 text-[#CDD2E1]'
                  }`}
                >
                  {status === 'live' && (
                    <span className="relative flex w-1.5 h-1.5" aria-hidden="true">
                      <span className="absolute inline-flex h-full w-full rounded-full bg-[#F8F7F3] opacity-70 animate-ping" />
                      <span className="relative inline-flex rounded-full w-1.5 h-1.5 bg-[#F8F7F3]" />
                    </span>
                  )}
                  {statusLabel}
                </span>
                {selected && (
                  <span className="absolute top-2 right-2 px-2 py-1 rounded-full bg-black/70 border border-[#E2B857]/60 text-[#E2B857] text-[9px] font-mono font-bold uppercase tracking-[0.14em]">
                    Watching
                  </span>
                )}
              </div>
              <div className="p-3 space-y-1 bg-[#121216]">
                <p className="font-display text-sm font-bold text-[#F8F7F3] truncate">
                  {channel.name}
                </p>
                <p className="text-[11px] text-[#A9B0C4] leading-snug line-clamp-2 min-h-[2.4em]">
                  {channel.tagline ||
                    (channel.isDefault
                      ? 'Around-the-clock police footage.'
                      : `${channel.items.length} title${channel.items.length === 1 ? '' : 's'} in rotation.`)}
                </p>
                {status === 'scheduled' && channel.startsAtMs > now ? (
                  <p className="flex items-center gap-1.5 text-[10px] font-mono text-[#E2B857] tabular-nums pt-0.5">
                    <CalendarClock className="w-3 h-3" aria-hidden="true" />
                    Starts in {formatCountdownClock(channel.startsAtMs - now)}
                  </p>
                ) : !channel.isDefault ? (
                  <p className="text-[10px] font-mono text-[#7E8599] tabular-nums pt-0.5">
                    {channel.items.length} title{channel.items.length === 1 ? '' : 's'} ·{' '}
                    {formatRuntimeMinutes(getLiveChannelTotalDurationMinutes(channel))} loop
                  </p>
                ) : (
                  <p className="text-[10px] font-mono text-[#7E8599] pt-0.5">
                    Built-in police channel
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
