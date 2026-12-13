import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  LogOut,
  MessageSquare,
  RefreshCw,
  Send,
  Users,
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

export function WatchTogetherPanel({
  mediaType,
  tmdbId,
  season,
  episode,
  title,
  currentTimeSeconds,
  isPlaying,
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
    createRoom,
    joinRoom,
    leaveRoom,
    sendChat,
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
      // Clipboard blocked in restricted frame; ignore silently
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
      // Clipboard blocked in restricted frame; ignore silently
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    sendChat(text);
    setChatDraft('');
  };

  // Room Setup View when no Watch Together room is active
  if (!room) {
    return (
      <aside className="bg-[#0F1420] border border-white/10 rounded-2xl p-5 flex flex-col gap-5 h-full">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[#FFF000]">
              Watch Together
            </p>
            <h2 className="font-display text-lg font-bold text-white mt-0.5">
              Stream With Friends
            </h2>
          </div>
          {onCloseSetup && (
            <button
              type="button"
              onClick={onCloseSetup}
              className="text-xs text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Close
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-[#07090F] border border-white/10 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setSetupMode('create');
              setSetupError('');
            }}
            className={`py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              setupMode === 'create'
                ? 'bg-[#0050AA] text-white'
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
                ? 'bg-[#0050AA] text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Join with Code
          </button>
        </div>

        {setupMode === 'create' ? (
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Create a private room for <span className="text-white font-medium">{title}</span> and
              share the code. You control play, pause, seek, and episodes.
            </p>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#CBD5E1]">Your Name</span>
              <input
                type="text"
                maxLength={24}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Sam"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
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
              className="w-full py-2.5 px-4 rounded-xl bg-[#FFF000] hover:brightness-95 text-[#07090F] text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Creating Room...' : 'Create Watch Party Code'}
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none font-mono text-base tracking-[0.2em] uppercase text-[#FFF000] placeholder:text-[#64748B] placeholder:tracking-normal placeholder:text-sm"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#CBD5E1]">Your Name</span>
              <input
                type="text"
                maxLength={24}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Alex"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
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
              className="w-full py-2.5 px-4 rounded-xl bg-[#FFF000] hover:brightness-95 text-[#07090F] text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Joining...' : 'Join Watch Party'}
            </button>
          </form>
        )}
      </aside>
    );
  }

  // Active Watch Together Room View
  return (
    <aside className="bg-[#0F1420] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col gap-4 h-[520px] lg:h-[600px]">
      {/* Room Header & Shareable Code */}
      <div className="space-y-3 border-b border-white/10 pb-3.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider">
              <span className={connectionStatus === 'connected' ? 'text-[#FFF000]' : 'text-[#FCA5A5]'}>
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

          <button
            type="button"
            onClick={leaveRoom}
            className="px-3 py-1.5 rounded-lg bg-[#07090F] border border-white/15 hover:border-[#E60A14] text-xs font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Leave</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyCode()}
            className="flex-1 px-3 py-1.5 rounded-lg bg-[#07090F] border border-white/15 hover:border-[#FFF000] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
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
            className="flex-1 px-3 py-1.5 rounded-lg bg-[#0050AA] hover:bg-[#0060CC] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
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
          <div className="flex items-center justify-between gap-2 bg-[#07090F] border border-white/10 rounded-xl px-3 py-2">
            <span className="text-[11px] text-[#94A3B8]">
              Host controls play, seek &amp; episodes
            </span>
            <button
              type="button"
              onClick={onResyncGuest}
              className="px-2.5 py-1 rounded-md bg-[#FFF000] text-[#07090F] text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>Resync</span>
            </button>
          </div>
        )}
      </div>

      {/* Chat & Viewers Segmented Tabs */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[#07090F] border border-white/10 rounded-xl shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`py-1.5 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            activeTab === 'chat' ? 'bg-[#0050AA] text-white' : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Chat</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('viewers')}
          className={`py-1.5 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors tabular-nums ${
            activeTab === 'viewers' ? 'bg-[#0050AA] text-white' : 'text-[#94A3B8] hover:text-white'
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
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-0">
            {room.chatHistory.map((msg) =>
              msg.system ? (
                <p key={msg.id} className="text-[11px] font-mono text-[#94A3B8] text-center py-1">
                  {msg.text}
                </p>
              ) : (
                <div
                  key={msg.id}
                  className="bg-[#07090F] border border-white/5 rounded-xl px-3 py-2 space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-white truncate">
                      {msg.displayName}
                      {msg.isHost && (
                        <span className="text-[#FFF000] font-mono ml-1.5">HOST</span>
                      )}
                    </span>
                    <span className="font-mono text-[#64748B] tabular-nums shrink-0">
                      {formatMessageTime(msg.sentAtMs)}
                    </span>
                  </div>
                  <p className="text-xs text-[#E2E8F0] leading-relaxed break-words">{msg.text}</p>
                </div>
              )
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleChatSubmit} className="flex items-center gap-2 shrink-0 pt-1">
            <input
              type="text"
              maxLength={400}
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder="Send a message..."
              aria-label="Send chat message"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-xs text-white placeholder:text-[#64748B]"
            />
            <button
              type="submit"
              disabled={!chatDraft.trim()}
              aria-label="Send message"
              className="w-9 h-9 rounded-xl bg-[#FFF000] hover:brightness-95 text-[#07090F] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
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
                className="flex items-center justify-between gap-2.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#07090F] border border-white/10"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white truncate">
                    {member.displayName}
                    {isSelf ? ' (You)' : ''}
                  </p>
                </div>

                {isConfirming ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        transferHost(member.id);
                        setConfirmHostTargetId(null);
                      }}
                      className="px-2.5 py-1 rounded-md bg-[#FFF000] hover:brightness-95 text-[#07090F] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmHostTargetId(null)}
                      className="px-2.5 py-1 rounded-md bg-[#0F1420] border border-white/15 hover:border-white/35 text-[#CBD5E1] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[11px] font-mono uppercase whitespace-nowrap ${
                        member.isHost ? 'text-[#FFF000] font-bold' : 'text-[#94A3B8]'
                      }`}
                    >
                      {member.isHost ? 'Host' : 'Viewer'}
                    </span>

                    {canTransfer && (
                      <button
                        type="button"
                        onClick={() => setConfirmHostTargetId(member.id)}
                        className="px-2.5 py-1 rounded-md bg-[#0F1420] border border-white/15 hover:border-[#FFF000] text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
              Share your room code with friends. Once another viewer joins, you can pass host
              control to them here.
            </p>
          )}
        </div>
      )}
    </aside>
  );
}
