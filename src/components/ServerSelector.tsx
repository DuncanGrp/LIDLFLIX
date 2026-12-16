import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flag,
  Info,
  Maximize,
  Minimize,
  RotateCw,
  Server,
  SkipForward,
  Sliders,
} from 'lucide-react';
import {
  CINESRC_AUTO_SERVER,
  CINESRC_SERVERS,
  CineSrcServerOption,
  getCineSrcServerById,
  getNextCineSrcServerId,
} from '../utils/streamingServers';

interface ServerSelectorProps {
  servers?: CineSrcServerOption[];
  selectedServerId: string;
  activeSourceId: string | null;
  streamMenuUnlocked?: boolean;
  onToggleStreamMenu?: () => void;
  onSelectServer: (serverId: string) => void;
  onReloadStream: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  isTv?: boolean;
  hasPrevEpisode?: boolean;
  hasNextEpisode?: boolean;
  onPrevEpisode?: () => void;
  onNextEpisode?: () => void;
  onReportStream?: () => void;
}

export function ServerSelector({
  servers = CINESRC_SERVERS,
  selectedServerId,
  activeSourceId,
  streamMenuUnlocked = false,
  onToggleStreamMenu,
  onSelectServer,
  onReloadStream,
  isFullscreen = false,
  onToggleFullscreen,
  isTv = false,
  hasPrevEpisode = false,
  hasNextEpisode = false,
  onPrevEpisode,
  onNextEpisode,
  onReportStream,
}: ServerSelectorProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedServer = getCineSrcServerById(selectedServerId, servers);
  const activeSource = activeSourceId ? getCineSrcServerById(activeSourceId, servers) : null;
  const activeDisplayName =
    activeSource && activeSource.id !== 'auto' ? activeSource.name : activeSourceId || null;

  useEffect(() => {
    if (!dropdownOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [dropdownOpen]);

  const dropdownSummary =
    selectedServer.id === 'auto'
      ? activeDisplayName
        ? `Auto · ${activeDisplayName}`
        : 'Auto (Best Available)'
      : selectedServer.regionLabel
        ? `${selectedServer.name} (${selectedServer.regionLabel})`
        : selectedServer.name;

  const allOptions: CineSrcServerOption[] = [CINESRC_AUTO_SERVER, ...servers];

  return (
    <div className="glass-surface rounded-2xl p-3 sm:p-4 space-y-3">
      {/* Main Bar: Dropdown List + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-[#FFF000] shrink-0" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-display font-bold text-white whitespace-nowrap">
              Server
            </span>
          </div>

          {/* Custom Full Server Dropdown List */}
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={dropdownOpen}
              onClick={() => setDropdownOpen((prev) => !prev)}
              className={`min-w-[220px] sm:min-w-[260px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-between gap-3 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                dropdownOpen
                  ? 'glass-control !border-[#FFF000]/80 text-white'
                  : 'glass-control hover:!border-[#FFF000]/70 text-white'
              }`}
            >
              <span className="truncate">{dropdownSummary}</span>
              <span className="inline-flex items-center gap-1.5 text-[#94A3B8] shrink-0">
                <span className="text-[11px] font-mono tabular-nums">{servers.length}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#FFF000] transition-transform duration-150 ${
                    dropdownOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </span>
            </button>

            {dropdownOpen && (
              <div
                role="listbox"
                aria-label="Choose a CineSRC server"
                className="absolute left-0 top-full mt-2 z-50 w-72 sm:w-80 max-h-80 overflow-y-auto rounded-2xl glass-elevated p-1.5 space-y-0.5"
              >
                {allOptions.map((server, idx) => {
                  const isSelected = server.id === selectedServer.id;
                  const isPlayingNow =
                    server.id !== 'auto' && activeSourceId === server.id;
                  const metaParts = [
                    server.featured ? 'Featured' : null,
                    server.regionLabel || (server.flags?.includes('us') ? 'Global' : null),
                    isPlayingNow ? 'Playing' : null,
                  ].filter(Boolean);

                  return (
                    <button
                      key={server.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setDropdownOpen(false);
                        onSelectServer(server.id);
                      }}
                      className={`w-full px-3 py-2 rounded-xl text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isSelected
                          ? 'glass-gold font-bold'
                          : isPlayingNow
                            ? 'glass-cobalt text-white'
                            : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span
                          className={`text-[11px] font-mono tabular-nums w-5 shrink-0 ${
                            isSelected ? 'text-[#07090F]/70' : 'text-[#64748B]'
                          }`}
                        >
                          {server.id === 'auto' ? '--' : String(idx).padStart(2, '0')}
                        </span>
                        <span className="text-xs font-semibold truncate">{server.name}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {metaParts.length > 0 && (
                          <span
                            className={`text-[11px] whitespace-nowrap ${
                              isSelected
                                ? 'text-[#07090F]/75 font-semibold'
                                : isPlayingNow
                                  ? 'text-[#FFF000] font-medium'
                                  : 'text-[#94A3B8]'
                            }`}
                          >
                            {metaParts.join(' · ')}
                          </span>
                        )}
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              onSelectServer(
                getNextCineSrcServerId(
                  selectedServer.id === 'auto' && activeSourceId
                    ? activeSourceId
                    : selectedServer.id,
                  servers
                )
              )
            }
            className="px-3 py-2 rounded-xl glass-control hover:!border-[#FFF000]/80 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Switch to the next CineSRC server"
          >
            <SkipForward className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
            <span>Try Next Server</span>
          </button>
        </div>

        {/* Right Actions: TV Controls + Reload + Fullscreen */}
        <div className="flex flex-wrap items-center gap-2 ml-auto shrink-0">
          {isTv && (
            <>
              {onPrevEpisode && (
                <button
                  type="button"
                  disabled={!hasPrevEpisode}
                  onClick={onPrevEpisode}
                  className="px-2.5 py-2 rounded-xl glass-control disabled:opacity-30 disabled:cursor-not-allowed text-white text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
                  className="px-2.5 py-2 rounded-xl glass-cobalt disabled:opacity-30 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  title="Next Episode"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </>
          )}

          {onToggleStreamMenu && (
            <button
              type="button"
              onClick={onToggleStreamMenu}
              className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                streamMenuUnlocked
                  ? 'glass-cobalt !border-[#FFF000]/80 text-white'
                  : 'glass-control hover:!border-[#FFF000]/80 text-[#CBD5E1] hover:text-white'
              }`}
              title={
                streamMenuUnlocked
                  ? 'Player unlocked. Click inside the video to access CineSRC native server gear, or click here to lock Lidlflix controls'
                  : 'Unlock CineSRC native player menu to view internal server list and stream qualities'
              }
            >
              <Sliders className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
              <span>{streamMenuUnlocked ? 'Lock Controls' : 'Unlock Player Menu'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReloadStream}
            className="px-3 py-2 rounded-xl glass-control text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Reload video stream"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
            <span className="hidden sm:inline">Reload</span>
          </button>

          {onReportStream && (
            <button
              type="button"
              onClick={onReportStream}
              className="px-3 py-2 rounded-xl glass-control hover:!border-[#E60A14]/70 text-[#FCA5A5] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              title="Report broken stream to Admin"
            >
              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Report Issue</span>
            </button>
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="px-3 py-2 rounded-xl glass-control hover:!border-[#FFF000]/80 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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

      {/* Fallback explanation banner if requested server lacked streams for this title */}
      {Boolean(activeSourceId) &&
        selectedServer.id !== 'auto' &&
        activeSourceId !== selectedServer.id && (
          <div className="glass-surface !border-[#0050AA]/60 rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2.5 text-[#CBD5E1]">
            <Info className="w-4 h-4 text-[#FFF000] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p>
                Requested <strong className="text-white">{selectedServer.name}</strong> had no
                available stream for this title. CineSRC automatically routed to{' '}
                <strong className="text-[#FFF000]">{activeDisplayName}</strong> for uninterrupted
                playback.
              </p>
              <p className="text-[11px] text-[#94A3B8]">
                You can try another server from the dropdown, or click{' '}
                <strong className="text-white">Unlock Player Menu</strong> above to access
                CineSRC&#39;s native source drawer directly.
              </p>
            </div>
          </div>
        )}

      {/* Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8] border-t border-white/10 pt-2">
        <span>
          {selectedServer.id !== 'auto'
            ? `Requested: ${selectedServer.name} · Active: ${activeDisplayName || 'Connecting...'} ${
                Boolean(activeSourceId) && activeSourceId !== selectedServer.id
                  ? '(Fallback)'
                  : activeSourceId === selectedServer.id
                    ? '(Matched)'
                    : ''
              }`
            : activeDisplayName
              ? `Playing on ${activeDisplayName} (Auto Best Available)`
              : `Choose any of ${servers.length} CineSRC servers from the dropdown if a stream stalls`}
        </span>
        <span className="text-emerald-400 font-medium whitespace-nowrap">
          LIDLFLIX Controls &amp; Continue Watching Synced
        </span>
      </div>
    </div>
  );
}
