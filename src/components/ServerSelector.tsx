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
  type ServerHealthStatus,
} from '../utils/streamingServers';

interface ServerSelectorProps {
  servers?: CineSrcServerOption[];
  selectedServerId: string;
  activeSourceId: string | null;
  serverHealth?: Record<string, ServerHealthStatus>;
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
  serverHealth = {},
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

  const currentEffectiveId =
    selectedServer.id === 'auto' && activeSourceId ? activeSourceId : selectedServer.id;
  const nextRecommendedId = getNextCineSrcServerId(currentEffectiveId, servers, serverHealth);
  const nextRecommendedServer = getCineSrcServerById(nextRecommendedId, servers);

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
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-[#FFFFFF] shrink-0" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-display font-bold text-[#FFFFFF] whitespace-nowrap">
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
              className={`min-h-[42px] sm:min-h-0 min-w-[200px] sm:min-w-[250px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-between gap-3 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                dropdownOpen
                  ? 'glass-control !border-[#FFFFFF]/80 text-[#FFFFFF]'
                  : 'glass-control hover:!border-[#FFFFFF]/70 text-[#FFFFFF]'
              }`}
            >
              <span className="truncate">{dropdownSummary}</span>
              <span className="inline-flex items-center gap-1.5 text-[#B3B3B3] shrink-0">
                <span className="text-[11px] font-mono tabular-nums">{servers.length}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#FFFFFF] transition-transform duration-150 ${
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
                  const health = server.id !== 'auto' ? serverHealth[server.id] : undefined;
                  const healthLabel =
                    health === 'failed'
                      ? 'Unavailable'
                      : health === 'slow'
                        ? 'Slow'
                        : health === 'ok'
                          ? 'Healthy'
                          : null;
                  const metaParts = [
                    isPlayingNow ? 'Playing' : healthLabel,
                    server.featured && !healthLabel ? 'Featured' : null,
                    server.regionLabel || (server.flags?.includes('us') ? 'Global' : null),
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
                      className={`w-full min-h-[42px] sm:min-h-0 px-3 py-2 rounded-xl text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isSelected
                          ? 'glass-gold font-bold'
                          : isPlayingNow
                            ? 'glass-cobalt text-[#FFFFFF]'
                            : health === 'failed'
                              ? 'text-[#B3B3B3]/70 hover:bg-[#FFFFFF]/10 hover:text-[#FFFFFF]'
                              : 'text-[#D2D2D2] hover:bg-[#FFFFFF]/10 hover:text-[#FFFFFF]'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span
                          className={`text-[11px] font-mono tabular-nums w-5 shrink-0 ${
                            isSelected ? 'text-[#141414]/70' : 'text-[#808080]'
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
                                ? 'text-[#141414]/75 font-semibold'
                                : isPlayingNow
                                  ? 'text-[#FFFFFF] font-medium'
                                  : health === 'failed'
                                    ? 'text-[#FCA5A5]'
                                    : health === 'slow'
                                      ? 'text-amber-300'
                                      : health === 'ok'
                                        ? 'text-emerald-400'
                                        : 'text-[#B3B3B3]'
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
            onClick={() => onSelectServer(nextRecommendedId)}
            className="min-h-[42px] sm:min-h-0 px-3.5 py-2 rounded-xl glass-control hover:!border-[#FFFFFF]/80 text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title={`Switch to ${nextRecommendedServer.name}`}
          >
            <SkipForward className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
            <span>Try {nextRecommendedServer.name}</span>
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
                  className="min-h-[42px] sm:min-h-0 px-3 py-2 rounded-xl glass-control disabled:opacity-30 disabled:cursor-not-allowed text-[#FFFFFF] text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  title="Previous Episode (P)"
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
                  className="min-h-[42px] sm:min-h-0 px-3 py-2 rounded-xl glass-cobalt disabled:opacity-30 disabled:cursor-not-allowed text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  title="Next Episode (N)"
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
              className={`min-h-[42px] sm:min-h-0 px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                streamMenuUnlocked
                  ? 'glass-cobalt !border-[#FFFFFF]/80 text-[#FFFFFF]'
                  : 'glass-control hover:!border-[#FFFFFF]/80 text-[#D2D2D2] hover:text-[#FFFFFF]'
              }`}
              title={
                streamMenuUnlocked
                  ? 'Player unlocked. Click inside the video to access CineSRC native server gear, or click here to lock LIDLFLIX controls'
                  : 'Unlock CineSRC native player menu to view internal server list and stream qualities'
              }
            >
              <Sliders className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
              <span>{streamMenuUnlocked ? 'Lock Controls' : 'Native Menu'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReloadStream}
            className="min-h-[42px] sm:min-h-0 px-3 py-2 rounded-xl glass-control text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Reload video stream"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
            <span className="hidden sm:inline">Reload</span>
          </button>

          {onReportStream && (
            <button
              type="button"
              onClick={onReportStream}
              className="min-h-[42px] sm:min-h-0 px-3 py-2 rounded-xl glass-control hover:!border-[#E61E2A]/70 text-[#FCA5A5] hover:text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              title="Report broken stream to Admin"
            >
              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Report</span>
            </button>
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="min-h-[42px] sm:min-h-0 px-3 py-2 rounded-xl glass-control hover:!border-[#FFFFFF]/80 text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              title={isFullscreen ? 'Exit Fullscreen (F)' : 'Enter Fullscreen (F)'}
            >
              {isFullscreen ? (
                <>
                  <Minimize className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
                  <span className="hidden sm:inline">Exit Fullscreen</span>
                </>
              ) : (
                <>
                  <Maximize className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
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
          <div className="glass-surface !border-[#E61E2A]/60 rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2.5 text-[#D2D2D2]">
            <Info className="w-4 h-4 text-[#FFFFFF] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p>
                Requested <strong className="text-[#FFFFFF]">{selectedServer.name}</strong> had no
                available stream for this title. Routed to{' '}
                <strong className="text-[#FFFFFF]">{activeDisplayName}</strong> for uninterrupted
                playback.
              </p>
            </div>
          </div>
        )}

      {/* Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#B3B3B3] border-t border-[#FFFFFF]/10 pt-2">
        <span>
          {selectedServer.id !== 'auto'
            ? `Requested: ${selectedServer.name} · Active: ${activeDisplayName || 'Connecting...'}${
                Boolean(activeSourceId) && activeSourceId !== selectedServer.id
                  ? ' (Fallback)'
                  : activeSourceId === selectedServer.id
                    ? ' (Matched)'
                    : ''
              }`
            : activeDisplayName
              ? `Playing on ${activeDisplayName} · Auto Best Available`
              : `${servers.length} servers available · Switch anytime if a stream stalls`}
        </span>
        <span className="hidden md:inline text-[#B3B3B3] font-mono text-[10px]">
          Space Play · ←/→ 10s · F Fullscreen{isTv ? ' · E Episodes · N Next' : ''}
        </span>
      </div>
    </div>
  );
}
