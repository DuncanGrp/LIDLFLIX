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
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#F6D365]">
            Channel Guide
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FFFFFF] tracking-tight">
            Always-on rooms &amp; movie nights
          </h2>
        </div>
        <p className="text-[11px] font-mono text-[#B3B3B3] tabular-nums">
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
                  ? 'border-[#F6D365]/70 shadow-[0_0_0_1px_rgba(246,211,101,0.35),0_18px_40px_-18px_rgba(0,0,0,0.9)]'
                  : 'border-[#FFFFFF]/12 hover:border-[#FFFFFF]/40'
              }`}
            >
              <div className="relative h-[118px] bg-gradient-to-br from-[#1B1B22] via-[#141419] to-[#0B0B0F]">
                {artworkSrc ? (
                  <img
                    src={artworkSrc}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover opacity-70 group-hover:opacity-90 transition-opacity"
                  />
                ) : channel.isDefault ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(230,30,42,0.35),transparent_60%),radial-gradient(circle_at_75%_75%,rgba(246,211,101,0.22),transparent_55%)]">
                    <ShieldAlert className="w-10 h-10 text-[#FFFFFF]/70" aria-hidden="true" />
                  </div>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(84,160,255,0.28),transparent_60%)]">
                    <Radio className="w-9 h-9 text-[#FFFFFF]/65" aria-hidden="true" />
                  </div>
                )}
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#0B0B0F] via-[#0B0B0F]/35 to-transparent"
                  aria-hidden="true"
                />
                <span
                  className={`absolute top-2 left-2 inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[9px] font-mono font-bold uppercase tracking-[0.14em] border backdrop-blur-md ${
                    status === 'live'
                      ? 'bg-[#E61E2A]/85 border-[#FFFFFF]/20 text-[#FFFFFF]'
                      : status === 'scheduled'
                        ? 'bg-[#F6D365]/90 border-[#141414]/20 text-[#141414]'
                        : 'bg-black/65 border-[#FFFFFF]/15 text-[#D2D2D2]'
                  }`}
                >
                  {status === 'live' && (
                    <span className="relative flex w-1.5 h-1.5" aria-hidden="true">
                      <span className="absolute inline-flex h-full w-full rounded-full bg-[#FFFFFF] opacity-70 animate-ping" />
                      <span className="relative inline-flex rounded-full w-1.5 h-1.5 bg-[#FFFFFF]" />
                    </span>
                  )}
                  {statusLabel}
                </span>
                {selected && (
                  <span className="absolute top-2 right-2 px-2 py-1 rounded-full bg-black/70 border border-[#F6D365]/60 text-[#F6D365] text-[9px] font-mono font-bold uppercase tracking-[0.14em]">
                    Watching
                  </span>
                )}
              </div>
              <div className="p-3 space-y-1 bg-[#121216]">
                <p className="font-display text-sm font-bold text-[#FFFFFF] truncate">
                  {channel.name}
                </p>
                <p className="text-[11px] text-[#B3B3B3] leading-snug line-clamp-2 min-h-[2.4em]">
                  {channel.tagline ||
                    (channel.isDefault
                      ? 'Around-the-clock police footage.'
                      : `${channel.items.length} title${channel.items.length === 1 ? '' : 's'} in rotation.`)}
                </p>
                {status === 'scheduled' && channel.startsAtMs > now ? (
                  <p className="flex items-center gap-1.5 text-[10px] font-mono text-[#F6D365] tabular-nums pt-0.5">
                    <CalendarClock className="w-3 h-3" aria-hidden="true" />
                    Starts in {formatCountdownClock(channel.startsAtMs - now)}
                  </p>
                ) : !channel.isDefault ? (
                  <p className="text-[10px] font-mono text-[#808080] tabular-nums pt-0.5">
                    {channel.items.length} title{channel.items.length === 1 ? '' : 's'} ·{' '}
                    {formatRuntimeMinutes(getLiveChannelTotalDurationMinutes(channel))} loop
                  </p>
                ) : (
                  <p className="text-[10px] font-mono text-[#808080] pt-0.5">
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
