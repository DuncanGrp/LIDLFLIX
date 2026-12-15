import {
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  RotateCw,
  Server,
} from 'lucide-react';
import { getStreamingServerById } from '../utils/streamingServers';

interface ServerSelectorProps {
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
  onReloadStream,
  isFullscreen = false,
  onToggleFullscreen,
  isTv = false,
  hasPrevEpisode = false,
  hasNextEpisode = false,
  onPrevEpisode,
  onNextEpisode,
}: ServerSelectorProps) {
  const activeServer = getStreamingServerById();

  return (
    <div className="bg-[#0F1420] border border-white/10 rounded-2xl p-3 sm:p-4 shadow-xl space-y-3">
      {/* Top control bar: CineSRC Server Badge + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2.5 bg-[#182032] border border-[#FFF000]/40 text-white shadow-md">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
          </span>
          <Server className="w-4 h-4 text-[#FFF000]" />
          <span className="font-bold text-[#FFF000]">{activeServer.name}</span>
          <span className="hidden md:inline text-[11px] font-normal text-[#94A3B8]">
            ({activeServer.badge})
          </span>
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
                  className="px-2.5 py-1.5 rounded-lg bg-[#182032] border border-white/10 hover:border-white/30 disabled:opacity-30 disabled:cursor-not-allowed text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                  title="Previous Episode"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Prev</span>
                </button>
              )}
              {onNextEpisode && (
                <button
                  type="button"
                  disabled={!hasNextEpisode}
                  onClick={onNextEpisode}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0050AA] hover:bg-[#0060cc] border border-white/20 disabled:opacity-30 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  title="Next Episode"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}

          {/* Reload Stream Button */}
          <button
            type="button"
            onClick={onReloadStream}
            className="px-3 py-1.5 rounded-lg bg-[#182032] hover:bg-[#222d46] border border-white/15 hover:border-white/35 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Reload video stream"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#FFF000]" />
            <span className="hidden sm:inline">Reload</span>
          </button>

          {/* Fullscreen Button */}
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="px-3 py-1.5 rounded-lg bg-[#182032] hover:bg-[#222d46] border border-white/15 hover:border-[#FFF000] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            >
              {isFullscreen ? (
                <>
                  <Minimize className="w-3.5 h-3.5 text-[#FFF000]" />
                  <span className="hidden sm:inline">Exit Fullscreen</span>
                </>
              ) : (
                <>
                  <Maximize className="w-3.5 h-3.5 text-[#FFF000]" />
                  <span className="hidden sm:inline">Fullscreen</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between text-[11px] text-[#94A3B8] border-t border-white/5 pt-2">
        <span className="flex items-center gap-1.5">
          <span className="font-semibold text-white">Active Stream:</span>
          <span className="text-[#FFF000]">{activeServer.name}</span>
          <span className="hidden sm:inline text-[#64748B]">· {activeServer.description}</span>
        </span>
        <span className="text-[10px] font-semibold text-emerald-400 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>LIDLFLIX Controls &amp; Audio Synced</span>
        </span>
      </div>
    </div>
  );
}
