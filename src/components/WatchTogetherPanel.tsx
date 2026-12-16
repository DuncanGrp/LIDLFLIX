import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Link2,
  LogOut,
  MessageSquare,
  RefreshCw,
  Send,
  Users,
  X,
} from 'lucide-react';
import { useWatchParty } from '../context/WatchPartyContext';
import type { WatchPartyMediaType, WatchPartyRoomState } from '../types/watchParty';

interface WatchTogetherPanelProps {
  mediaType: WatchPartyMediaType;
  tmdbId: number;
  season: number;
  episode: number;
  title: string;
  currentTimeSeconds: number;
  isPlaying: boolean;
  isMobileSheet?: boolean;
  onCloseMobileSheet?: () => void;
  onResyncGuest: () => void;
  onJoinedRoom: (room: WatchPartyRoomState) => void;
  onCloseSetup?: () => void;
}

function formatMessageTime(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function getAvatarInitial(name: string): string {
  return (name.trim()[0] || '?').toUpperCase();
}

const AVATAR_BG_GRADIENTS = [
  'from-blue-600 to-indigo-700',
  'from-emerald-600 to-teal-700',
  'from-amber-500 to-orange-600',
  'from-purple-600 to-pink-700',
  'from-cyan-600 to-blue-700',
  'from-rose-600 to-red-700',
];

function getAvatarGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const idx = Math.abs(hash) % AVATAR_BG_GRADIENTS.length;
  return AVATAR_BG_GRADIENTS[idx];
}

const QUICK_EMOJIS = ['❤️', '😂', '😮', '🔥', '👏', '🍿'] as const;

export function WatchTogetherPanel({
  mediaType,
  tmdbId,
  season,
  episode,
  title,
  currentTimeSeconds,
  isPlaying,
  isMobileSheet = false,
  onCloseMobileSheet,
  onResyncGuest,
  onJoinedRoom,
  onCloseSetup,
}: WatchTogetherPanelProps) {
  const {
    room,
    memberId,
    isHost,
    connectionStatus,
    partyError,
    savedDisplayName,
    typingDisplayNames,
    createRoom,
    joinRoom,
    leaveRoom,
    sendChat,
    sendReaction,
    sendTyping,
    transferHost,
    clearPartyError,
  } = useWatchParty();

  const [setupMode, setSetupMode] = useState<'create' | 'join'>('create');
  const [nameInput, setNameInput] = useState(savedDisplayName || '');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [setupError, setSetupError] = useState('');
  const [busy, setBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<'chat' | 'viewers'>('chat');
  const [chatDraft, setChatDraft] = useState('');
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [confirmHostTargetId, setConfirmHostTargetId] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (savedDisplayName && !nameInput) {
      setNameInput(savedDisplayName);
    }
  }, [savedDisplayName, nameInput]);

  useEffect(() => {
    if (activeTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [room?.chatHistory.length, activeTab]);

  useEffect(() => {
    if (!copiedType) return;
    const t = window.setTimeout(() => setCopiedType(null), 2000);
    return () => window.clearTimeout(t);
  }, [copiedType]);

  useEffect(() => {
    if (!isHost || activeTab !== 'viewers' || !room) {
      setConfirmHostTargetId(null);
      return;
    }
    if (confirmHostTargetId && !room.members.some((m) => m.id === confirmHostTargetId)) {
      setConfirmHostTargetId(null);
    }
  }, [activeTab, confirmHostTargetId, isHost, room]);

  const handleDraftChange = (val: string) => {
    setChatDraft(val);
    sendTyping(true);
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = window.setTimeout(() => {
      sendTyping(false);
      typingTimeoutRef.current = null;
    }, 2000);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    if (!cleanName) {
      setSetupError('Enter your display name to start a Watch Together room.');
      return;
    }

    setBusy(true);
    setSetupError('');
    clearPartyError();
    try {
      await createRoom({
        displayName: cleanName,
        mediaType,
        tmdbId,
        season,
        episode,
        title,
        playbackSeconds: currentTimeSeconds,
        isPlaying,
      });
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : 'Unable to start room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanCode = joinCodeInput.toUpperCase().replace(/[^A-Z0-9]/g, '').trim();
    if (cleanCode.length < 4) {
      setSetupError('Enter a valid Watch Together code.');
      return;
    }
    if (!cleanName) {
      setSetupError('Enter your display name.');
      return;
    }

    setBusy(true);
    setSetupError('');
    clearPartyError();
    try {
      const joined = await joinRoom(cleanCode, cleanName);
      onJoinedRoom(joined);
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : 'Unable to join room.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedType('code');
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleCopyInviteLink = async () => {
    if (!room) return;
    const targetHash =
      room.mediaType === 'tv'
        ? `#/watch/tv/${room.tmdbId}?s=${room.season}&e=${room.episode}&party=${room.code}`
        : `#/watch/movie/${room.tmdbId}?party=${room.code}`;
    const url = `${window.location.origin}${window.location.pathname}${targetHash}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedType('link');
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    sendTyping(false);
    sendChat(text);
    setChatDraft('');
  };

  const containerClasses = isMobileSheet
    ? 'glass-elevated rounded-t-3xl border-t border-x border-white/20 p-5 flex flex-col gap-4 max-h-[82vh] h-[560px] shadow-2xl'
    : 'glass-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-4 h-[560px] lg:h-[620px] shadow-xl';

  // Room Setup View when no Watch Together room is active
  if (!room) {
    return (
      <aside className={containerClasses}>
        {isMobileSheet && (
          <div className="w-12 h-1 bg-white/30 rounded-full mx-auto -mt-1 mb-1 shrink-0" />
        )}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[#FFF000]">
              Watch Together
            </p>
            <h2 className="font-display text-lg font-bold text-white mt-0.5">
              Stream With Friends
            </h2>
          </div>
          {(onCloseSetup || onCloseMobileSheet) && (
            <button
              type="button"
              onClick={onCloseMobileSheet || onCloseSetup}
              className="w-8 h-8 rounded-xl glass-control text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Close setup panel"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 glass-control rounded-xl">
          <button
            type="button"
            onClick={() => {
              setSetupMode('create');
              setSetupError('');
            }}
            className={`py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              setupMode === 'create'
                ? 'glass-cobalt text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Host a Room
          </button>
          <button
            type="button"
            onClick={() => {
              setSetupMode('join');
              setSetupError('');
            }}
            className={`py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              setupMode === 'join'
                ? 'glass-cobalt text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Join with Code
          </button>
        </div>

        {setupMode === 'create' ? (
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Create a private synced theater for <span className="text-white font-medium">{title}</span>.
              You control play, pause, seek, and episodes for everyone.
            </p>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#CBD5E1]">Your Display Name</span>
              <input
                type="text"
                maxLength={24}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Sam"
                className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
              />
            </label>

            {(setupError || partyError) && (
              <p role="alert" className="text-xs text-[#FCA5A5]">
                {setupError || partyError}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-xl glass-gold text-sm font-bold cursor-pointer disabled:opacity-60 transition-transform active:scale-95"
            >
              {busy ? 'Creating Room...' : 'Start Watch Party'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleJoinSubmit} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#CBD5E1]">Room Code</span>
              <input
                type="text"
                maxLength={10}
                value={joinCodeInput}
                onChange={(e) =>
                  setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                }
                placeholder="e.g. K7M9P2"
                className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#0050AA] focus:outline-none font-mono text-base tracking-[0.2em] uppercase text-[#FFF000] placeholder:text-[#64748B] placeholder:tracking-normal placeholder:text-sm"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#CBD5E1]">Your Display Name</span>
              <input
                type="text"
                maxLength={24}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Alex"
                className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
              />
            </label>

            {(setupError || partyError) && (
              <p role="alert" className="text-xs text-[#FCA5A5]">
                {setupError || partyError}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-xl glass-gold text-sm font-bold cursor-pointer disabled:opacity-60 transition-transform active:scale-95"
            >
              {busy ? 'Joining Room...' : 'Join Watch Party'}
            </button>
          </form>
        )}
      </aside>
    );
  }

  // Active Watch Together Room View
  return (
    <aside className={containerClasses}>
      {isMobileSheet && (
        <div className="w-12 h-1 bg-white/30 rounded-full mx-auto -mt-1 mb-1 shrink-0" />
      )}

      {/* Room Header & Shareable Code */}
      <div className="space-y-3 border-b border-white/10 pb-3.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider">
              <span
                className={`inline-flex items-center gap-1.5 ${
                  connectionStatus === 'connected' ? 'text-[#FFF000]' : 'text-[#FCA5A5]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    connectionStatus === 'connected'
                      ? 'bg-[#FFF000] animate-pulse'
                      : 'bg-[#FCA5A5]'
                  }`}
                />
                {connectionStatus === 'connected'
                  ? 'Live Sync'
                  : connectionStatus === 'reconnecting'
                    ? 'Reconnecting'
                    : 'Connecting'}
              </span>
              <span aria-hidden="true" className="text-[#64748B]">
                ·
              </span>
              <span className="text-[#94A3B8]">{isHost ? 'Host' : 'Guest'}</span>
            </div>
            <p className="font-mono text-xl font-bold tracking-[0.18em] text-white tabular-nums mt-0.5">
              {room.code}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isMobileSheet && onCloseMobileSheet && (
              <button
                type="button"
                onClick={onCloseMobileSheet}
                className="w-8 h-8 rounded-xl glass-control text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
                aria-label="Minimize sheet"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={leaveRoom}
              className="px-3 py-1.5 rounded-xl glass-control hover:!border-[#E60A14] text-xs font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Leave</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyCode()}
            className="flex-1 px-3 py-1.5 rounded-xl glass-control hover:!border-[#FFF000]/80 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            {copiedType === 'code' ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                <span>Code Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                <span>Copy Code</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleCopyInviteLink()}
            className="flex-1 px-3 py-1.5 rounded-xl glass-cobalt text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-transform active:scale-95"
          >
            {copiedType === 'link' ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Link Copied</span>
              </>
            ) : (
              <>
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Invite Link</span>
              </>
            )}
          </button>
        </div>

        {!isHost && (
          <div className="flex items-center justify-between gap-2 glass-control rounded-xl px-3 py-2">
            <span className="text-[11px] text-[#94A3B8]">
              Host controls stream &amp; episode
            </span>
            <button
              type="button"
              onClick={onResyncGuest}
              className="px-2.5 py-1 rounded-lg glass-gold text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-95"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>Resync</span>
            </button>
          </div>
        )}
      </div>

      {/* Segmented Tabs: Chat | Viewers */}
      <div className="grid grid-cols-2 gap-1 p-1 glass-control rounded-xl shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`py-1.5 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            activeTab === 'chat' ? 'glass-cobalt text-white' : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Chat</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('viewers')}
          className={`py-1.5 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
            activeTab === 'viewers' ? 'glass-cobalt text-white' : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Viewers ({room.members.length})</span>
        </button>
      </div>

      {partyError && (
        <p role="alert" className="text-xs text-[#FCA5A5] shrink-0">
          {partyError}
        </p>
      )}

      {/* Tab Body */}
      {activeTab === 'chat' ? (
        <>
          <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-0">
            {room.chatHistory.map((msg, idx) => {
              if (msg.system) {
                return (
                  <p
                    key={msg.id}
                    className="text-[11px] font-mono text-[#94A3B8] text-center py-1 border-y border-white/5"
                  >
                    {msg.text}
                  </p>
                );
              }

              const prevMsg = room.chatHistory[idx - 1];
              const isGrouped =
                prevMsg &&
                !prevMsg.system &&
                prevMsg.memberId === msg.memberId &&
                msg.sentAtMs - prevMsg.sentAtMs < 180_000;

              return (
                <div
                  key={msg.id}
                  className={`space-y-1 ${isGrouped ? 'pl-8' : 'pt-1'}`}
                >
                  {!isGrouped && (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div
                          className={`w-5 h-5 rounded-full bg-gradient-to-br ${getAvatarGradient(
                            msg.displayName
                          )} flex items-center justify-center text-[10px] font-bold text-white shrink-0`}
                        >
                          {getAvatarInitial(msg.displayName)}
                        </div>
                        <span className="font-semibold text-white truncate">
                          {msg.displayName}
                        </span>
                        {msg.isHost && (
                          <span className="inline-flex items-center gap-0.5 text-[#FFF000] text-[10px] font-mono font-bold bg-[#FFF000]/10 border border-[#FFF000]/30 px-1 rounded">
                            <Crown className="w-2.5 h-2.5" />
                            <span>HOST</span>
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[#64748B] tabular-nums shrink-0">
                        {formatMessageTime(msg.sentAtMs)}
                      </span>
                    </div>
                  )}
                  <div className="glass-control rounded-xl px-3 py-1.5 text-xs text-[#E2E8F0] leading-relaxed break-words">
                    {msg.text}
                  </div>
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          {/* Typing Indicator */}
          {typingDisplayNames.length > 0 && (
            <div className="flex items-center gap-1.5 px-2 text-[11px] text-[#CBD5E1] shrink-0">
              <span className="inline-flex gap-1 items-center">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FFF000] animate-bounce" />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#FFF000] animate-bounce"
                  style={{ animationDelay: '150ms' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#FFF000] animate-bounce"
                  style={{ animationDelay: '300ms' }}
                />
              </span>
              <span className="italic truncate">
                {typingDisplayNames.length === 1
                  ? `${typingDisplayNames[0]} is typing...`
                  : `${typingDisplayNames.slice(0, 2).join(', ')} are typing...`}
              </span>
            </div>
          )}

          {/* Quick Emoji Reaction Strip & Chat Composer */}
          <div className="space-y-2 shrink-0 pt-1">
            <div className="flex items-center justify-between gap-1 overflow-x-auto pb-0.5">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => sendReaction(emoji)}
                  className="flex-1 min-w-[36px] py-1 rounded-lg glass-control hover:!border-[#FFF000]/80 flex items-center justify-center text-sm cursor-pointer transition-transform active:scale-95"
                  aria-label={`React ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <form onSubmit={handleChatSubmit} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={400}
                value={chatDraft}
                onChange={(e) => handleDraftChange(e.target.value)}
                placeholder="Message room..."
                aria-label="Send chat message"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl glass-control focus:!border-[#0050AA] focus:outline-none text-xs text-white placeholder:text-[#64748B]"
              />
              <button
                type="submit"
                disabled={!chatDraft.trim()}
                aria-label="Send message"
                className="w-9 h-9 rounded-xl glass-gold flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 transition-transform active:scale-95"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-0">
          {room.members.map((member) => {
            const isSelf = member.id === memberId;
            const canTransfer = isHost && !isSelf && !member.isHost;
            const isConfirming = canTransfer && confirmHostTargetId === member.id;

            return (
              <div
                key={member.id}
                className="flex items-center justify-between gap-2.5 min-h-[48px] px-3 py-2 rounded-xl glass-control"
              >
                <div className="min-w-0 flex-1 flex items-center gap-2.5">
                  <div
                    className={`w-7 h-7 rounded-full bg-gradient-to-br ${getAvatarGradient(
                      member.displayName
                    )} flex items-center justify-center text-xs font-bold text-white shrink-0 ${
                      member.isHost ? 'ring-2 ring-[#FFF000]' : ''
                    }`}
                  >
                    {getAvatarInitial(member.displayName)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {member.displayName}
                      {isSelf ? ' (You)' : ''}
                    </p>
                  </div>
                </div>

                {isConfirming ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        transferHost(member.id);
                        setConfirmHostTargetId(null);
                      }}
                      className="px-2.5 py-1 rounded-lg glass-gold text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmHostTargetId(null)}
                      className="px-2.5 py-1 rounded-lg glass-control text-[#CBD5E1] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[11px] font-mono uppercase whitespace-nowrap inline-flex items-center gap-1 ${
                        member.isHost ? 'text-[#FFF000] font-bold' : 'text-[#94A3B8]'
                      }`}
                    >
                      {member.isHost && <Crown className="w-3 h-3" />}
                      <span>{member.isHost ? 'Host' : 'Viewer'}</span>
                    </span>

                    {canTransfer && (
                      <button
                        type="button"
                        onClick={() => setConfirmHostTargetId(member.id)}
                        className="px-2.5 py-1 rounded-lg glass-control hover:!border-[#FFF000]/80 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        Make Host
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {isHost && room.members.length === 1 && (
            <p className="text-xs text-[#94A3B8] leading-relaxed pt-2 px-1">
              Invite friends with your room code. As soon as another viewer joins, you can pass host
              controls to them here anytime.
            </p>
          )}
        </div>
      )}
    </aside>
  );
}
