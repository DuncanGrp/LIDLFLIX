import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  Check,
  Edit2,
  Link as LinkIcon,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ProfileAvatar } from '../components/ProfileAvatar';
import {
  FamilyProfile,
  MAX_FAMILY_PROFILES,
  PROFILE_COLORS,
  PROFILE_ICONS,
  useProfile,
} from '../context/ProfileContext';
import { useAccount } from '../context/AccountContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { isValidImageUrl, processAvatarFile } from '../utils/avatarUtils';

interface ProfilesPageProps {
  onSelectProfile: (profile: FamilyProfile) => void;
  onBackToLanding?: () => void;
}

export function ProfilesPage({ onSelectProfile, onBackToLanding }: ProfilesPageProps) {
  const { user, updatePhotoUrl } = useAccount();
  const { profiles, activeProfile, canAddProfile, setActiveProfile, addProfile, updateProfile, deleteProfile } =
    useProfile();
  const { siteConfig } = useSiteConfig();

  const [isManaging, setIsManaging] = useState(false);
  const [editingProfile, setEditingProfile] = useState<FamilyProfile | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Form state for add/edit modal
  const [formName, setFormName] = useState('');
  const [formColor, setFormColor] = useState<string>(PROFILE_COLORS[0]);
  const [formIcon, setFormIcon] = useState<string>('smile');
  const [formAvatarUrl, setFormAvatarUrl] = useState<string>('');
  const [showUrlField, setShowUrlField] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const openAddModal = () => {
    if (!canAddProfile) return;
    const defaultColor = PROFILE_COLORS[profiles.length % PROFILE_COLORS.length];
    setFormName('');
    setFormColor(defaultColor);
    setFormIcon('smile');
    setFormAvatarUrl('');
    setShowUrlField(false);
    setFormError('');
    setConfirmDeleteId(null);
    setIsCreating(true);
    setEditingProfile(null);
  };

  const openEditModal = (profile: FamilyProfile) => {
    setFormName(profile.name);
    setFormColor(profile.avatarColor);
    setFormIcon(profile.avatarIcon);
    setFormAvatarUrl(profile.avatarUrl || '');
    setShowUrlField(Boolean(profile.avatarUrl && profile.avatarUrl.startsWith('https://')));
    setFormError('');
    setConfirmDeleteId(null);
    setEditingProfile(profile);
    setIsCreating(false);
  };

  const handleCloseModal = () => {
    setIsCreating(false);
    setEditingProfile(null);
    setFormAvatarUrl('');
    setShowUrlField(false);
    setFormError('');
    setConfirmDeleteId(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingPhoto(true);
    setFormError('');
    try {
      const dataUrl = await processAvatarFile(file);
      setFormAvatarUrl(dataUrl);
      setShowUrlField(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to process avatar image.');
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = formName.trim();
    if (!trimmed) {
      setFormError('Please enter a profile name.');
      return;
    }
    if (trimmed.length > 24) {
      setFormError('Profile name must be 24 characters or fewer.');
      return;
    }

    const cleanAvatarUrl = formAvatarUrl.trim();
    if (cleanAvatarUrl && !isValidImageUrl(cleanAvatarUrl)) {
      setFormError('Please enter a valid HTTPS image URL or upload an image file.');
      return;
    }

    if (isCreating) {
      const created = addProfile(trimmed, formColor, formIcon, cleanAvatarUrl || undefined);
      if (created) {
        handleCloseModal();
      } else {
        setFormError(`Maximum limit of ${MAX_FAMILY_PROFILES} family profiles reached.`);
      }
    } else if (editingProfile) {
      updateProfile(editingProfile.id, {
        name: trimmed,
        avatarColor: formColor,
        avatarIcon: formIcon,
        avatarUrl: cleanAvatarUrl || '',
      });
      if ((editingProfile.isMain || editingProfile.id === 'profile_main') && user?.emailVerified) {
        void updatePhotoUrl(cleanAvatarUrl).catch(() => undefined);
      }
      handleCloseModal();
    }
  };

  const handleConfirmDelete = (id: string) => {
    deleteProfile(id);
    handleCloseModal();
  };

  const handleProfileClick = (profile: FamilyProfile) => {
    if (isManaging) {
      openEditModal(profile);
    } else {
      setActiveProfile(profile.id);
      onSelectProfile(profile);
    }
  };

  return (
    <div className="min-h-screen text-[#F8FAFC] flex flex-col justify-between relative overflow-hidden select-none">

      {/* Top Navbar Header */}
      <header className="relative z-10 px-6 sm:px-10 py-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => (onBackToLanding ? onBackToLanding() : null)}
          className="font-display text-2xl font-extrabold tracking-tight whitespace-nowrap flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFF000] rounded-sm py-1"
          aria-label="Lidlflix Home"
        >
          <div className="relative inline-flex">
            {siteConfig.holidayThemeEnabled && (
              <span
                className="absolute -top-5 -left-3.5 text-xl sm:text-2xl select-none pointer-events-none z-20 transform -rotate-12"
                aria-hidden="true"
              >
                🎅
              </span>
            )}
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#0050AA] border border-[#FFF000] leading-none">
              <span className="text-[#FFF000]">LIDL</span>
              <span className="text-white ml-0.5">FLIX</span>
              <span className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-[#E60A14]" aria-hidden="true" />
            </span>
          </div>
        </button>

        {onBackToLanding && (
          <button
            type="button"
            onClick={onBackToLanding}
            className="text-xs font-semibold text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
          >
            Exit to Welcome
          </button>
        )}
      </header>

      {/* Main Center Content: Who is Watching? */}
      <main className="relative z-10 max-w-4xl mx-auto px-4 py-8 sm:py-12 w-full flex flex-col items-center justify-center flex-1">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="text-center space-y-2 mb-10 sm:mb-14"
        >
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            Who&#39;s Watching?
          </h1>
          <p className="text-sm sm:text-base text-[#94A3B8] max-w-md mx-auto">
            {isManaging
              ? 'Select any profile to edit its name, icon, or color.'
              : 'Every profile keeps its own Continue Watching progress and My List synced across devices.'}
          </p>
        </motion.div>

        {/* Profiles Grid */}
        <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10 mb-12">
          {profiles.map((profile, idx) => {
            const isCurrent = profile.id === activeProfile.id;
            return (
              <motion.div
                key={profile.id}
                initial={{ opacity: 0, y: 16, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  duration: 0.32,
                  delay: Math.min(idx * 0.055, 0.28),
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.96 }}
                className="group flex flex-col items-center gap-3 cursor-pointer focus:outline-none"
                onClick={() => handleProfileClick(profile)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleProfileClick(profile);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-label={
                  isManaging
                    ? `Edit profile ${profile.name}`
                    : `Switch to ${profile.name}'s profile`
                }
              >
                <div className="relative">
                  <ProfileAvatar
                    profile={profile}
                    size="xl"
                    className={`transition-all duration-200 group-hover:ring-4 group-hover:ring-[#FFF000] ${
                      isCurrent && !isManaging
                        ? 'ring-4 ring-[#0050AA] shadow-2xl'
                        : 'ring-2 ring-white/10'
                    }`}
                  />

                  {/* Edit icon overlay in manage mode */}
                  {isManaging && (
                    <div className="absolute inset-0 rounded-2xl sm:rounded-3xl bg-black/60 backdrop-blur-xs flex items-center justify-center border-2 border-[#FFF000] text-[#FFF000]">
                      <Pencil className="w-8 h-8 drop-shadow-md" />
                    </div>
                  )}

                  {/* Main profile indicator */}
                  {profile.isMain && !isManaging && (
                    <span
                      title="Primary Family Account"
                      className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-[#07090F]/90 border border-[#FFF000]/70 text-[#FFF000] text-[9px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full shadow-md"
                    >
                      Main
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 pt-0.5">
                  <span className="text-sm sm:text-base font-semibold text-[#CBD5E1] group-hover:text-white transition-colors max-w-[120px] truncate text-center">
                    {profile.name}
                  </span>
                  {isManaging && <Edit2 className="w-3.5 h-3.5 text-[#FFF000]" />}
                </div>
              </motion.div>
            );
          })}

          {/* Add Profile slot (if under 5 profiles) */}
          {canAddProfile && (
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{
                duration: 0.32,
                delay: Math.min(profiles.length * 0.055, 0.32),
                ease: [0.16, 1, 0.3, 1],
              }}
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.96 }}
              className="group flex flex-col items-center gap-3 cursor-pointer focus:outline-none"
              onClick={openAddModal}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openAddModal();
                }
              }}
              tabIndex={0}
              role="button"
              aria-label="Add new family profile"
            >
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl sm:rounded-3xl glass-control border-dashed border-white/30 group-hover:border-[#FFF000] flex flex-col items-center justify-center text-white/60 group-hover:text-[#FFF000] transition-colors duration-200">
                <Plus className="w-10 h-10 stroke-[2]" />
              </div>
              <span className="text-sm sm:text-base font-medium text-[#CBD5E1] group-hover:text-white transition-colors pt-0.5">
                Add Profile
              </span>
            </motion.div>
          )}
        </div>

        {/* Manage Profiles / Done button */}
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => setIsManaging((prev) => !prev)}
            className={`px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold tracking-wider uppercase cursor-pointer ${
              isManaging
                ? 'glass-gold'
                : 'glass-control text-[#CBD5E1] hover:text-white'
            }`}
          >
            {isManaging ? 'Done' : 'Manage Profiles'}
          </button>
        </div>
      </main>

      {/* Footer Info */}
      <footer className="relative z-10 py-6 text-center text-xs text-[#64748B]">
        <span>Up to 5 family profiles with personal watch progress &amp; My List synced across devices.</span>
      </footer>

      {/* Add / Edit Profile Modal */}
      <AnimatePresence>
      {(isCreating || editingProfile) && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="glass-elevated rounded-3xl p-6 sm:p-8 max-w-md w-full relative space-y-6"
          >
            <button
              type="button"
              onClick={handleCloseModal}
              className="absolute top-5 right-5 w-8 h-8 rounded-full glass-control text-[#CBD5E1] hover:text-white flex items-center justify-center cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-white">
                {isCreating ? 'Add Family Profile' : 'Edit Profile'}
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Personalize this profile&#39;s name, avatar icon, and favorite color.
              </p>
            </div>

            {/* Avatar Live Preview */}
            <div className="flex flex-col items-center justify-center py-2 gap-3">
              <ProfileAvatar icon={formIcon} color={formColor} avatarUrl={formAvatarUrl} size="xl" />

              {/* Photo Upload / URL Controls */}
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                  id="profile-avatar-file-input"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="px-3 py-1.5 rounded-xl glass-control hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 text-[#CBD5E1] cursor-pointer"
                >
                  {uploadingPhoto ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FFF000]" />
                  ) : (
                    <Upload className="w-3.5 h-3.5 text-[#FFF000]" />
                  )}
                  <span>Upload Photo</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowUrlField((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    showUrlField
                      ? 'glass-cobalt border-[#FFF000] text-white'
                      : 'glass-control text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <LinkIcon className="w-3.5 h-3.5 text-[#FFF000]" />
                  <span>Image URL</span>
                </button>

                {formAvatarUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormAvatarUrl('');
                      setShowUrlField(false);
                    }}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-red-400 hover:text-red-300 glass-control inline-flex items-center gap-1 cursor-pointer"
                    title="Remove custom photo and use icon"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {showUrlField && (
                <div className="w-full space-y-1">
                  <input
                    type="url"
                    value={formAvatarUrl.startsWith('data:') ? '' : formAvatarUrl}
                    onChange={(e) => setFormAvatarUrl(e.target.value.trim())}
                    placeholder="https://example.com/avatar.jpg"
                    className="w-full px-3 py-2 rounded-xl glass-control focus:border-[#FFF000] focus:outline-none text-white text-xs"
                  />
                  <p className="text-[11px] text-[#94A3B8]">
                    Paste any public image link (HTTPS).
                  </p>
                </div>
              )}
            </div>

            <form onSubmit={handleSaveModal} className="space-y-5">
              {/* Name Input */}
              <div className="space-y-2">
                <label htmlFor="profile-name-input" className="block text-xs font-semibold text-[#CBD5E1]">
                  Profile Name
                </label>
                <input
                  id="profile-name-input"
                  type="text"
                  value={formName}
                  onChange={(e) => {
                    setFormName(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="e.g. Mum, Dad, Kids, Alex"
                  maxLength={24}
                  className="w-full px-4 py-2.5 rounded-xl glass-control focus:border-[#FFF000] focus:outline-none text-white text-sm"
                  autoFocus
                />
                {formError && <p className="text-xs text-[#E60A14] font-medium">{formError}</p>}
              </div>

              {/* Color Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#CBD5E1]">
                  Avatar Color
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  {PROFILE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setFormColor(c)}
                      className="w-8 h-8 rounded-full border-2 transition-transform cursor-pointer flex items-center justify-center hover:scale-110"
                      style={{
                        backgroundColor: c,
                        borderColor: formColor === c ? '#FFF' : 'transparent',
                      }}
                      aria-label={`Select color ${c}`}
                    >
                      {formColor === c && <Check className="w-4 h-4 text-white drop-shadow-md" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Icon Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#CBD5E1]">
                  Avatar Icon
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {PROFILE_ICONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFormIcon(item.id)}
                      className={`p-2.5 rounded-xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                        formIcon === item.id
                          ? 'glass-cobalt border-[#FFF000] text-white'
                          : 'glass-control text-[#CBD5E1] hover:text-white'
                      }`}
                      aria-label={item.label}
                    >
                      <ProfileAvatar
                        icon={item.id}
                        color={formColor}
                        size="xs"
                        className="rounded-md"
                      />
                      <span className="text-[10px] font-medium">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
                {editingProfile && !editingProfile.isMain && profiles.length > 1 ? (
                  confirmDeleteId === editingProfile.id ? (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleConfirmDelete(editingProfile.id)}
                        className="px-3 py-2 rounded-xl bg-red-500/25 border border-red-500/60 hover:bg-red-500/35 text-red-200 text-xs font-bold cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 rounded-xl glass-control text-xs font-semibold text-[#CBD5E1] hover:text-white cursor-pointer"
                      >
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(editingProfile.id)}
                      className="px-3 py-2 rounded-xl border border-red-500/30 hover:bg-red-500/15 text-red-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="px-4 py-2 rounded-xl glass-control text-xs font-semibold text-[#CBD5E1] hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl glass-gold text-xs font-bold cursor-pointer"
                  >
                    {isCreating ? 'Create Profile' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
