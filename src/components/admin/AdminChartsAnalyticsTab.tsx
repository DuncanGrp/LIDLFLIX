import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Film,
  Pause,
  Play,
  RefreshCw,
  Tv,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AdminLiveTelemetryResponse,
  MediaWatchStatItem,
  TelemetrySnapshot,
} from '../../types/admin';
import type { MediaKind } from '../../types/tmdb';

interface AdminChartsAnalyticsTabProps {
  telemetry: AdminLiveTelemetryResponse | null;
  telemetryHistory: TelemetrySnapshot[];
  telemetryLoading: boolean;
  analyticsLoading: boolean;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onRefreshAll: () => void;
  topMovies: MediaWatchStatItem[];
  topShows: MediaWatchStatItem[];
  onWatchCatalog: (mediaType: MediaKind, tmdbId: number) => void;
  onWatchCustom: (customId: string) => void;
}

type PopularFilter = 'all' | 'movie' | 'tv';

interface TooltipPayloadEntry {
  name?: string;
  value?: number;
  color?: string;
  payload?: Record<string, unknown>;
}

function truncateTitle(title: string, maxLen = 22): string {
  const clean = title.trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

function GlassChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const firstPayload = payload[0]?.payload;
  const fullTitle =
    typeof firstPayload?.fullTitle === 'string' ? firstPayload.fullTitle : label;
  const metaLine =
    typeof firstPayload?.metaLine === 'string' ? firstPayload.metaLine : '';

  return (
    <div className="rounded-xl glass-elevated px-3.5 py-2.5 text-xs shadow-xl space-y-1 max-w-[240px]">
      {fullTitle && (
        <p className="font-display font-bold text-white leading-snug">{fullTitle}</p>
      )}
      {metaLine && <p className="text-[11px] font-mono text-[#94A3B8]">{metaLine}</p>}
      <div className="space-y-0.5 pt-0.5">
        {payload.map((entry, idx) => (
          <div key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-[#CBD5E1]">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || '#FFF000' }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-mono font-bold text-white tabular-nums">
              {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const STREAMING_PIE_COLORS = ['#3B82F6', '#FFF000', '#10B981', '#64748B'];
const SHARE_PIE_COLORS = ['#3B82F6', '#FFF000'];

export function AdminChartsAnalyticsTab({
  telemetry,
  telemetryHistory,
  telemetryLoading,
  analyticsLoading,
  autoRefresh,
  onToggleAutoRefresh,
  onRefreshAll,
  topMovies,
  topShows,
  onWatchCatalog,
  onWatchCustom,
}: AdminChartsAnalyticsTabProps) {
  const [popularFilter, setPopularFilter] = useState<PopularFilter>('all');

  const moviePlaysTotal = useMemo(
    () => topMovies.reduce((sum, item) => sum + item.watchCount, 0),
    [topMovies]
  );
  const showPlaysTotal = useMemo(
    () => topShows.reduce((sum, item) => sum + item.watchCount, 0),
    [topShows]
  );
  const totalTrackedPlays = moviePlaysTotal + showPlaysTotal;

  const popularChartData = useMemo(() => {
    const source =
      popularFilter === 'movie'
        ? topMovies
        : popularFilter === 'tv'
          ? topShows
          : [...topMovies, ...topShows];

    return [...source]
      .sort((a, b) => b.watchCount - a.watchCount)
      .slice(0, 10)
      .map((item) => ({
        id: item.id,
        shortTitle: truncateTitle(item.title, 20),
        fullTitle: item.title,
        metaLine: [
          item.mediaType === 'tv' ? 'TV Show' : 'Movie',
          item.releaseYear || null,
          item.voteAverage > 0 ? `★ ${item.voteAverage.toFixed(1)}` : null,
        ]
          .filter(Boolean)
          .join(' · '),
        plays: item.watchCount,
        mediaType: item.mediaType,
        tmdbId: item.tmdbId,
        customId: item.customId,
        fill: item.mediaType === 'tv' ? '#FFF000' : '#3B82F6',
      }));
  }, [popularFilter, topMovies, topShows]);

  const activeNowByTitle = useMemo(() => {
    const viewers = telemetry?.activeViewers ?? [];
    const counts = new Map<
      string,
      { title: string; count: number; mediaType: '' | 'movie' | 'tv' }
    >();
    for (const v of viewers) {
      if (!v.watchingTitle) continue;
      const key = `${v.mediaType}_${v.watchingTitle}`;
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, {
          title: v.watchingTitle,
          count: 1,
          mediaType: v.mediaType,
        });
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)
      .map((entry) => ({
        shortTitle: truncateTitle(entry.title, 20),
        fullTitle: entry.title,
        metaLine: entry.mediaType === 'tv' ? 'Active TV stream' : 'Active movie stream',
        viewers: entry.count,
        fill: entry.mediaType === 'tv' ? '#FFF000' : '#38BDF8',
      }));
  }, [telemetry?.activeViewers]);

  const liveActivityBreakdown = useMemo(() => {
    const viewers = telemetry?.activeViewers ?? [];
    let watchingMovies = 0;
    let watchingTv = 0;
    let inParty = 0;
    let browsing = 0;

    for (const v of viewers) {
      if (v.partyCode) {
        inParty += 1;
      } else if (v.watchingTitle && v.mediaType === 'movie') {
        watchingMovies += 1;
      } else if (v.watchingTitle && v.mediaType === 'tv') {
        watchingTv += 1;
      } else {
        browsing += 1;
      }
    }

    return [
      { name: 'Streaming Movies', value: watchingMovies },
      { name: 'Streaming TV', value: watchingTv },
      { name: 'Watch Party', value: inParty },
      { name: 'Browsing Catalog', value: browsing },
    ].filter((slice) => slice.value > 0);
  }, [telemetry?.activeViewers]);

  const mediaShareData = useMemo(
    () =>
      [
        { name: 'Movies', value: moviePlaysTotal },
        { name: 'TV Shows', value: showPlaysTotal },
      ].filter((slice) => slice.value > 0),
    [moviePlaysTotal, showPlaysTotal]
  );

  const handleBarClick = (entry: {
    mediaType?: 'movie' | 'tv';
    tmdbId?: number;
    customId?: string;
  }) => {
    if (entry.customId) {
      onWatchCustom(entry.customId);
    } else if (entry.mediaType && entry.tmdbId && entry.tmdbId > 0) {
      onWatchCatalog(entry.mediaType, entry.tmdbId);
    }
  };

  const chartAreaData =
    telemetryHistory.length > 0
      ? telemetryHistory
      : telemetry
        ? [
            {
              timestampMs: telemetry.serverTimeMs,
              timeLabel: new Date(telemetry.serverTimeMs).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }),
              activeViewers: telemetry.activeViewersCount,
              activeStreaming: telemetry.activeWatchingCount,
              activeRooms: telemetry.activeRooms.length,
            },
          ]
        : [];

  return (
    <div className="space-y-6">
      {/* Controls & Header */}
      <div className="glass-surface rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl glass-cobalt flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5 text-[#FFF000]" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Streaming Analytics Charts
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Live streaming counts ({chartAreaData.length}{' '}
              {chartAreaData.length === 1 ? 'snapshot' : 'snapshots'} this session) and top-played catalog titles.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              autoRefresh ? 'glass-cobalt text-white' : 'glass-control text-[#CBD5E1]'
            }`}
          >
            {autoRefresh ? (
              <Pause className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{autoRefresh ? 'Auto-poll 15s ON' : 'Auto-poll Paused'}</span>
          </button>

          <button
            type="button"
            onClick={onRefreshAll}
            disabled={telemetryLoading || analyticsLoading}
            className="px-3.5 py-2 rounded-xl glass-control hover:border-[#FFF000] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${telemetryLoading || analyticsLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Charts</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-surface rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[#94A3B8]">
            <span className="text-[11px] font-mono uppercase tracking-wider">Online Viewers</span>
            <Users className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
          </div>
          <p className="font-display text-3xl font-extrabold text-white tabular-nums">
            {telemetry?.activeViewersCount ?? 0}
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[#94A3B8]">
            <span className="text-[11px] font-mono uppercase tracking-wider">Streaming Now</span>
            <Activity className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
          </div>
          <p className="font-display text-3xl font-extrabold text-white tabular-nums">
            {telemetry?.activeWatchingCount ?? 0}
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[#94A3B8]">
            <span className="text-[11px] font-mono uppercase tracking-wider">Tracked Plays</span>
            <Film className="w-4 h-4 text-[#60A5FA]" aria-hidden="true" />
          </div>
          <p className="font-display text-3xl font-extrabold text-white tabular-nums">
            {totalTrackedPlays.toLocaleString()}
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[#94A3B8]">
            <span className="text-[11px] font-mono uppercase tracking-wider">Active Parties</span>
            <Tv className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          </div>
          <p className="font-display text-3xl font-extrabold text-white tabular-nums">
            {telemetry?.activeRooms.length ?? 0}
          </p>
        </div>
      </div>

      {/* Chart 1: Active Streaming Counts Over Time */}
      <section className="glass-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-white">
              Active Streaming Counts (Live Session)
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Tracks online viewers, active video streams, and Watch Party rooms over time.
            </p>
          </div>
          {chartAreaData.length <= 1 && (
            <span className="text-[11px] font-mono text-[#FFF000]">
              Sampling every 15s…
            </span>
          )}
        </div>

        {chartAreaData.length === 0 ? (
          <div className="h-[260px] flex items-center justify-center rounded-xl glass-control text-xs text-[#94A3B8]">
            Waiting for live telemetry data…
          </div>
        ) : (
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartAreaData} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                <defs>
                  <linearGradient id="gradViewers" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradStreaming" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FFF000" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#FFF000" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradRooms" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis
                  dataKey="timeLabel"
                  stroke="#94A3B8"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="#94A3B8"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  tickLine={false}
                />
                <Tooltip content={<GlassChartTooltip />} />
                <Legend
                  wrapperStyle={{ fontSize: '12px', color: '#CBD5E1', paddingTop: '8px' }}
                />
                <Area
                  type="monotone"
                  dataKey="activeViewers"
                  name="Online Viewers"
                  stroke="#38BDF8"
                  strokeWidth={2}
                  fill="url(#gradViewers)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="activeStreaming"
                  name="Streaming Now"
                  stroke="#FFF000"
                  strokeWidth={2}
                  fill="url(#gradStreaming)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="activeRooms"
                  name="Watch Parties"
                  stroke="#10B981"
                  strokeWidth={2}
                  fill="url(#gradRooms)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Chart 2: Popular Titles Leaderboard Bar Chart */}
      <section className="glass-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-white">
              Popular Titles by Watch Count
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Top 10 titles from Firestore watch analytics. Click any bar to open the stream.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-control self-start sm:self-auto">
            {(
              [
                { id: 'all', label: 'All Titles' },
                { id: 'movie', label: 'Movies' },
                { id: 'tv', label: 'TV Shows' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPopularFilter(opt.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  popularFilter === opt.id
                    ? 'glass-cobalt text-white'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {popularChartData.length === 0 ? (
          <div className="h-[300px] flex items-center justify-center rounded-xl glass-control text-xs text-[#94A3B8]">
            {analyticsLoading
              ? 'Loading popular title analytics…'
              : 'No watch counts recorded yet for this category.'}
          </div>
        ) : (
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={popularChartData}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  stroke="#94A3B8"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="shortTitle"
                  width={136}
                  stroke="#94A3B8"
                  tick={{ fill: '#E2E8F0', fontSize: 11 }}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.06)' }}
                  content={<GlassChartTooltip />}
                />
                <Bar
                  dataKey="plays"
                  name="Total Plays"
                  radius={[0, 8, 8, 0]}
                  barSize={22}
                  className="cursor-pointer"
                  onClick={(data) =>
                    handleBarClick(
                      data as unknown as {
                        mediaType?: 'movie' | 'tv';
                        tmdbId?: number;
                        customId?: string;
                      }
                    )
                  }
                >
                  {popularChartData.map((entry) => (
                    <Cell key={entry.id} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#CBD5E1] pt-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#3B82F6]" />
            <span>Movies</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#FFF000]" />
            <span>TV Shows</span>
          </span>
        </div>
      </section>

      {/* Bottom Row: Breakdown Donuts + Currently Streaming Titles */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Live Activity Breakdown */}
        <section className="glass-surface rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Live Viewer Activity
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Current distribution of online visitors.
            </p>
          </div>

          {liveActivityBreakdown.length === 0 ? (
            <div className="h-[230px] flex items-center justify-center rounded-xl glass-control text-xs text-[#94A3B8] text-center px-4">
              No active viewers connected right now.
            </div>
          ) : (
            <div className="h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={liveActivityBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {liveActivityBreakdown.map((slice, idx) => (
                      <Cell
                        key={slice.name}
                        fill={STREAMING_PIE_COLORS[idx % STREAMING_PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<GlassChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', color: '#CBD5E1' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Movies vs TV Plays Share */}
        <section className="glass-surface rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Movies vs TV Plays Share
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Cumulative watch counts across top catalog titles.
            </p>
          </div>

          {mediaShareData.length === 0 ? (
            <div className="h-[230px] flex items-center justify-center rounded-xl glass-control text-xs text-[#94A3B8] text-center px-4">
              No watch history totals recorded yet.
            </div>
          ) : (
            <div className="h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={mediaShareData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {mediaShareData.map((slice, idx) => (
                      <Cell
                        key={slice.name}
                        fill={SHARE_PIE_COLORS[idx % SHARE_PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<GlassChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', color: '#CBD5E1' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Actively Streaming Right Now */}
        <section className="glass-surface rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Streaming Right Now
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Concurrent viewers per active title.
            </p>
          </div>

          {activeNowByTitle.length === 0 ? (
            <div className="h-[230px] flex items-center justify-center rounded-xl glass-control text-xs text-[#94A3B8] text-center px-4">
              No titles are actively streaming this moment.
            </div>
          ) : (
            <div className="h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={activeNowByTitle}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    stroke="#94A3B8"
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="shortTitle"
                    width={110}
                    stroke="#94A3B8"
                    tick={{ fill: '#E2E8F0', fontSize: 11 }}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.06)' }}
                    content={<GlassChartTooltip />}
                  />
                  <Bar dataKey="viewers" name="Viewers" radius={[0, 6, 6, 0]} barSize={18}>
                    {activeNowByTitle.map((entry) => (
                      <Cell key={entry.fullTitle} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
