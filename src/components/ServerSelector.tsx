import {
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  RotateCw,
  Server,
  SkipForward,
} from 'lucide-react';
import {
  ALL_CINESRC_SERVER_OPTIONS,
  CINESRC_AUTO_SERVER,
  CINESRC_SERVERS,
  getCineSrcServerById,
  getNextCineSrcServerId,
} from '../utils/streamingServers';

interface ServerSelectorProps {
  selectedServerId: string;
  activeSourceId: string | null;
  onSelectServer: (serverId: string) => void;
  onReloadStream: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  isTv?: boolean;
  hasPrevEpisode?: boolean;
  hasNextEpisode?: boolean;
  onPrevEpisode?: () => void;
  onNextEpisode?: () => void;
}

export function ServerSelector({
  selectedServerId,
  activeSourceId,
  onSelectServer,
  onReloadStream,
  isFullscreen = false,
  onToggleFullscreen,
  isTv = false,
  hasPrevEpisode = false,
  hasNextEpisode = false,
  onPrevEpisode,
  onNextEpisode,
}: ServerSelectorProps) {
  const quickServers = ALL_CINESRC_SERVER_OPTIONS.filter((s) => s.quickPick);
  const selectedServer = getCineSrcServerById(selectedServerId);
  const activeSource = activeSourceId ? getCineSrcServerById(activeSourceId) : null;
  const activeDisplayName = activeSource && activeSource.id !== 'auto'
    ? activeSource.name
    : activeSourceId || null;

  const isCustomSelected = !quickServers.some((s) => s.id === selectedServer.id);

  return (
    <div className="bg-[#0F1420] border border-white/10 rounded-2xl p-3 sm:p-4 shadow-xl space-y-3">
      {/* Top Row: Title + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-[#FFF000] shrink-0" aria-hidden="true" />
          <span className="text-xs sm:text-sm font-display font-bold text-white whitespace-nowrap">
            CineSRC Servers
          </span>
          {activeDisplayName && (
            <span className="text-xs text-[#94A3B8] whitespace-nowrap">
              · Playing <strong className="text-[#FFF000] font-semibold">{activeDisplayName}</strong>
            </span>
          )}
        </div>

        {/* Right Actions: Next Server + TV Controls + Reload + Fullscreen */}
        <div className="flex flex-wrap items-center gap-2 ml-auto shrink-0">
          <button
            type="button"
            onClick={() =>
              onSelectServer(
                getNextCineSrcServerId(
                  selectedServer.id === 'auto' && activeSourceId
                    ? activeSourceId
                    : selectedServer.id
                )
              )
            }
            className="px-3 py-1.5 rounded-lg bg-[#182032] hover:bg-[#222d46] border border-white/15 hover:border-[#FFF000] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Switch to the next CineSRC server"
          >
            <SkipForward className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
            <span>Try Next Server</span>
          </button>

          {isTv && (
            <>
              {onPrevEpisode && (
                <button
                  type="button"
                  disabled={!hasPrevEpisode}
                  onClick={onPrevEpisode}
                  className="px-2.5 py-1.5 rounded-lg bg-[#182032] border border-white/10 hover:border-white/30 disabled:opacity-30 disabled:cursor-not-allowed text-white text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  title="Previous Episode"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Prev</span>
                </button>
              )}
              {onNextEpisode && (
                <button
                  type="button"
                  disabled={!hasNextEpisode}
                  onClick={onNextEpisode}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0050AA] hover:bg-[#0060cc] border border-white/20 disabled:opacity-30 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  title="Next Episode"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={onReloadStream}
            className="px-3 py-1.5 rounded-lg bg-[#182032] hover:bg-[#222d46] border border-white/15 hover:border-white/35 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Reload video stream"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
            <span className="hidden sm:inline">Reload</span>
          </button>

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="px-3 py-1.5 rounded-lg bg-[#182032] hover:bg-[#222d46] border border-white/15 hover:border-[#FFF000] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            >
              {isFullscreen ? (
                <>
                  <Minimize className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                  <span className="hidden sm:inline">Exit Fullscreen</span>
                </>
              ) : (
                <>
                  <Maximize className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                  <span className="hidden sm:inline">Fullscreen</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Server Selection Strip: Quick Picks + Full 18-Server Selector */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="CineSRC servers"
        >
          {quickServers.map((server) => {
            const isSelected = server.id === selectedServer.id;
            const isCurrentlyPlaying =
              activeSourceId === server.id && selectedServer.id === CINESRC_AUTO_SERVER.id;
            return (
              <button
                key={server.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectServer(server.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  isSelected
                    ? 'bg-[#FFF000] border-[#FFF000] text-[#07090F] shadow-sm'
                    : isCurrentlyPlaying
                      ? 'bg-[#0050AA]/35 border-[#0050AA] text-white hover:border-[#FFF000]'
                      : 'bg-[#182032] border-white/10 hover:border-white/30 text-[#CBD5E1] hover:text-white'
                }`}
              >
                {server.name}
              </button>
            );
          })}
        </div>

        <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#182032] border border-white/15 text-xs text-white ml-auto">
          <span className="text-[#94A3B8] whitespace-nowrap">All ({CINESRC_SERVERS.length})</span>
          <select
            value={selectedServer.id}
            onChange={(e) => onSelectServer(e.target.value)}
            aria-label="Choose any CineSRC server"
            className={`bg-transparent text-xs font-semibold focus:outline-none cursor-pointer ${
              isCustomSelected ? 'text-[#FFF000]' : 'text-white'
            }`}
          >
            <option value="auto" className="bg-[#0F1420] text-white">
              Auto (Best Available)
            </option>
            {CINESRC_SERVERS.map((server) => (
              <option key={server.id} value={server.id} className="bg-[#0F1420] text-white">
                {server.regionLabel ? `${server.name} (${server.regionLabel})` : server.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8] border-t border-white/10 pt-2">
        <span>
          {selectedServer.id === 'auto'
            ? 'Auto picks the fastest working CineSRC source · Pick a server above if playback stalls'
            : `Prioritizing ${selectedServer.name} · Automatic fallback if unavailable`}
        </span>
        <span className="text-emerald-400 font-medium whitespace-nowrap">
          LIDLFLIX Controls &amp; Continue Watching Synced
        </span>
      </div>
    </div>
  );
}
