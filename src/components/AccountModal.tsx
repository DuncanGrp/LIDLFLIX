import React, { useEffect, useRef, useState } from 'react';
import { formatUkDateTime } from '../utils/ukFormat';
import {
  AlertCircle,
  Bookmark,
  Camera,
  Check,
  CheckCircle2,
  Film,
  Gift,
  KeyRound,
  Link as LinkIcon,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Snowflake,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { Day1Badge } from './Day1Badge';
import { PrideBadge } from './PrideBadge';
import { ReferFriendPanel } from './ReferFriendPanel';
import { ProfileAvatar } from './ProfileAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import { useAccount } from '../context/AccountContext';
import { useAdmin } from '../context/AdminContext';
import { useLibrary } from '../context/LibraryContext';
import { useMessages } from '../context/MessagesContext';
import { useProfile } from '../context/ProfileContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  ACCESS_KEY_PREFIX,
  formatAccessKeyInputAuto,
  isFullAccessKeyFormat,
  normalizeKeyCodeInput,
} from '../services/firebaseAccount';
import { formatAccessDuration, formatAccessRemaining } from '../services/firebaseAdmin';
import type { AccountThemeId, UserPreferences } from '../types/account';
import type { DirectMessageCategory } from '../types/admin';

import { processAvatarFile } from '../utils/avatarUtils';

interface AccountModalProps {
  onOpenMyList: () => void;
  onOpenAdminDashboard?: () => void;
  onOpenAdminKeys?: () => void;
}

function getDmCategoryLabel(category: DirectMessageCategory): string {
  if (category === 'stream_fixed') return 'Stream Sorted';
  if (category === 'request_added') return 'Request Added';
  return 'Admin Note';
}

function formatMessageTime(ms: number): string {
  return formatUkDateTime(ms, { fallback: '' });
}

export const PERSONALIZATION_GENRES = [
  { id: 28, name: 'Action' },
  { id: 12, name: 'Adventure' },
  { id: 16, name: 'Animation' },
  { id: 35, name: 'Comedy' },
  { id: 80, name: 'Crime' },
  { id: 99, name: 'Documentary' },
  { id: 18, name: 'Drama' },
  { id: 14, name: 'Fantasy' },
  { id: 27, name: 'Horror' },
  { id: 9648, name: 'Mystery' },
  { id: 10749, name: 'Romance' },
  { id: 878, name: 'Sci-Fi' },
  { id: 53, name: 'Thriller' },
];

export const SUBTITLE_OPTIONS = [
  { code: 'off', label: 'Subtitles Off' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Spanish (Español)' },
  { code: 'fr', label: 'French (Français)' },
  { code: 'de', label: 'German (Deutsch)' },
  { code: 'it', label: 'Italian (Italiano)' },
  { code: 'pt', label: 'Portuguese (Português)' },
];

export function AccountModal({
  onOpenMyList,
  onOpenAdminDashboard,
  onOpenAdminKeys,
}: AccountModalProps) {
  const {
    user,
    isAccountModalOpen,
    accountModalTab,
    setAccountModalTab,
    closeAccountModal,
    accessPass,
    hasActiveAccessKey,
    redeemAccessKey,
    updateDisplayName,
    updatePhotoUrl,
    updateThemePreference,
    changePassword,
    setPassword,
    resendVerificationEmail,
    checkEmailVerification,
    logout,
    refreshSession,
  } = useAccount();
  const { isAdminAuthenticated } = useAdmin();
  const { watchlist, history, syncingLibrary, showToast } = useLibrary();
  const { messages, unreadCount, loading: messagesLoading, markRead, markAllRead, deleteMessage } =
    useMessages();
  const { profiles, activeProfile, updateProfile } = useProfile();
  const { siteConfig } = useSiteConfig();

  const activeTab = accountModalTab;
  const setActiveTab = setAccountModalTab;

  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(null);
  const [busyMsgId, setBusyMsgId] = useState<string | null>(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);

  // Access Key Redemption state
  const [redeemKeyInput, setRedeemKeyInput] = useState(ACCESS_KEY_PREFIX);
  const [redeemingKey, setRedeemingKey] = useState(false);
  const [redeemKeyError, setRedeemKeyError] = useState('');
  const [redeemKeySuccess, setRedeemKeySuccess] = useState('');

  // Profile Tab state
  const [displayName, setDisplayName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);

  // Email verification state
  const [checkingVerify, setCheckingVerify] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState('');

  // Personalization Tab state
  const [avatarUrlDraft, setAvatarUrlDraft] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [personalizeError, setPersonalizeError] = useState('');
  const [personalizeSaved, setPersonalizeSaved] = useState(false);
  const [savingPersonalize, setSavingPersonalize] = useState(false);
  const [savingTheme, setSavingTheme] = useState(false);
  const [themeError, setThemeError] = useState('');
  const [themeSaved, setThemeSaved] = useState(false);

  const [favoriteGenres, setFavoriteGenres] = useState<number[]>([]);
  const [autoplayNextEpisode, setAutoplayNextEpisode] = useState(true);
  const [defaultSubtitles, setDefaultSubtitles] = useState('off');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Security Tab state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [passwordCreated, setPasswordCreated] = useState(false);

  useEffect(() => {
    if (!isAccountModalOpen || !user) return;
    setDisplayName(user.displayName);
    setProfileError('');
    setProfileSaved(false);
    setVerifyFeedback('');
    setRedeemKeyInput(ACCESS_KEY_PREFIX);
    setRedeemKeyError('');
    setRedeemKeySuccess('');

    // Personalization initialization
    const isMainActive = !activeProfile || activeProfile.isMain || activeProfile.id === 'profile_main';
    const currentAvatar = activeProfile?.avatarUrl || (isMainActive ? user.photoUrl : '') || '';
    setAvatarUrlDraft(currentAvatar);
    setUrlInput(currentAvatar.startsWith('https://') ? currentAvatar : '');

    const currentPrefs: UserPreferences = activeProfile?.preferences || user.preferences || {
      favoriteGenres: [],
      autoplayNextEpisode: true,
      defaultSubtitles: 'off',
    };
    setFavoriteGenres(currentPrefs.favoriteGenres || []);
    setAutoplayNextEpisode(
      currentPrefs.autoplayNextEpisode !== undefined ? currentPrefs.autoplayNextEpisode : true
    );
    setDefaultSubtitles(currentPrefs.defaultSubtitles || 'off');

    setPersonalizeError('');
    setPersonalizeSaved(false);

    // Password fields reset
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordError('');
    setPasswordSaved(false);
    setPasswordCreated(false);
  }, [isAccountModalOpen, user, activeProfile]);

  useEffect(() => {
    if (!isAccountModalOpen) {
      setThemeError('');
      setThemeSaved(false);
    }
  }, [isAccountModalOpen]);

  useEffect(() => {
    if (!isAccountModalOpen) return;
    void refreshSession();
  }, [isAccountModalOpen, refreshSession]);

  useEffect(() => {
    if (!isAccountModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingName && !savingPassword && !savingPersonalize) {
        closeAccountModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeAccountModal, isAccountModalOpen, savingName, savingPassword, savingPersonalize]);

  if (!isAccountModalOpen || !user) return null;

  const hasExistingPassword = Boolean(user.isKeyAccount) || user.hasPassword !== false;
  // Google-signed-in accounts can always set a password directly (no current password needed),
  // even if an older unused password provider exists on the account.
  const usesPasswordForm =
    !user.isKeyAccount && (Boolean(user.hasGoogleProvider) || !hasExistingPassword);

  // Handle Display Name save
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
      const mainProfile =
        profiles.find((p) => p.isMain || p.id === 'profile_main') ||
        (activeProfile?.isMain ? activeProfile : undefined);
      if (mainProfile) {
        updateProfile(mainProfile.id, { name: updated.displayName });
      }
      setProfileSaved(true);
      showToast(`Display name updated to ${updated.displayName}.`);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to update display name.');
    } finally {
      setSavingName(false);
    }
  };

  // Handle Device File Upload
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingPhoto(true);
    setPersonalizeError('');
    try {
      const dataUrl = await processAvatarFile(file);
      setAvatarUrlDraft(dataUrl);
      setUrlInput('');
      setPersonalizeSaved(false);
    } catch (err) {
      setPersonalizeError(err instanceof Error ? err.message : 'Failed to process image file.');
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Handle Direct Image URL apply
  const handleApplyUrl = () => {
    const clean = urlInput.trim();
    if (!clean) {
      setPersonalizeError('Enter a valid image URL starting with https://');
      return;
    }
    if (!clean.startsWith('https://')) {
      setPersonalizeError('Image URL must start with https://');
      return;
    }
    setAvatarUrlDraft(clean);
    setPersonalizeError('');
    setPersonalizeSaved(false);
  };

  // Remove custom photo
  const handleRemovePhoto = () => {
    setAvatarUrlDraft('');
    setUrlInput('');
    setPersonalizeSaved(false);
  };

  // Toggle Genre
  const handleToggleGenre = (genreId: number) => {
    setFavoriteGenres((prev) =>
      prev.includes(genreId) ? prev.filter((id) => id !== genreId) : [...prev, genreId]
    );
    setPersonalizeSaved(false);
  };

  // Toggle Private Account Theme Preference (blessed themes only)
  const handleSelectTheme = async (nextTheme: AccountThemeId) => {
    if (savingTheme) return;
    if (nextTheme === 'day1' && !user.day1Blessed) return;
    if (nextTheme === 'winter' && !user.winterBlessed) return;
    if (nextTheme === 'lgbtq' && !user.lgbtqBlessed) return;
    if (!user.day1Blessed && !user.winterBlessed && !user.lgbtqBlessed) return;
    if (!user.emailVerified) {
      setThemeError('Verify your email first to sync your theme across devices.');
      return;
    }
    if ((user.activeTheme || 'default') === nextTheme) return;
    setThemeError('');
    setThemeSaved(false);
    setSavingTheme(true);
    try {
      await updateThemePreference(nextTheme);
      setThemeSaved(true);
      showToast(
        nextTheme === 'lgbtq'
          ? 'Grant theme activated and synced to your account.'
          : nextTheme === 'winter'
            ? 'Winter theme activated and synced to your account.'
            : nextTheme === 'day1'
              ? 'Day 1 Celestial theme activated and synced to your account.'
              : 'Switched back to Classic theme and synced to your account.'
      );
    } catch (err) {
      let message = 'Unable to save theme right now. Please try again.';
      if (err instanceof Error && err.message) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          message = parsed.error || err.message;
        } catch {
          message = err.message;
        }
      }
      setThemeError(message);
    } finally {
      setSavingTheme(false);
    }
  };

  // Save Personalization Preferences
  const handleSavePersonalization = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPersonalize(true);
    setPersonalizeError('');
    setPersonalizeSaved(false);

    try {
      const updatedPrefs: UserPreferences = {
        favoriteGenres,
        autoplayNextEpisode,
        defaultSubtitles,
      };

      // 1. Update ProfileContext (immediate local + Firestore family profile sync)
      if (activeProfile) {
        updateProfile(activeProfile.id, {
          avatarUrl: avatarUrlDraft,
          preferences: updatedPrefs,
        });
      }

      // 2. Sync to Firestore account photoUrl when editing the main account profile
      const isEditingMain = !activeProfile || activeProfile.isMain || activeProfile.id === 'profile_main';
      if (isEditingMain) {
        try {
          await updatePhotoUrl(avatarUrlDraft);
        } catch {
          // Profile document sync continues independently
        }
      }

      setPersonalizeSaved(true);
      showToast('Personalization settings saved.');
    } catch (err) {
      setPersonalizeError(err instanceof Error ? err.message : 'Could not save preferences.');
    } finally {
      setSavingPersonalize(false);
    }
  };

  // Handle Password Save
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usesPasswordForm && !currentPassword) {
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
    setPasswordCreated(false);
    setSavingPassword(true);
    try {
      if (!usesPasswordForm) {
        await changePassword(currentPassword, newPassword);
        showToast('Password updated successfully.');
      } else {
        await setPassword(newPassword);
        setPasswordCreated(true);
        showToast('Password created — you can now sign in with your email and password.');
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordSaved(true);
    } catch (err) {
      setPasswordError(
        err instanceof Error
          ? err.message
          : usesPasswordForm
            ? 'Unable to set password.'
            : 'Unable to update password.'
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

  const handleRedeemAccessKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFullAccessKeyFormat(redeemKeyInput)) {
      setRedeemKeyError('Enter all 12 characters of your access key (LIDL-XXXX-XXXX-XXXX).');
      return;
    }
    const cleaned = normalizeKeyCodeInput(redeemKeyInput);

    setRedeemKeyError('');
    setRedeemKeySuccess('');
    setRedeemingKey(true);
    try {
      const activated = await redeemAccessKey(cleaned);
      setRedeemKeyInput(ACCESS_KEY_PREFIX);
      const label = activated.isLifetime
        ? 'Lifetime access activated!'
        : `Access activated (${formatAccessDuration(activated.durationHours, false)}) — ${formatAccessRemaining(activated.expiresAtMs)}.`;
      setRedeemKeySuccess(label);
      showToast(label);
    } catch (err) {
      setRedeemKeyError(err instanceof Error ? err.message : 'Unable to redeem access key.');
    } finally {
      setRedeemingKey(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 selection:bg-[#FFFFFF] selection:text-[#141414]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      onClick={() => !savingName && !savingPassword && !savingPersonalize && closeAccountModal()}
    >
      <div
        className="w-full max-w-lg glass-elevated rounded-3xl p-6 sm:p-7 space-y-6 max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Live Avatar */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <ProfileAvatar
              profile={activeProfile}
              avatarUrl={
                avatarUrlDraft ||
                activeProfile?.avatarUrl ||
                (!activeProfile || activeProfile.isMain || activeProfile.id === 'profile_main'
                  ? user.photoUrl
                  : undefined)
              }
              size="lg"
              className={
                user.day1Blessed
                  ? 'day1-avatar-halo'
                  : 'ring-2 ring-[#FFFFFF]/60 ring-offset-2 ring-offset-[#141414]'
              }
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2
                  id="account-modal-title"
                  className="font-display text-xl font-bold text-[#FFFFFF] truncate"
                >
                  {user.displayName}
                </h2>
                {user.verified && <VerifiedBadge />}
                {user.day1Blessed && <Day1Badge size="md" showLabel />}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono text-[#B3B3B3]">
                <span className="truncate">
                  @{user.username}
                  {user.email ? ` · ${user.email}` : ''}
                </span>
                {user.isKeyAccount && (
                  <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-[#FFFFFF] shrink-0">
                    <KeyRound className="w-3 h-3" aria-hidden="true" />
                    <span>Key Account</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={closeAccountModal}
            className="w-8 h-8 rounded-xl glass-control text-[#B3B3B3] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            aria-label="Close account settings"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tab Navigation Segmented Control */}
        <div className="grid grid-cols-5 gap-1 p-1 glass-control rounded-2xl">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`py-2 px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              activeTab === 'profile'
                ? 'glass-gold text-[#141414]'
                : 'text-[#D2D2D2] hover:text-[#FFFFFF]'
            }`}
          >
            <User className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className={`py-2 px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              activeTab === 'messages'
                ? 'glass-gold text-[#141414]'
                : 'text-[#D2D2D2] hover:text-[#FFFFFF]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Messages</span>
            {unreadCount > 0 && (
              <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#E61E2A] text-[#141414] text-[10px] font-bold font-mono inline-flex items-center justify-center leading-none tabular-nums shrink-0">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('personalize')}
            className={`py-2 px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              activeTab === 'personalize'
                ? 'glass-gold text-[#141414]'
                : 'text-[#D2D2D2] hover:text-[#FFFFFF]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Style</span>
          </button>
          {siteConfig.referralsEnabled !== false && (
          <button
            type="button"
            onClick={() => setActiveTab('refer')}
            className={`py-2 px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              activeTab === 'refer'
                ? 'glass-gold text-[#141414]'
                : 'text-[#D2D2D2] hover:text-[#FFFFFF]'
            }`}
          >
            <Gift className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Refer</span>
          </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`py-2 px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              activeTab === 'security'
                ? 'glass-gold text-[#141414]'
                : 'text-[#D2D2D2] hover:text-[#FFFFFF]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Security</span>
          </button>
        </div>

        {/* ============================================================== */}
        {/* TAB 1: PROFILE & LIBRARY OVERVIEW                              */}
        {/* ============================================================== */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            {/* Email verification alert when pending */}
            {!user.emailVerified && !user.isKeyAccount && (
              <div className="rounded-2xl glass-control !border-[#FFFFFF]/40 p-4 space-y-3">
                <div className="flex items-start gap-2 text-xs text-[#FFFFFF] font-semibold">
                  <Mail className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Verify your email to enable cloud sync &amp; comments</span>
                </div>
                <p className="text-xs text-[#D2D2D2] leading-relaxed">
                  Your local saves stay safe on this device until your email ({user.email}) is verified.
                </p>
                {verifyFeedback && (
                  <p className="text-xs text-[#FFFFFF] font-medium">{verifyFeedback}</p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={checkingVerify}
                    onClick={() => void handleCheckVerify()}
                    className="px-3 py-1.5 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 text-[#141414]"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingVerify ? 'animate-spin' : ''}`} />
                    <span>{checkingVerify ? 'Checking...' : "I've Verified"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={resendingVerify}
                    onClick={() => void handleResendVerify()}
                    className="px-3 py-1.5 rounded-xl glass-control text-xs font-semibold text-[#FFFFFF] cursor-pointer disabled:opacity-60"
                  >
                    {resendingVerify ? 'Sending...' : 'Resend Link'}
                  </button>
                </div>
              </div>
            )}

            {/* Synced Stats */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[#FFFFFF]/10 py-3 text-xs text-[#D2D2D2]">
              <div className="flex items-center gap-2 tabular-nums">
                <span>{watchlist.length} in My List</span>
                <span aria-hidden="true" className="text-[#808080]">
                  ·
                </span>
                <span>{history.length} in Continue Watching</span>
              </div>
              {syncingLibrary ? (
                <span className="inline-flex items-center gap-1 text-[#FFFFFF]">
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
                  className="inline-flex items-center gap-1.5 text-[#FFFFFF] hover:underline font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open My List</span>
                </button>
              )}
            </div>

            {/* Display Name Form */}
            <form onSubmit={handleSaveName} className="space-y-3" noValidate>
              <label
                htmlFor="account-display-name"
                className="block text-xs font-semibold text-[#D2D2D2]"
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
                  className="flex-1 min-w-0 px-4 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] disabled:opacity-60 bg-[#141414]"
                />
                <button
                  type="submit"
                  disabled={
                    !user.emailVerified || savingName || displayName.trim() === user.displayName
                  }
                  className="px-4 py-2.5 rounded-xl glass-cobalt disabled:opacity-50 text-[#141414] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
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

            {/* Website Access Pass */}
            <div className="rounded-2xl glass-control p-4 space-y-3 border border-[#FFFFFF]/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FFFFFF] uppercase tracking-wider font-mono">
                  <KeyRound className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
                  <span>Website Access Pass</span>
                </span>
                {isAdminAuthenticated ? (
                  <span className="text-[11px] font-mono font-semibold text-[#FFFFFF]">
                    Admin Bypass
                  </span>
                ) : hasActiveAccessKey ? (
                  <span className="text-[11px] font-mono font-semibold text-emerald-300">
                    {accessPass?.isLifetime ? 'Active · Lifetime' : 'Active'}
                  </span>
                ) : accessPass?.revoked ? (
                  <span className="text-[11px] font-mono font-semibold text-[#FCA5A5]">
                    Revoked
                  </span>
                ) : accessPass ? (
                  <span className="text-[11px] font-mono font-semibold text-[#FCA5A5]">
                    Expired
                  </span>
                ) : (
                  <span className="text-[11px] font-mono font-semibold text-[#B3B3B3]">
                    No Key Redeemed
                  </span>
                )}
              </div>

              {isAdminAuthenticated && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      closeAccountModal();
                      onOpenAdminDashboard?.();
                    }}
                    className="px-3.5 py-2.5 rounded-xl glass-gold text-xs font-bold text-[#141414] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Open Admin Panel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeAccountModal();
                      onOpenAdminKeys?.();
                    }}
                    className="px-3.5 py-2.5 rounded-xl glass-control !border-[#FFFFFF]/45 text-xs font-bold text-[#FFFFFF] hover:text-[#FFFFFF] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Open Key Panel</span>
                  </button>
                </div>
              )}

              {accessPass && (
                <div className="text-xs text-[#D2D2D2] space-y-1">
                  {accessPass.activeKeyId && (
                    <p className="font-mono text-[#FFFFFF] tabular-nums">
                      Key: {accessPass.activeKeyId}
                    </p>
                  )}
                  <p className="text-[#B3B3B3]">
                    {accessPass.revoked
                      ? 'This access pass was revoked by an administrator.'
                      : accessPass.isLifetime
                        ? 'Your account has permanent lifetime access to LIDLFLIX.'
                        : hasActiveAccessKey
                          ? `Duration: ${formatAccessDuration(accessPass.durationHours, false)} · Expires ${formatMessageTime(accessPass.expiresAtMs)} (${formatAccessRemaining(accessPass.expiresAtMs)})`
                          : `Expired on ${formatMessageTime(accessPass.expiresAtMs)}. Redeem a new key to continue watching.`}
                  </p>
                </div>
              )}

              {user.emailVerified && hasActiveAccessKey && accessPass?.isLifetime ? (
                <p className="text-xs text-[#B3B3B3] pt-1">
                  Lifetime access is active on this account — there is no need to redeem another key.
                </p>
              ) : user.emailVerified ? (
                <form onSubmit={(e) => void handleRedeemAccessKey(e)} className="space-y-2 pt-1">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={19}
                      value={redeemKeyInput}
                      onChange={(e) => {
                        setRedeemKeyInput(formatAccessKeyInputAuto(e.target.value, redeemKeyInput));
                        setRedeemKeyError('');
                        setRedeemKeySuccess('');
                      }}
                      placeholder="LIDL-XXXX-XXXX-XXXX"
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-xs font-mono uppercase tracking-wider text-[#FFFFFF] placeholder:text-[#808080] bg-[#141414]"
                    />
                    <button
                      type="submit"
                      disabled={redeemingKey || !isFullAccessKeyFormat(redeemKeyInput)}
                      className="px-3.5 py-2 rounded-xl glass-gold disabled:opacity-50 text-[#141414] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {redeemingKey ? 'Activating...' : 'Redeem Key'}
                    </button>
                  </div>
                  {redeemKeyError && (
                    <p className="flex items-center gap-1.5 text-xs text-red-300" role="alert">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{redeemKeyError}</span>
                    </p>
                  )}
                  {redeemKeySuccess && (
                    <p className="flex items-center gap-1.5 text-xs text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{redeemKeySuccess}</span>
                    </p>
                  )}
                </form>
              ) : null}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 2: DIRECT MESSAGES FROM ADMIN                              */}
        {/* ============================================================== */}
        {activeTab === 'messages' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[#B3B3B3]">
                {unreadCount > 0
                  ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'} from Admin`
                  : 'Updates from the LIDLFLIX team'}
              </p>
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={markingAllRead}
                  onClick={async () => {
                    setMarkingAllRead(true);
                    try {
                      await markAllRead();
                      showToast('All messages marked as read.');
                    } catch {
                      showToast('Could not mark messages as read.');
                    } finally {
                      setMarkingAllRead(false);
                    }
                  }}
                  className="px-3 py-1 rounded-lg glass-control text-[11px] font-semibold text-[#FFFFFF] hover:text-[#FFFFFF] cursor-pointer disabled:opacity-50"
                >
                  {markingAllRead ? 'Updating...' : 'Mark All Read'}
                </button>
              )}
            </div>

            {messagesLoading && messages.length === 0 ? (
              <div className="space-y-2.5">
                <div className="h-24 rounded-2xl glass-control animate-pulse" />
                <div className="h-24 rounded-2xl glass-control animate-pulse" />
              </div>
            ) : messages.length === 0 ? (
              <div className="rounded-2xl glass-control p-8 text-center space-y-2">
                <MessageSquare className="w-6 h-6 text-[#FFFFFF] mx-auto" aria-hidden="true" />
                <p className="font-display text-sm font-bold text-[#FFFFFF]">No messages yet</p>
                <p className="text-xs text-[#B3B3B3]">
                  When an admin follows up on a stream report or title request, you&apos;ll see their message here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {messages.map((msg) => {
                  const isUnread = !msg.read;
                  const confirmingDelete = confirmDeleteMsgId === msg.id;
                  const isBusy = busyMsgId === msg.id;

                  return (
                    <article
                      key={msg.id}
                      className={`rounded-2xl glass-control p-4 space-y-2.5 border transition-colors ${
                        isUnread ? '!border-[#FFFFFF]/60 bg-[#E61E2A]/15' : 'border-[#FFFFFF]/10'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          {isUnread && (
                            <span className="inline-block w-2 h-2 rounded-full bg-[#FFFFFF] shrink-0" />
                          )}
                          <span className="font-mono uppercase font-semibold text-[#FFFFFF]">
                            {getDmCategoryLabel(msg.category)}
                          </span>
                          {msg.relatedTitle && (
                            <>
                              <span aria-hidden="true" className="text-[#808080]">
                                ·
                              </span>
                              <span className="text-[#D2D2D2] font-medium truncate max-w-[180px]">
                                {msg.relatedTitle}
                              </span>
                            </>
                          )}
                        </div>
                        <span className="font-mono text-[#808080] shrink-0">
                          {formatMessageTime(msg.createdAtMs)}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="font-display text-sm font-bold text-[#FFFFFF]">{msg.subject}</h3>
                        <p className="text-xs text-[#D2D2D2] leading-relaxed whitespace-pre-wrap break-words">
                          {msg.body}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        {isUnread && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyMsgId(msg.id);
                              try {
                                await markRead(msg.id, true);
                              } finally {
                                setBusyMsgId(null);
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg glass-gold text-[11px] font-bold text-[#141414] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>Mark Read</span>
                          </button>
                        )}

                        {confirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyMsgId(msg.id);
                                try {
                                  await deleteMessage(msg.id);
                                  setConfirmDeleteMsgId(null);
                                  showToast('Message deleted.');
                                } finally {
                                  setBusyMsgId(null);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#E61E2A] text-[#141414] text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMsgId(null)}
                              className="px-2 py-1 rounded-lg glass-control text-[11px] text-[#D2D2D2] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMsgId(msg.id)}
                            className="px-2.5 py-1 rounded-lg glass-control hover:!border-[#E61E2A]/70 text-[11px] text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 2: PERSONALIZATION (CUSTOM PHOTO, GENRES, PLAYBACK)       */}
        {/* ============================================================== */}
        {activeTab === 'personalize' && (
          <form onSubmit={handleSavePersonalization} className="space-y-6">
            {/* Exclusive Blessed Theme Switcher — strictly visible only to accounts blessed by Admin */}
            {(user.day1Blessed || user.winterBlessed || user.lgbtqBlessed) && (
              <div
                className={`space-y-3 rounded-2xl glass-control p-4 border ${
                  user.lgbtqBlessed && user.activeTheme === 'lgbtq'
                    ? 'border-[#C4B5FD]/50'
                    : user.winterBlessed && user.activeTheme === 'winter'
                      ? 'border-[#F9A8D4]/45'
                      : user.day1Blessed && user.activeTheme === 'day1'
                        ? 'border-[#F6D365]/35'
                        : 'border-[#FFFFFF]/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider font-mono ${
                      user.lgbtqBlessed && user.activeTheme === 'lgbtq'
                        ? 'text-[#E9D5FF]'
                        : user.winterBlessed && user.activeTheme === 'winter'
                          ? 'text-[#FBCFE8]'
                          : user.day1Blessed
                            ? 'text-[#F6D365]'
                            : user.lgbtqBlessed
                              ? 'text-[#E9D5FF]'
                              : 'text-[#FBCFE8]'
                    }`}
                  >
                    {user.lgbtqBlessed && user.activeTheme === 'lgbtq' ? (
                      <PrideBadge size="xs" />
                    ) : user.winterBlessed && user.activeTheme === 'winter' ? (
                      <Snowflake className="w-3.5 h-3.5 text-[#F9A8D4]" aria-hidden="true" />
                    ) : user.day1Blessed ? (
                      <Day1Badge size="sm" />
                    ) : user.lgbtqBlessed ? (
                      <PrideBadge size="xs" />
                    ) : (
                      <Snowflake className="w-3.5 h-3.5 text-[#F9A8D4]" aria-hidden="true" />
                    )}
                    <span>
                      {[user.day1Blessed, user.winterBlessed, user.lgbtqBlessed].filter(Boolean).length > 1
                        ? 'Private Themes'
                        : user.lgbtqBlessed
                          ? 'Grant Private Theme'
                          : user.winterBlessed
                            ? 'Winter Private Theme'
                            : 'Day 1 Private Sanctuary Theme'}
                    </span>
                  </span>
                  <span className="text-[11px] font-mono text-[#D2D2D2]">
                    {savingTheme
                      ? 'Saving...'
                      : user.lgbtqBlessed && user.activeTheme === 'lgbtq'
                        ? 'Grant Active'
                        : user.winterBlessed && user.activeTheme === 'winter'
                          ? 'Winter Active'
                          : user.day1Blessed && user.activeTheme === 'day1'
                            ? 'Day 1 Active'
                            : 'Classic Active'}
                  </span>
                </div>

                <p className="text-xs text-[#D2D2D2] leading-relaxed">
                  Your account has been granted exclusive theme access. Switch anytime — your choice syncs automatically across every laptop and phone.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={savingTheme || !user.emailVerified}
                    onClick={() => void handleSelectTheme('default')}
                    className={`p-3 rounded-xl text-left border transition-all cursor-pointer disabled:opacity-60 space-y-2 ${
                      (user.activeTheme || 'default') === 'default'
                        ? 'glass-cobalt border-[#FFFFFF]/70 text-[#141414]'
                        : 'glass-control border-[#FFFFFF]/10 text-[#D2D2D2] hover:text-[#FFFFFF]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">LIDLFLIX Modern</span>
                      {(user.activeTheme || 'default') === 'default' && (
                        <Check className="w-3.5 h-3.5 text-[#141414] shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-md bg-[#0F0F0F] border border-[#FFFFFF]/20" />
                      <span className="w-4 h-4 rounded-md bg-[#E61E2A]" />
                      <span className="w-4 h-4 rounded-md bg-[#FFFFFF]" />
                      <span
                        className={`text-[11px] ml-1 ${
                          (user.activeTheme || 'default') === 'default'
                            ? 'text-[#141414]/80'
                            : 'text-[#B3B3B3]'
                        }`}
                      >
                        Cobalt
                      </span>
                    </div>
                  </button>

                  {user.winterBlessed && (
                    <button
                      type="button"
                      disabled={savingTheme || !user.emailVerified}
                      onClick={() => void handleSelectTheme('winter')}
                      className={`p-3 rounded-xl text-left border transition-all cursor-pointer disabled:opacity-60 space-y-2 ${
                        user.activeTheme === 'winter'
                          ? 'border-[#F9A8D4] bg-[#26122E] text-[#FFFFFF] shadow-[0_0_24px_-8px_rgba(249,168,212,0.58)]'
                          : 'glass-control border-[#FFFFFF]/10 text-[#D2D2D2] hover:border-[#F9A8D4]/50 hover:text-[#FFFFFF]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#FBCFE8]">
                          <Snowflake className="w-3 h-3 text-[#F9A8D4]" aria-hidden="true" />
                          <span>Winter</span>
                        </span>
                        {user.activeTheme === 'winter' && (
                          <Check className="w-3.5 h-3.5 text-[#F9A8D4] shrink-0" />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-4 h-4 rounded-md bg-[#0E0816] border border-[#F9A8D4]/50" />
                        <span
                          className="w-4 h-4 rounded-md"
                          style={{
                            background: 'linear-gradient(135deg, #fce7f3 0%, #f472b6 100%)',
                          }}
                        />
                        <span className="w-4 h-4 rounded-md bg-[#BAE6FD]" />
                        <span className="text-[11px] text-[#F5D0FE] ml-1">Rose Pearl</span>
                      </div>
                    </button>
                  )}

                  {user.day1Blessed && (
                    <button
                      type="button"
                      disabled={savingTheme || !user.emailVerified}
                      onClick={() => void handleSelectTheme('day1')}
                      className={`p-3 rounded-xl text-left border transition-all cursor-pointer disabled:opacity-60 space-y-2 ${
                        user.activeTheme === 'day1'
                          ? 'border-[#F6D365] bg-[#1A140B] text-[#FFFFFF] shadow-[0_0_24px_-8px_rgba(246,201,69,0.5)]'
                          : 'glass-control border-[#FFFFFF]/10 text-[#D2D2D2] hover:border-[#F6D365]/40 hover:text-[#FFFFFF]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#F6D365]">Day 1</span>
                        {user.activeTheme === 'day1' && (
                          <Check className="w-3.5 h-3.5 text-[#F6D365] shrink-0" />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-4 h-4 rounded-md bg-[#050408] border border-[#F6D365]/45" />
                        <span
                          className="w-4 h-4 rounded-md"
                          style={{
                            background: 'linear-gradient(180deg, #fef08a 0%, #d99b26 100%)',
                          }}
                        />
                        <span className="w-4 h-4 rounded-md bg-[#6C460E]" />
                        <span className="text-[11px] text-[#C4B89B] ml-1">Obsidian</span>
                      </div>
                    </button>
                  )}

                  {user.lgbtqBlessed && (
                    <button
                      type="button"
                      disabled={savingTheme || !user.emailVerified}
                      onClick={() => void handleSelectTheme('lgbtq')}
                      className={`p-3 rounded-xl text-left border transition-all cursor-pointer disabled:opacity-60 space-y-2 ${
                        user.activeTheme === 'lgbtq'
                          ? 'border-[#C4B5FD] bg-[#1B1130] text-[#FFFFFF] shadow-[0_0_24px_-8px_rgba(192,132,252,0.58)]'
                          : 'glass-control border-[#FFFFFF]/10 text-[#D2D2D2] hover:border-[#C4B5FD]/50 hover:text-[#FFFFFF]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E9D5FF]">
                          <PrideBadge size="xs" />
                          <span>Grant</span>
                        </span>
                        {user.activeTheme === 'lgbtq' && (
                          <Check className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-4 h-4 rounded-md bg-[#090712] border border-[#C4B5FD]/50" />
                        <span
                          className="w-8 h-4 rounded-md"
                          style={{
                            background:
                              'linear-gradient(90deg, #FB7185 0%, #FACC15 35%, #34D399 68%, #C084FC 100%)',
                          }}
                        />
                        <span className="text-[11px] text-[#DDD6FE] ml-1">Pride Prism</span>
                      </div>
                    </button>
                  )}
                </div>

                {!user.emailVerified && (
                  <p className="text-xs text-[#FDE68A]">
                    Verify your email to save and sync your theme across devices.
                  </p>
                )}
                {themeError && (
                  <p className="flex items-center gap-1.5 text-xs text-red-300" role="alert">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{themeError}</span>
                  </p>
                )}
                {themeSaved && !themeError && (
                  <p className="flex items-center gap-1.5 text-xs text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Synced to your account across all devices.</span>
                  </p>
                )}
              </div>
            )}

            {/* Custom Photo Uploader */}
            <div className="space-y-3 rounded-2xl glass-control p-4 border border-[#FFFFFF]/5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider font-mono">
                  Profile Picture
                </span>
                {avatarUrlDraft && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="text-xs text-[#FCA5A5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Reset to Icon</span>
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4">
                <ProfileAvatar
                  profile={activeProfile}
                  avatarUrl={avatarUrlDraft}
                  size="xl"
                  className="ring-2 ring-[#FFFFFF]/50"
                />

                <div className="space-y-2.5 flex-1 min-w-0 w-full text-center sm:text-left">
                  <p className="text-xs text-[#D2D2D2] leading-relaxed">
                    Set a custom photo from your device or paste a public image link.
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleFileChange(e)}
                    />

                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl glass-gold text-xs font-bold text-[#141414] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingPhoto ? 'Processing...' : 'Upload Photo'}</span>
                    </button>
                  </div>

                  {/* Direct URL input */}
                  <div className="flex items-center gap-1.5 pt-1">
                    <div className="relative flex-1 min-w-0">
                      <LinkIcon className="w-3.5 h-3.5 text-[#808080] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="url"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        placeholder="https://.../avatar.jpg"
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg glass-control focus:!border-[#FFFFFF]/70 focus:outline-none text-xs text-[#FFFFFF] placeholder:text-[#808080] bg-[#141414]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyUrl}
                      className="px-3 py-1.5 rounded-lg glass-cobalt text-xs font-semibold text-[#141414] cursor-pointer shrink-0"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Favorite Genres Selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#D2D2D2] flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5 text-[#FFFFFF]" />
                  <span>Favourite Genres</span>
                </label>
                <span className="text-[11px] font-mono text-[#B3B3B3]">
                  {favoriteGenres.length} selected
                </span>
              </div>
              <p className="text-xs text-[#B3B3B3]">
                Select the types of movies and shows you enjoy most.
              </p>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {PERSONALIZATION_GENRES.map((genre) => {
                  const isSelected = favoriteGenres.includes(genre.id);
                  return (
                    <button
                      key={genre.id}
                      type="button"
                      onClick={() => handleToggleGenre(genre.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                        isSelected
                          ? 'glass-gold text-[#141414] font-bold shadow-sm'
                          : 'glass-control text-[#D2D2D2] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[2.5]" />}
                      <span>{genre.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Playback & Viewing Preferences */}
            <div className="space-y-3.5 border-t border-[#FFFFFF]/10 pt-4">
              <span className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-[#FFFFFF]" />
                <span>Viewing Experience</span>
              </span>

              {/* Autoplay Next Episode */}
              <div className="flex items-center justify-between gap-3 rounded-2xl glass-control p-3.5 border border-[#FFFFFF]/5">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-[#FFFFFF] block">
                    Autoplay Next Episode
                  </span>
                  <span className="text-[11px] text-[#B3B3B3] block">
                    Automatically roll into the next episode when watching TV series.
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={autoplayNextEpisode}
                    onChange={(e) => {
                      setAutoplayNextEpisode(e.target.checked);
                      setPersonalizeSaved(false);
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#E61E2A]" />
                </label>
              </div>

              {/* Subtitle Language Defaults */}
              <div className="space-y-1.5">
                <label
                  htmlFor="default-subtitles-select"
                  className="text-xs font-semibold text-[#D2D2D2] flex items-center gap-1.5"
                >
                  <Subtitles className="w-3.5 h-3.5 text-[#FFFFFF]" />
                  <span>Default Subtitles</span>
                </label>
                <select
                  id="default-subtitles-select"
                  value={defaultSubtitles}
                  onChange={(e) => {
                    setDefaultSubtitles(e.target.value);
                    setPersonalizeSaved(false);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control text-xs text-[#FFFFFF] bg-[#141414] focus:!border-[#FFFFFF]/70 focus:outline-none cursor-pointer"
                >
                  {SUBTITLE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code} className="bg-[#141414] text-[#FFFFFF]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Error or Success Notice */}
            {personalizeError && (
              <p className="flex items-center gap-1.5 text-xs text-red-300" role="alert">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{personalizeError}</span>
              </p>
            )}
            {personalizeSaved && (
              <p className="flex items-center gap-1.5 text-xs text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Personalization settings saved!</span>
              </p>
            )}

            {/* Save Button */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={savingPersonalize}
                className="px-6 py-2.5 rounded-xl glass-gold text-xs font-bold text-[#141414] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-md shadow-[#FFFFFF]/10"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{savingPersonalize ? 'Saving...' : 'Save Personalization'}</span>
              </button>
            </div>
          </form>
        )}

        {/* ============================================================== */}
        {/* TAB 4: REFER A FRIEND                                          */}
        {/* ============================================================== */}
        {activeTab === 'refer' && siteConfig.referralsEnabled !== false && <ReferFriendPanel />}

        {/* ============================================================== */}
        {/* TAB 5: SECURITY & SIGN OUT                                     */}
        {/* ============================================================== */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            {/* Change Password Form */}
            <form onSubmit={handleSavePassword} className="space-y-3.5" noValidate>
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider font-mono">
                  {usesPasswordForm
                    ? hasExistingPassword
                      ? 'Set a New Password'
                      : 'Create a Password'
                    : user.isKeyAccount
                      ? 'Change Password or PIN'
                      : 'Change Password'}
                </h3>
                <p className="text-xs text-[#B3B3B3]">
                  {usesPasswordForm
                    ? hasExistingPassword
                      ? `You signed in with Google. Set a new password for ${user.email || 'your email'} — this replaces any existing password and lets you sign in with email and password.`
                      : `You signed in with Google. Create a password to also sign in with ${user.email || 'your email'} and password on any device.`
                    : user.isKeyAccount
                      ? `Sign in on any device using @${user.username} and this password or 6+ character PIN.`
                      : 'Ensure your account is protected with a strong, memorable password.'}
                </p>
              </div>

              {!usesPasswordForm && (
                <input
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={user.isKeyAccount ? 'Current password or PIN' : 'Current password'}
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080] bg-[#141414]"
                />
              )}
              <input
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={
                  user.isKeyAccount
                    ? 'New password or PIN (6+ characters)'
                    : 'New password (6+ characters)'
                }
                className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080] bg-[#141414]"
              />
              <input
                type="password"
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder={
                  user.isKeyAccount ? 'Confirm new password or PIN' : 'Confirm new password'
                }
                className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080] bg-[#141414]"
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
                  <span>
                    {passwordCreated
                      ? 'Password set. You can now sign in with your email and password.'
                      : user.isKeyAccount
                        ? 'Password / PIN updated successfully.'
                        : 'Password updated successfully.'}
                  </span>
                </p>
              )}

              <button
                type="submit"
                disabled={savingPassword}
                className="px-4 py-2.5 rounded-xl glass-gold disabled:opacity-60 text-xs font-bold text-[#141414] whitespace-nowrap cursor-pointer"
              >
                {savingPassword
                  ? usesPasswordForm
                    ? hasExistingPassword
                      ? 'Saving...'
                      : 'Creating...'
                    : 'Updating...'
                  : usesPasswordForm
                    ? hasExistingPassword
                      ? 'Set New Password'
                      : 'Create Password'
                    : user.isKeyAccount
                      ? 'Update Password / PIN'
                      : 'Update Password'}
              </button>
            </form>

            {/* Sign Out Section */}
            <div className="border-t border-[#FFFFFF]/10 pt-4 flex items-center justify-between">
              <span className="text-xs text-[#B3B3B3]">Sign out of this session</span>
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl glass-control hover:!border-red-400/60 hover:text-red-200 text-xs font-semibold text-[#D2D2D2] whitespace-nowrap cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
