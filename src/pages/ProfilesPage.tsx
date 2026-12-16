import React, { useState } from 'react';
import {
  Check,
  Edit2,
  Pencil,
  Plus,
  Trash2,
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

interface ProfilesPageProps {
  onSelectProfile: (profile: FamilyProfile) => void;
  onBackToLanding?: () => void;
}

export function ProfilesPage({ onSelectProfile, onBackToLanding }: ProfilesPageProps) {
  const { profiles, activeProfile, canAddProfile, setActiveProfile, addProfile, updateProfile, deleteProfile } =
    useProfile();

  const [isManaging, setIsManaging] = useState(false);
  const [editingProfile, setEditingProfile] = useState<FamilyProfile | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Form state for add/edit modal
  const [formName, setFormName] = useState('');
  const [formColor, setFormColor] = useState<string>(PROFILE_COLORS[0]);
  const [formIcon, setFormIcon] = useState<string>('smile');
  const [formError, setFormError] = useState('');

  const openAddModal = () => {
    if (!canAddProfile) return;
    const defaultColor = PROFILE_COLORS[profiles.length % PROFILE_COLORS.length];
    setFormName('');
    setFormColor(defaultColor);
    setFormIcon('smile');
    setFormError('');
    setIsCreating(true);
    setEditingProfile(null);
  };

  const openEditModal = (profile: FamilyProfile) => {
    setFormName(profile.name);
    setFormColor(profile.avatarColor);
    setFormIcon(profile.avatarIcon);
    setFormError('');
    setEditingProfile(profile);
    setIsCreating(false);
  };

  const handleCloseModal = () => {
    setIsCreating(false);
    setEditingProfile(null);
    setFormError('');
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = formName.trim();
    if (!trimmed) {
      setFormError('Please enter a profile name.');
      return;
    }
    if (trimmed.length > 20) {
      setFormError('Profile name must be 20 characters or fewer.');
      return;
    }

    if (isCreating) {
      const created = addProfile(trimmed, formColor, formIcon);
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
      });
      handleCloseModal();
    }
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Are you sure you want to delete this profile and its history?')) {
      deleteProfile(id);
      handleCloseModal();
    }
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
    <div className="min-h-screen bg-[#07090F] text-[#F8FAFC] flex flex-col justify-between relative overflow-hidden select-none">
      {/* Background radial glow */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#0050AA]/20 via-[#07090F]/80 to-[#07090F]" />

      {/* Top Navbar Header */}
      <header className="relative z-10 px-6 sm:px-10 py-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => (onBackToLanding ? onBackToLanding() : null)}
          className="font-display text-2xl font-extrabold tracking-tight whitespace-nowrap flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFF000] rounded-sm py-1"
          aria-label="Lidlflix Home"
        >
          <div className="relative inline-flex">
            <span
              className="absolute -top-5 -left-3.5 text-xl sm:text-2xl select-none pointer-events-none z-20 transform -rotate-12"
              aria-hidden="true"
            >
              🎅
            </span>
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
        <div className="text-center space-y-2 mb-10 sm:mb-14">
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            Who&#39;s Watching?
          </h1>
          <p className="text-sm sm:text-base text-[#94A3B8] max-w-md mx-auto">
            {isManaging
              ? 'Select any profile to edit its name, icon, or color.'
              : 'Choose your profile to keep your Continue Watching progress and My List separated.'}
          </p>
        </div>

        {/* Profiles Grid */}
        <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10 mb-12">
          {profiles.map((profile) => {
            const isCurrent = profile.id === activeProfile.id;
            return (
              <div
                key={profile.id}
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
                    className={`transition-all duration-200 transform group-hover:scale-105 group-hover:ring-4 group-hover:ring-[#FFF000] ${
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

                  {/* Main profile star indicator */}
                  {profile.isMain && !isManaging && (
                    <span
                      title="Primary Family Account"
                      className="absolute -top-1.5 -right-1.5 bg-[#FFF000] text-[#07090F] text-[10px] font-extrabold px-1.5 py-0.5 rounded-full shadow-md"
                    >
                      MAIN
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-sm sm:text-base font-semibold text-[#CBD5E1] group-hover:text-white transition-colors max-w-[120px] truncate text-center">
                    {profile.name}
                  </span>
                  {isManaging && <Edit2 className="w-3.5 h-3.5 text-[#FFF000]" />}
                </div>
              </div>
            );
          })}

          {/* Add Profile slot (if under 5 profiles) */}
          {canAddProfile && (
            <div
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
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl sm:rounded-3xl border-2 border-dashed border-white/30 group-hover:border-[#FFF000] group-hover:bg-[#FFF000]/10 flex flex-col items-center justify-center text-white/50 group-hover:text-[#FFF000] transition-all duration-200 transform group-hover:scale-105">
                <Plus className="w-10 h-10 stroke-[2]" />
              </div>
              <span className="text-sm sm:text-base font-medium text-[#94A3B8] group-hover:text-white transition-colors">
                Add Profile
              </span>
            </div>
          )}
        </div>

        {/* Manage Profiles / Done button */}
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => setIsManaging((prev) => !prev)}
            className={`px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold tracking-wider uppercase border transition-colors cursor-pointer ${
              isManaging
                ? 'bg-[#FFF000] border-[#FFF000] text-[#07090F] hover:brightness-95'
                : 'bg-transparent border-white/20 text-[#94A3B8] hover:border-white hover:text-white'
            }`}
          >
            {isManaging ? 'Done' : 'Manage Profiles'}
          </button>
        </div>
      </main>

      {/* Footer Info */}
      <footer className="relative z-10 py-6 text-center text-xs text-[#64748B]">
        <span>Up to 5 family profiles with personal watch progress &amp; My List.</span>
      </footer>

      {/* Add / Edit Profile Modal */}
      {(isCreating || editingProfile) && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#0F1420] border border-white/20 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl relative space-y-6">
            <button
              type="button"
              onClick={handleCloseModal}
              className="absolute top-5 right-5 text-[#94A3B8] hover:text-white cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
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
            <div className="flex items-center justify-center py-2">
              <ProfileAvatar icon={formIcon} color={formColor} size="xl" />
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
                  maxLength={20}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#182032] border border-white/20 focus:border-[#FFF000] focus:outline-none text-white text-sm"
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
                      className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                        formIcon === item.id
                          ? 'bg-[#0050AA] border-[#FFF000] text-white'
                          : 'bg-[#182032] border-white/10 text-[#94A3B8] hover:text-white hover:border-white/20'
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
              <div className="flex items-center justify-between gap-3 pt-3">
                {editingProfile && !editingProfile.isMain && profiles.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => handleDelete(editingProfile.id)}
                    className="px-3 py-2 rounded-xl border border-red-500/30 hover:bg-red-500/10 text-red-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#FFF000] hover:brightness-95 text-[#07090F] text-xs font-bold cursor-pointer transition-colors"
                  >
                    {isCreating ? 'Create Profile' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
