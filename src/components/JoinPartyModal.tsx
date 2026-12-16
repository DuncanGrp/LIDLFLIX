import React, { useEffect, useState } from 'react';
import { Crown, Users, X } from 'lucide-react';
import { useAccount } from '../context/AccountContext';
import { useWatchParty } from '../context/WatchPartyContext';
import type { WatchPartyRoomState } from '../types/watchParty';

interface JoinPartyModalProps {
  onJoinedRoom: (room: WatchPartyRoomState) => void;
}

export function JoinPartyModal({ onJoinedRoom }: JoinPartyModalProps) {
  const { user } = useAccount();
  const {
    isJoinModalOpen,
    prefillCode,
    savedDisplayName,
    closeJoinModal,
    joinRoom,
    createRoom,
  } = useWatchParty();

  const [mode, setMode] = useState<'host' | 'join'>(() => (prefillCode ? 'join' : 'host'));
  const [codeInput, setCodeInput] = useState('');
  const [nameInput, setNameInput] = useState(savedDisplayName || user?.displayName || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isJoinModalOpen) return;
    if (prefillCode) {
      setMode('join');
      setCodeInput(prefillCode);
    }
    setNameInput(savedDisplayName || user?.displayName || '');
    setErrorMsg('');
  }, [isJoinModalOpen, prefillCode, savedDisplayName, user?.displayName]);

  useEffect(() => {
    if (!isJoinModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        closeJoinModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isJoinModalOpen, submitting, closeJoinModal]);

  if (!isJoinModalOpen) return null;

  const handleHostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    if (!cleanName) {
      setErrorMsg('Enter your display name to start hosting.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const room = await createRoom({
        displayName: cleanName,
        mediaType: 'movie',
        tmdbId: 652, // The General default party feature
        title: 'LIDL FLIX Watch Party',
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
    const cleanCode = codeInput.toUpperCase().replace(/[^A-Z0-9]/g, '').trim();
    const cleanName = nameInput.trim();

    if (cleanCode.length < 4) {
      setErrorMsg('Enter the Watch Together room code from your friend.');
      return;
    }
    if (!cleanName) {
      setErrorMsg('Enter a display name so friends know who joined.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const joinedRoom = await joinRoom(cleanCode, cleanName);
      onJoinedRoom(joinedRoom);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to join that Watch Together room.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="watch-together-title"
      onClick={() => !submitting && closeJoinModal()}
    >
      <div
        className="w-full max-w-md glass-elevated rounded-3xl p-6 sm:p-7 space-y-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#FFF000]">
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Watch Together</span>
            </div>
            <h2 id="watch-together-title" className="font-display text-2xl font-bold text-white">
              Watch Party Hub
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={closeJoinModal}
            className="w-8 h-8 rounded-xl glass-control text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Selector Tabs */}
        <div className="grid grid-cols-2 gap-1 p-1 glass-control rounded-xl">
          <button
            type="button"
            onClick={() => {
              setMode('host');
              setErrorMsg('');
            }}
            className={`py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              mode === 'host' ? 'glass-gold text-[#07090F]' : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>Host Party</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('join');
              setErrorMsg('');
            }}
            className={`py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              mode === 'join' ? 'glass-gold text-[#07090F]' : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Join Party</span>
          </button>
        </div>

        {mode === 'host' ? (
          <form onSubmit={handleHostSubmit} className="space-y-4">
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Start a new Watch Together room, get a shareable code, and control playback in sync with friends.
            </p>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#CBD5E1]">Your Display Name</span>
              <input
                type="text"
                autoFocus
                maxLength={24}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Alex"
                className="w-full px-4 py-3 rounded-xl glass-control focus:!border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
              />
            </label>

            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-[#FCA5A5]">
                {errorMsg}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={closeJoinModal}
                className="px-4 py-2.5 rounded-xl glass-control text-xs font-semibold text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl glass-gold text-xs font-bold cursor-pointer disabled:opacity-60 inline-flex items-center gap-2"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>{submitting ? 'Creating Room...' : 'Start Hosting'}</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleJoinSubmit} className="space-y-4">
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Enter the Watch Together room code shared by your friend to jump straight into their party.
            </p>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#CBD5E1]">Room Code</span>
              <input
                type="text"
                autoFocus
                maxLength={10}
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="e.g. K7M9P2"
                className="w-full px-4 py-3 rounded-xl glass-control focus:!border-[#0050AA] focus:outline-none font-mono text-lg tracking-[0.2em] uppercase text-[#FFF000] placeholder:text-[#64748B] placeholder:tracking-normal placeholder:text-sm"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#CBD5E1]">Your Display Name</span>
              <input
                type="text"
                maxLength={24}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Sam"
                className="w-full px-4 py-2.5 rounded-xl glass-control focus:!border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
              />
            </label>

            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-[#FCA5A5]">
                {errorMsg}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={closeJoinModal}
                className="px-4 py-2.5 rounded-xl glass-control text-xs font-semibold text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl glass-gold text-xs font-bold cursor-pointer disabled:opacity-60 inline-flex items-center gap-2"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{submitting ? 'Joining Room...' : 'Join Watch Party'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
