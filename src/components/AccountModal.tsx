import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  User,
  X,
} from 'lucide-react';
import { VerifiedBadge } from './VerifiedBadge';
import { useAccount } from '../context/AccountContext';
import { useLibrary } from '../context/LibraryContext';

interface AccountModalProps {
  onOpenMyList: () => void;
}

export function AccountModal({ onOpenMyList }: AccountModalProps) {
  const {
    user,
    isAccountModalOpen,
    closeAccountModal,
    updateDisplayName,
    changePassword,
    resendVerificationEmail,
    checkEmailVerification,
    logout,
    refreshSession,
  } = useAccount();
  const { watchlist, history, syncingLibrary, showToast } = useLibrary();

  const [displayName, setDisplayName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);

  const [checkingVerify, setCheckingVerify] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState('');

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaved, setPasswordSaved] = useState(false);

  useEffect(() => {
    if (!isAccountModalOpen || !user) return;
    setDisplayName(user.displayName);
    setProfileError('');
    setProfileSaved(false);
    setVerifyFeedback('');
    setShowPasswordForm(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordError('');
    setPasswordSaved(false);
  }, [isAccountModalOpen, user]);

  useEffect(() => {
    if (!isAccountModalOpen) return;
    void refreshSession();
  }, [isAccountModalOpen, refreshSession]);

  useEffect(() => {
    if (!isAccountModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingName && !savingPassword) {
        closeAccountModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeAccountModal, isAccountModalOpen, savingName, savingPassword]);

  if (!isAccountModalOpen || !user) return null;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = displayName.trim();
    if (!clean) {
      setProfileError('Display name cannot be empty.');
      return;
    }

    setProfileError('');
    setProfileSaved(false);
    setSavingName(true);
    try {
      const updated = await updateDisplayName(clean);
      setDisplayName(updated.displayName);
      setProfileSaved(true);
      showToast(`Display name updated to ${updated.displayName}.`);
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Unable to update display name.'
      );
    } finally {
      setSavingName(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      setPasswordError('Enter your current password.');
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setPasswordError('');
    setPasswordSaved(false);
    setSavingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordSaved(true);
      showToast('Password updated.');
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : 'Unable to update password.'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleResendVerify = async () => {
    setResendingVerify(true);
    setVerifyFeedback('');
    try {
      await resendVerificationEmail();
      setVerifyFeedback('Verification link resent! Check your inbox and spam folder.');
    } catch (err) {
      setVerifyFeedback(err instanceof Error ? err.message : 'Unable to resend link right now.');
    } finally {
      setResendingVerify(false);
    }
  };

  const handleCheckVerify = async () => {
    setCheckingVerify(true);
    setVerifyFeedback('');
    try {
      const ok = await checkEmailVerification();
      if (ok) {
        showToast('Email verified — your account is now syncing across devices!');
      } else {
        setVerifyFeedback('Not verified yet. Open the link sent to your email and try again.');
      }
    } catch (err) {
      setVerifyFeedback(err instanceof Error ? err.message : 'Could not check status.');
    } finally {
      setCheckingVerify(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      onClick={() => !savingName && !savingPassword && closeAccountModal()}
    >
      <div
        className="w-full max-w-md bg-[#0F1420] border border-white/15 rounded-2xl p-6 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#0050AA] border border-[#FFF000] flex items-center justify-center text-[#FFF000] font-display font-extrabold text-lg shrink-0">
              {user.displayName.slice(0, 1).toUpperCase() || (
                <User className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2
                  id="account-modal-title"
                  className="font-display text-xl font-bold text-white truncate"
                >
                  {user.displayName}
                </h2>
                {user.verified && <VerifiedBadge />}
              </div>
              <p className="text-xs font-mono text-[#94A3B8] truncate">
                @{user.username}
                {user.email ? ` · ${user.email}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeAccountModal}
            className="w-8 h-8 rounded-lg bg-[#07090F] border border-white/10 text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close account settings"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Email verification alert when pending */}
        {!user.emailVerified && (
          <div className="rounded-xl bg-[#07090F] border border-[#FFF000]/40 p-4 space-y-3">
            <div className="flex items-start gap-2 text-xs text-[#FFF000] font-semibold">
              <Mail className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Verify your email to enable cloud sync &amp; comments</span>
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Your local saves stay safe on this device until your email ({user.email}) is verified.
            </p>
            {verifyFeedback && (
              <p className="text-xs text-[#FFF000]">{verifyFeedback}</p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={checkingVerify}
                onClick={() => void handleCheckVerify()}
                className="px-3 py-1.5 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingVerify ? 'animate-spin' : ''}`} />
                <span>{checkingVerify ? 'Checking...' : "I've Verified"}</span>
              </button>
              <button
                type="button"
                disabled={resendingVerify}
                onClick={() => void handleResendVerify()}
                className="px-3 py-1.5 rounded-lg bg-[#0F1420] border border-white/15 hover:border-white/35 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              >
                {resendingVerify ? 'Sending...' : 'Resend Link'}
              </button>
            </div>
          </div>
        )}

        {/* Synced stats */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-y border-white/10 py-3 text-xs text-[#CBD5E1]">
          <div className="flex items-center gap-2 tabular-nums">
            <span>{watchlist.length} in My List</span>
            <span aria-hidden="true" className="text-[#64748B]">
              ·
            </span>
            <span>{history.length} in Continue Watching</span>
          </div>
          {syncingLibrary ? (
            <span className="inline-flex items-center gap-1 text-[#FFF000]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              <span>Syncing</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                closeAccountModal();
                onOpenMyList();
              }}
              className="inline-flex items-center gap-1.5 text-[#FFF000] hover:underline font-semibold cursor-pointer whitespace-nowrap"
            >
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open My List</span>
            </button>
          )}
        </div>

        {/* Display Name form */}
        <form onSubmit={handleSaveName} className="space-y-3" noValidate>
          <label
            htmlFor="account-display-name"
            className="block text-xs font-semibold text-[#E2E8F0]"
          >
            Display Name
          </label>
          <div className="flex items-center gap-2">
            <input
              id="account-display-name"
              type="text"
              maxLength={40}
              disabled={!user.emailVerified}
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                setProfileSaved(false);
              }}
              className="flex-1 min-w-0 px-3.5 py-2 rounded-lg bg-[#07090F] border border-white/15 focus:border-[#FFF000] focus:outline-none text-sm text-white disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!user.emailVerified || savingName || displayName.trim() === user.displayName}
              className="px-4 py-2 rounded-lg bg-[#0050AA] hover:brightness-110 disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {savingName ? 'Saving...' : 'Save'}
            </button>
          </div>
          {profileError && (
            <p className="flex items-center gap-1.5 text-xs text-red-300" role="alert">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{profileError}</span>
            </p>
          )}
          {profileSaved && (
            <p className="flex items-center gap-1.5 text-xs text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Display name saved across devices.</span>
            </p>
          )}
        </form>

        {/* Change Password toggle/form */}
        <div className="space-y-3 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => {
              setShowPasswordForm((prev) => !prev);
              setPasswordError('');
              setPasswordSaved(false);
            }}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
            <span>{showPasswordForm ? 'Cancel Password Change' : 'Change Password'}</span>
          </button>

          {showPasswordForm && (
            <form onSubmit={handleSavePassword} className="space-y-3 pt-1" noValidate>
              <input
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full px-3.5 py-2 rounded-lg bg-[#07090F] border border-white/15 focus:border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
              />
              <input
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (6+ characters)"
                className="w-full px-3.5 py-2 rounded-lg bg-[#07090F] border border-white/15 focus:border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
              />
              <input
                type="password"
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Confirm new password"
                className="w-full px-3.5 py-2 rounded-lg bg-[#07090F] border border-white/15 focus:border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
              />
              {passwordError && (
                <p className="flex items-center gap-1.5 text-xs text-red-300" role="alert">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{passwordError}</span>
                </p>
              )}
              {passwordSaved && (
                <p className="flex items-center gap-1.5 text-xs text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Password updated.</span>
                </p>
              )}
              <button
                type="submit"
                disabled={savingPassword}
                className="px-4 py-2 rounded-lg bg-[#FFF000] hover:brightness-95 disabled:opacity-60 text-[#07090F] text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          )}
        </div>

        {/* Sign Out */}
        <div className="border-t border-white/10 pt-4 flex items-center justify-end">
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#07090F] border border-white/15 hover:border-red-400/60 hover:text-red-200 text-xs font-semibold text-[#E2E8F0] whitespace-nowrap cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
