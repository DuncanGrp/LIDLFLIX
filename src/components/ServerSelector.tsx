import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  RotateCw,
  Server,
  Sparkles,
} from 'lucide-react';
import {
  getStreamingServerById,
  STREAMING_SERVERS,
  StreamingServer,
} from '../utils/streamingServers';

interface ServerSelectorProps {
  selectedServerId: string;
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
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const activeServer = getStreamingServerById(selectedServerId);

  // Click outside to close dropdown
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handlePickServer = (server: StreamingServer) => {
    onSelectServer(server.id);
    setIsOpen(false);
  };

  return (
    <div className="bg-[#0F1420] border border-white/10 rounded-2xl p-3 sm:p-4 shadow-xl space-y-3">
      {/* Top control bar: Server Dropdown Button + Quick Pills + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Server Dropdown Button */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2.5 transition-all shadow-md cursor-pointer border ${
              isOpen
                ? 'bg-[#0050AA] border-[#FFF000] text-white ring-2 ring-[#FFF000]/30'
                : 'bg-[#182032] hover:bg-[#1f2a42] border-white/20 hover:border-[#FFF000] text-white'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <Server className="w-4 h-4 text-[#FFF000]" />
              <span>Server:</span>
              <span className="font-bold text-[#FFF000]">{activeServer.shortName}</span>
              <span className="hidden md:inline text-[11px] font-normal text-[#94A3B8]">
                ({activeServer.badge})
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#CBD5E1] transition-transform duration-200 ${
                isOpen ? 'rotate-180 text-[#FFF000]' : ''
              }`}
            />
          </button>

          {/* Dropdown Menu */}
          {isOpen && (
            <div
              role="listbox"
              aria-label="Streaming Servers"
              className="absolute left-0 top-full mt-2 z-50 w-80 sm:w-96 bg-[#0B0F19] border border-white/20 rounded-2xl shadow-2xl p-2.5 space-y-1.5 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150"
            >
              <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#FFF000]" />
                    <span>Streaming Servers</span>
                  </h3>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    If stream fails or buffers, select an alternative host.
                  </p>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#FFF000]/10 text-[#FFF000] border border-[#FFF000]/25 font-bold">
                  {STREAMING_SERVERS.length} Servers
                </span>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-1 py-1 pr-1 custom-scrollbar">
                {STREAMING_SERVERS.map((server) => {
                  const isSelected = server.id === selectedServerId;
                  return (
                    <button
                      key={server.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handlePickServer(server)}
                      className={`w-full text-left p-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer border ${
                        isSelected
                          ? 'bg-[#0050AA]/30 border-[#FFF000] text-white shadow-sm'
                          : 'hover:bg-white/5 border-transparent text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-[#FFF000] text-[#07090F]'
                            : 'bg-white/10 text-white'
                        }`}
                      >
                        {server.number}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`font-semibold text-xs sm:text-sm truncate ${
                              isSelected ? 'text-[#FFF000]' : 'text-white'
                            }`}
                          >
                            {server.name}
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0 ${
                              isSelected
                                ? 'bg-[#FFF000]/20 text-[#FFF000]'
                                : 'bg-white/10 text-[#94A3B8]'
                            }`}
                          >
                            {server.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8] mt-0.5 line-clamp-1 leading-normal">
                          {server.description}
                        </p>
                      </div>

                      {isSelected && (
                        <Check className="w-4 h-4 text-[#FFF000] shrink-0 mt-1" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="px-3 py-1.5 border-t border-white/10 text-[11px] text-[#94A3B8] flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-[#FFF000] shrink-0" />
                <span>Servers use separate CDNs. Try Server 2 or 3 if Server 1 stalls.</span>
              </div>
            </div>
          )}
        </div>

        {/* Quick Server Switch Pills (Instant 1-Click Tap) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 max-w-full">
          {STREAMING_SERVERS.map((server) => {
            const isSelected = server.id === selectedServerId;
            return (
              <button
                key={server.id}
                type="button"
                onClick={() => onSelectServer(server.id)}
                title={`${server.name} — ${server.description}`}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-[#FFF000] border-[#FFF000] text-[#07090F] shadow-md font-bold'
                    : 'bg-[#182032] hover:bg-[#222d46] border-white/10 hover:border-white/30 text-[#CBD5E1]'
                }`}
              >
                {server.shortName}
              </button>
            );
          })}
        </div>

        {/* Right Actions: Reload Stream + Fullscreen + TV Controls */}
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

      {/* Helpful banner for users */}
      <div className="flex items-center justify-between text-[11px] text-[#94A3B8] border-t border-white/5 pt-2">
        <span className="flex items-center gap-1.5">
          <span className="font-semibold text-white">Current Source:</span>
          <span className="text-[#FFF000]">{activeServer.name}</span>
          <span className="hidden sm:inline text-[#64748B]">· {activeServer.description}</span>
        </span>
        <span className="text-[10px] text-[#64748B]">
          {activeServer.isCineSrc ? 'LIDLFLIX Sync Enabled' : 'Alternative Host Active'}
        </span>
      </div>
    </div>
  );
}
