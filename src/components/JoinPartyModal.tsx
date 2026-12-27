import React, { useEffect, useState } from 'react';
import { Crown, Film, LogIn, ShieldAlert, Tv, UserPlus, Users, X } from 'lucide-react';
import { Day1Badge } from './Day1Badge';
import { VerifiedBadge } from './VerifiedBadge';
import {
  resolveFinderThumbUrl,
  WatchPartyTitleFinder,
  type WatchPartyTitleSelection,
} from './WatchPartyTitleFinder';
import { useAccount } from '../context/AccountContext';
import { useWatchParty } from '../context/WatchPartyContext';
import type { WatchPartyRoomState } from '../types/watchParty';

interface JoinPartyModalProps {
  onJoinedRoom: (room: WatchPartyRoomState) => void;
  onDismissInvite?: () => void;
}

function getInitial(name: string): string {
  return (name.trim()[0] || '?').toUpperCase();
}

export function JoinPartyModal({ onJoinedRoom, onDismissInvite }: JoinPartyModalProps) {
  const { user, authChecking, openAuthModal } = useAccount();
  const {
    isJoinModalOpen,
    prefillCode,
    partyError,
    accountDisplayName,
    closeJoinModal,
    clearPartyError,
    joinRoom,
    createRoom,
  } = useWatchParty();

  const [mode, setMode] = useState<'host' | 'join'>(() => (prefillCode ? 'join' : 'host'));
  const [codeInput, setCodeInput] = useState('');
  const [selectedTitle, setSelectedTitle] = useState<WatchPartyTitleSelection | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleDismiss = () => {
    if (submitting) return;
    closeJoinModal();
    onDismissInvite?.();
  };

  useEffect(() => {
    if (!isJoinModalOpen) return;
    if (prefillCode) {
      setMode('join');
      setCodeInput(prefillCode);
    } else {
      setMode('host');
      setCodeInput('');
    }
    setErrorMsg(partyError || '');
  }, [isJoinModalOpen, prefillCode, partyError]);

  useEffect(() => {
    if (!isJoinModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        closeJoinModal();
        onDismissInvite?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isJoinModalOpen, submitting, closeJoinModal, onDismissInvite]);

  if (!isJoinModalOpen) return null;

  const isSignedIn = Boolean(user && accountDisplayName);

  const handleHostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      closeJoinModal();
      openAuthModal('login');
      return;
    }
    if (!selectedTitle) {
      setErrorMsg('Search and select a movie, TV show, or body cam to start hosting.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const room = await createRoom({
        mediaType: selectedTitle.mediaType,
        tmdbId: selectedTitle.mediaType === 'bodycam' ? 0 : selectedTitle.tmdbId,
        ...(selectedTitle.mediaType === 'bodycam' && selectedTitle.videoId
          ? { videoId: selectedTitle.videoId }
          : {}),
        season: 1,
        episode: 1,
        title: selectedTitle.title,
        posterPath: selectedTitle.posterPath,
        playbackSeconds: 0,
        isPlaying: true,
      });
      onJoinedRoom(room);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to create Watch Together room.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      closeJoinModal();
      openAuthModal('login');
      return;
    }
    const cleanCode = codeInput.toUpperCase().replace(/[^A-Z0-9]/g, '').trim();
    if (cleanCode.length < 4) {
      setErrorMsg('Enter the Watch Together room code from your friend.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    clearPartyError();
    try {
      const joinedRoom = await joinRoom(cleanCode);
      onJoinedRoom(joinedRoom);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to join that Watch Together room.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const selectedPosterUrl = selectedTitle
    ? resolveFinderThumbUrl(selectedTitle.posterPath)
    : '';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="watch-together-title"
      onClick={handleDismiss}
    >
      <div
        className={`w-full ${
          isSignedIn && mode === 'host' ? 'max-w-lg' : 'max-w-md'
        } glass-elevated rounded-3xl p-6 sm:p-7 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#FFFFFF]">
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Watch Together</span>
            </div>
            <h2 id="watch-together-title" className="font-display text-2xl font-bold text-[#FFFFFF] [text-wrap:balance]">
              Watch Party Hub
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleDismiss}
            className="w-9 h-9 rounded-xl glass-control text-[#B3B3B3] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close Watch Party Hub"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Wait cleanly while account session restores */}
        {authChecking ? (
          <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-8 h-8 rounded-full border-2 border-[#FFFFFF] border-t-transparent animate-spin" />
            <p className="text-xs text-[#B3B3B3]">Checking your account...</p>
          </div>
        ) : !isSignedIn ? (
          <div className="space-y-5 pt-1">
            <div className="rounded-2xl border border-[#FFFFFF]/10 bg-[#FFFFFF]/[0.03] p-5 space-y-2.5">
              <p className="font-display text-base font-bold text-[#FFFFFF]">
                Sign in to use Watch Party
              </p>
              <p className="text-xs sm:text-sm text-[#D2D2D2] leading-relaxed">
                {prefillCode
                  ? 'Sign in or create an account and you will automatically join your friend’s Watch Party.'
                  : 'Watch Party uses your account name automatically so friends always know who is hosting or chatting in the room.'}
              </p>
            </div>

            {prefillCode && (
              <div className="flex items-center justify-between text-xs text-[#B3B3B3] border-y border-[#FFFFFF]/10 py-2.5 px-1">
                <span>Invite room code</span>
                <span className="font-mono font-bold tracking-[0.2em] text-[#FFFFFF] tabular-nums">
                  {prefillCode}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleDismiss}
                className="px-4 py-2.5 rounded-xl glass-control text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  closeJoinModal();
                  openAuthModal('register');
                }}
                className="px-4 py-2.5 rounded-xl glass-cobalt text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Create Account</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  closeJoinModal();
                  openAuthModal('login');
                }}
                className="px-5 py-2.5 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Signed-in Account Identity Strip */}
            <div className="flex items-center justify-between gap-3 py-2.5 px-3.5 rounded-2xl border border-[#FFFFFF]/10 bg-[#FFFFFF]/[0.03]">
              <div className="flex items-center gap-2.5 min-w-0">
                {user?.photoUrl ? (
                  <img
                    src={user.photoUrl}
                    alt={accountDisplayName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border border-[#FFFFFF]/20 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#E61E2A] to-[#003377] flex items-center justify-center text-xs font-bold text-[#FFFFFF] border border-[#FFFFFF]/20 shrink-0">
                    {getInitial(accountDisplayName)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-semibold text-[#FFFFFF] truncate">
                      {accountDisplayName}
                    </span>
                    {user?.verified && <VerifiedBadge size="sm" />}
                    {user?.day1Blessed && <Day1Badge size="sm" />}
                  </div>
                  <p className="text-[11px] text-[#B3B3B3]">
                    Using your account name
                  </p>
                </div>
              </div>
            </div>

            {/* Mode Selector Tabs */}
            <div className="grid grid-cols-2 gap-1 p-1 glass-control rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('host');
                  setErrorMsg('');
                }}
                className={`py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                  mode === 'host' ? 'glass-gold text-[#141414]' : 'text-[#D2D2D2] hover:text-[#FFFFFF]'
                }`}
              >
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <span>Host Party</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('join');
                  setErrorMsg('');
                }}
                className={`py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                  mode === 'join' ? 'glass-gold text-[#141414]' : 'text-[#D2D2D2] hover:text-[#FFFFFF]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Join Party</span>
              </button>
            </div>

            {mode === 'host' ? (
              <form onSubmit={handleHostSubmit} className="space-y-4">
                <WatchPartyTitleFinder
                  selectedTitle={selectedTitle}
                  onSelectTitle={(sel) => {
                    setSelectedTitle(sel);
                    setErrorMsg('');
                  }}
                  autoFocus
                />

                {/* Selected Feature Preview Bar */}
                {selectedTitle ? (
                  <div className="flex items-center gap-3 p-3 rounded-2xl border border-[#FFFFFF]/45 bg-[#FFFFFF]/[0.06]">
                    <div
                      className={`${
                        selectedTitle.mediaType === 'bodycam' ? 'w-16 h-10' : 'w-10 h-14'
                      } rounded-lg overflow-hidden bg-[#FFFFFF]/5 border border-[#FFFFFF]/10 shrink-0 flex items-center justify-center`}
                    >
                      {selectedPosterUrl ? (
                        <img
                          src={selectedPosterUrl}
                          alt={selectedTitle.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : selectedTitle.mediaType === 'bodycam' ? (
                        <ShieldAlert className="w-4 h-4 text-[#FFFFFF]" aria-hidden="true" />
                      ) : selectedTitle.mediaType === 'tv' ? (
                        <Tv className="w-4 h-4 text-[#B3B3B3]" aria-hidden="true" />
                      ) : (
                        <Film className="w-4 h-4 text-[#B3B3B3]" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-medium text-[#FFFFFF]">
                        Ready to stream together
                      </p>
                      <p className="text-sm font-bold text-[#FFFFFF] truncate">
                        {selectedTitle.title}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#D2D2D2] tabular-nums truncate">
                        <span>
                          {selectedTitle.mediaType === 'bodycam'
                            ? 'Body Cam · Live Sync'
                            : selectedTitle.mediaType === 'tv'
                              ? 'TV Show · S01E01'
                              : 'Movie'}
                        </span>
                        {selectedTitle.mediaType === 'bodycam' && selectedTitle.subtitle && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{selectedTitle.subtitle}</span>
                          </>
                        )}
                        {selectedTitle.releaseYear && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{selectedTitle.releaseYear}</span>
                          </>
                        )}
                        {selectedTitle.voteAverage > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>★ {selectedTitle.voteAverage.toFixed(1)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#B3B3B3] text-center py-1">
                    Pick any movie, TV show, or body cam above to open your synced room.
                  </p>
                )}

                {errorMsg && (
                  <p role="alert" className="text-xs font-medium text-[#FCA5A5]">
                    {errorMsg}
                  </p>
                )}

                <div className="flex items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleDismiss}
                    className="px-4 py-2.5 rounded-xl glass-control text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !selectedTitle}
                    className="px-5 py-2.5 rounded-xl glass-gold text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    <span>{submitting ? 'Creating Room...' : 'Start Watch Party'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleJoinSubmit} className="space-y-4">
                <p className="text-xs text-[#B3B3B3] leading-relaxed">
                  Enter the Watch Together room code shared by your friend to jump straight into their party.
                </p>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#D2D2D2]">Room Code</span>
                  <input
                    type="text"
                    autoFocus
                    maxLength={10}
                    value={codeInput}
                    onChange={(e) =>
                      setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                    }
                    placeholder="e.g. K7M9P2"
                    className="w-full px-4 py-3 rounded-xl glass-control focus:!border-[#E61E2A] focus:outline-none font-mono text-lg tracking-[0.2em] uppercase text-[#FFFFFF] placeholder:text-[#808080] placeholder:tracking-normal placeholder:text-sm tabular-nums"
                  />
                </label>

                {errorMsg && (
                  <p role="alert" className="text-xs font-medium text-[#FCA5A5]">
                    {errorMsg}
                  </p>
                )}

                <div className="flex items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleDismiss}
                    className="px-4 py-2.5 rounded-xl glass-control text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 rounded-xl glass-gold text-xs font-bold cursor-pointer disabled:opacity-60 inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span>{submitting ? 'Joining Room...' : 'Join Watch Party'}</span>
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
