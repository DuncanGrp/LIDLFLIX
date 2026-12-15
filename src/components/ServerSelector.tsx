import {
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  RotateCw,
  Server,
  ShieldCheck,
} from 'lucide-react';
import {
  getStreamingServerById,
  STREAMING_SERVERS,
  StreamingServerId,
} from '../utils/streamingServers';

interface ServerSelectorProps {
  activeServerId: StreamingServerId;
  onSelectServer: (serverId: StreamingServerId) => void;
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
  activeServerId,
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
  const activeServer = getStreamingServerById(activeServerId);

  return (
    <div className="bg-[#0F1420] border border-white/10 rounded-2xl p-3 sm:p-4 shadow-xl space-y-3">
      {/* Top control bar: Server Switcher + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Streaming servers"
        >
          {STREAMING_SERVERS.map((server) => {
            const isSelected = server.id === activeServer.id;
            return (
              <button
                key={server.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectServer(server.id)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  isSelected
                    ? 'bg-[#FFF000] border-[#FFF000] text-[#07090F] shadow-md'
                    : 'bg-[#182032] border-white/15 hover:border-white/35 text-white'
                }`}
              >
                {server.controlMode === 'shielded' ? (
                  <ShieldCheck
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? 'text-[#07090F]' : 'text-[#FFF000]'
                    }`}
                    aria-hidden="true"
                  />
                ) : (
                  <Server
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? 'text-[#07090F]' : 'text-[#FFF000]'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span>{server.shortName}</span>
              </button>
            );
          })}
        </div>

        {/* Right Actions: TV Controls + Reload Stream + Fullscreen */}
        <div className="flex items-center gap-2 ml-auto shrink-0">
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

          {/* Reload Stream Button */}
          <button
            type="button"
            onClick={onReloadStream}
            className="px-3 py-1.5 rounded-lg bg-[#182032] hover:bg-[#222d46] border border-white/15 hover:border-white/35 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Reload video stream"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
            <span className="hidden sm:inline">Reload</span>
          </button>

          {/* Fullscreen Button */}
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

      {/* Status Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8] border-t border-white/10 pt-2.5">
        <p className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-white">{activeServer.name}</span>
          <span aria-hidden="true">·</span>
          <span>{activeServer.description}</span>
        </p>
        <span className="text-[11px] font-medium text-[#CBD5E1] whitespace-nowrap">
          {activeServer.controlMode === 'shielded'
            ? 'Built-in VidSrc.buzz controls · Switch to Server 1 for LIDLFLIX controls'
            : 'LIDLFLIX Controls & Continue Watching Synced'}
        </span>
      </div>
    </div>
  );
}
