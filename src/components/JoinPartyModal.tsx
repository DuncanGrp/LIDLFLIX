import React, { useEffect, useState } from 'react';
import { Users, X } from 'lucide-react';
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
  } = useWatchParty();

  const [codeInput, setCodeInput] = useState('');
  const [nameInput, setNameInput] = useState(savedDisplayName || user?.displayName || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isJoinModalOpen) return;
    setCodeInput(prefillCode || '');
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = codeInput.toUpperCase().replace(/[^A-Z0-9]/g, '').trim();
    const cleanName = nameInput.trim();

    if (cleanCode.length < 4) {
      setErrorMsg('Enter the 6-character Watch Together code from your friend.');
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
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-party-title"
      onClick={() => !submitting && closeJoinModal()}
    >
      <div
        className="w-full max-w-md bg-[#0F1420] border border-white/15 rounded-2xl p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#FFF000]">
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Watch Together</span>
            </div>
            <h2 id="join-party-title" className="font-display text-2xl font-bold text-white">
              Join a Friend&apos;s Room
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={closeJoinModal}
            className="w-8 h-8 rounded-lg bg-[#07090F] border border-white/10 text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
            aria-label="Close Join Party modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#94A3B8] leading-relaxed">
          Enter the Watch Together code shared by your friend to jump straight to their movie or
          episode in sync.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CBD5E1]">Room Code</span>
            <input
              type="text"
              autoFocus
              maxLength={10}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="e.g. K7M9P2"
              className="w-full px-4 py-3 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none font-mono text-lg tracking-[0.2em] uppercase text-[#FFF000] placeholder:text-[#64748B] placeholder:tracking-normal placeholder:text-sm"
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
              className="w-full px-4 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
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
              onClick={closeJoinModal}
              className="px-4 py-2.5 rounded-lg bg-[#07090F] border border-white/15 text-xs font-semibold text-[#CBD5E1] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Joining Room...' : 'Join Watch Party'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
