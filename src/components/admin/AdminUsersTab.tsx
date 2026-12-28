import React, { useMemo, useState } from 'react';
import {
  KeyRound,
  MessageSquare,
  Pencil,
  Save,
  ShieldCheck,
  Snowflake,
  Trash2,
} from 'lucide-react';
import { Day1Badge } from '../Day1Badge';
import { PrideBadge } from '../PrideBadge';
import { VerifiedBadge } from '../VerifiedBadge';
import {
  AdminEmptyState,
  AdminPill,
  AdminSearchField,
  AdminSegmented,
  AdminSkeleton,
} from './AdminUI';
import type { DmComposerContext } from './SendDmModal';
import {
  deleteAdminUserFromFirestore,
  grantAdminRoleInFirestore,
  revokeAdminRoleInFirestore,
  updateAdminUserInFirestore,
} from '../../services/firebaseAdmin';
import type { AccountThemeId } from '../../types/account';
import type { AdminUserSummary } from '../../types/admin';

type UserFilter = 'all' | 'verified' | 'day1' | 'winter' | 'lgbtq' | 'suspended';

interface AdminUsersTabProps {
  usersList: AdminUserSummary[];
  loading: boolean;
  totalRegisteredUsers: number | null;
  isSiteOwner: boolean;
  currentOwnerUid?: string;
  adminUids: Set<string>;
  onUserPatched: (userId: string, patch: Partial<AdminUserSummary>) => void;
  onUserDeleted: (userId: string) => void;
  onAdminUidAdded: (uid: string) => void;
  onAdminUidRemoved: (uid: string) => void;
  onOpenKeysConsole: (targetUid?: string) => void;
  onOpenDm: (ctx: DmComposerContext) => void;
  onBanner: (msg: string) => void;
  formatDate: (ms: number) => string;
}

export function AdminUsersTab({
  usersList,
  loading,
  totalRegisteredUsers,
  isSiteOwner,
  currentOwnerUid,
  adminUids,
  onUserPatched,
  onUserDeleted,
  onAdminUidAdded,
  onAdminUidRemoved,
  onOpenKeysConsole,
  onOpenDm,
  onBanner,
  formatDate,
}: AdminUsersTabProps) {
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userFilter, setUserFilter] = useState<UserFilter>('all');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editVerified, setEditVerified] = useState(false);
  const [editSuspended, setEditSuspended] = useState(false);
  const [editDay1Blessed, setEditDay1Blessed] = useState(false);
  const [editWinterBlessed, setEditWinterBlessed] = useState(false);
  const [editLgbtqBlessed, setEditLgbtqBlessed] = useState(false);
  const [editActiveTheme, setEditActiveTheme] = useState<AccountThemeId>('default');
  const [editIsAdmin, setEditIsAdmin] = useState(false);
  const [savingUserEdit, setSavingUserEdit] = useState(false);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [localError, setLocalError] = useState('');

  const suspendedUsersCount = useMemo(
    () => usersList.filter((u) => u.suspended).length,
    [usersList]
  );
  const verifiedUsersCount = useMemo(
    () => usersList.filter((u) => u.verified).length,
    [usersList]
  );
  const day1UsersCount = useMemo(
    () => usersList.filter((u) => u.day1Blessed).length,
    [usersList]
  );
  const winterUsersCount = useMemo(
    () => usersList.filter((u) => u.winterBlessed).length,
    [usersList]
  );
  const lgbtqUsersCount = useMemo(
    () => usersList.filter((u) => u.lgbtqBlessed).length,
    [usersList]
  );

  const displayedTotalUsers = totalRegisteredUsers ?? usersList.length;

  const filteredUsers = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase();
    return usersList.filter((u) => {
      if (userFilter === 'verified' && !u.verified) return false;
      if (userFilter === 'day1' && !u.day1Blessed) return false;
      if (userFilter === 'winter' && !u.winterBlessed) return false;
      if (userFilter === 'lgbtq' && !u.lgbtqBlessed) return false;
      if (userFilter === 'suspended' && !u.suspended) return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q)
      );
    });
  }, [userFilter, userSearchQuery, usersList]);

  const startEditingUser = (u: AdminUserSummary) => {
    setEditingUserId(u.id);
    setEditDisplayName(u.displayName);
    setEditVerified(Boolean(u.verified));
    setEditSuspended(Boolean(u.suspended));
    setEditDay1Blessed(Boolean(u.day1Blessed));
    setEditWinterBlessed(Boolean(u.winterBlessed));
    setEditLgbtqBlessed(Boolean(u.lgbtqBlessed));
    setEditActiveTheme(u.activeTheme || 'default');
    setEditIsAdmin(adminUids.has(u.id));
    setConfirmDeleteUserId(null);
    setLocalError('');
  };

  const handleSaveUserEdit = async (e: React.FormEvent, userItem: AdminUserSummary) => {
    e.preventDefault();
    const cleanName = editDisplayName.trim();

    if (!cleanName) {
      setLocalError('Display name cannot be empty.');
      return;
    }

    setSavingUserEdit(true);
    setLocalError('');
    try {
      const payload: {
        displayName?: string;
        verified?: boolean;
        suspended?: boolean;
        day1Blessed?: boolean;
        winterBlessed?: boolean;
        lgbtqBlessed?: boolean;
        activeTheme?: AccountThemeId;
      } = {};
      if (cleanName !== userItem.displayName) {
        payload.displayName = cleanName;
      }
      if (editVerified !== Boolean(userItem.verified)) {
        payload.verified = editVerified;
      }
      if (editSuspended !== Boolean(userItem.suspended)) {
        payload.suspended = editSuspended;
      }
      if (editDay1Blessed !== Boolean(userItem.day1Blessed)) {
        payload.day1Blessed = editDay1Blessed;
      }
      if (editWinterBlessed !== Boolean(userItem.winterBlessed)) {
        payload.winterBlessed = editWinterBlessed;
      }
      if (editLgbtqBlessed !== Boolean(userItem.lgbtqBlessed)) {
        payload.lgbtqBlessed = editLgbtqBlessed;
      }
      if (editActiveTheme !== (userItem.activeTheme || 'default')) {
        payload.activeTheme = editActiveTheme;
      }
      const hasProfileChanges =
        payload.displayName !== undefined ||
        payload.verified !== undefined ||
        payload.suspended !== undefined ||
        payload.day1Blessed !== undefined ||
        payload.winterBlessed !== undefined ||
        payload.lgbtqBlessed !== undefined ||
        payload.activeTheme !== undefined;

      const isSelfOwner = isSiteOwner && currentOwnerUid === userItem.id;
      const canToggleAdmin = isSiteOwner && !isSelfOwner && userItem.accountType !== 'key';
      const currentlyAdmin = adminUids.has(userItem.id);
      const adminRoleChanged = canToggleAdmin && editIsAdmin !== currentlyAdmin;

      if (!hasProfileChanges && !adminRoleChanged) {
        setEditingUserId(null);
        setSavingUserEdit(false);
        return;
      }

      if (hasProfileChanges) {
        const updated = await updateAdminUserInFirestore(userItem.id, payload);
        onUserPatched(userItem.id, {
          displayName: updated.displayName,
          verified: Boolean(updated.verified),
          suspended: Boolean(updated.suspended),
          day1Blessed: Boolean(updated.day1Blessed),
          winterBlessed: Boolean(updated.winterBlessed),
          lgbtqBlessed: Boolean(updated.lgbtqBlessed),
          activeTheme: updated.activeTheme,
          updatedAtMs: Date.now(),
        });
      }

      if (adminRoleChanged) {
        if (editIsAdmin) {
          await grantAdminRoleInFirestore(userItem.id);
          onAdminUidAdded(userItem.id);
        } else {
          await revokeAdminRoleInFirestore(userItem.id);
          onAdminUidRemoved(userItem.id);
        }
      }

      setEditingUserId(null);
      onBanner(
        adminRoleChanged
          ? editIsAdmin
            ? `Granted Admin access and saved changes for @${userItem.username}.`
            : `Removed Admin access and saved changes for @${userItem.username}.`
          : `Updated account settings for @${userItem.username}.`
      );
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Admin request failed.');
    } finally {
      setSavingUserEdit(false);
    }
  };

  const handleDeleteUser = async (userItem: AdminUserSummary) => {
    setLocalError('');
    try {
      await deleteAdminUserFromFirestore(userItem.id);
      onUserDeleted(userItem.id);
      setConfirmDeleteUserId(null);
      if (editingUserId === userItem.id) setEditingUserId(null);
      onBanner(`Deleted account @${userItem.username} and its saved library.`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Admin request failed.');
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3 flex-1 min-w-0">
          <AdminSearchField
            value={userSearchQuery}
            onChange={setUserSearchQuery}
            placeholder="Search accounts by username or display name..."
            ariaLabel="Search accounts"
            className="flex-1 min-w-0 md:max-w-md"
          />

          <AdminSegmented<UserFilter>
            ariaLabel="Filter user accounts"
            value={userFilter}
            onChange={setUserFilter}
            options={[
              { id: 'all', label: `All (${usersList.length})` },
              { id: 'verified', label: `Verified (${verifiedUsersCount})` },
              { id: 'day1', label: `Day 1 (${day1UsersCount})` },
              { id: 'winter', label: `Winter (${winterUsersCount})` },
              { id: 'lgbtq', label: `Grant (${lgbtqUsersCount})` },
              { id: 'suspended', label: `Suspended (${suspendedUsersCount})` },
            ]}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <AdminPill tone="neutral">
          Total Registered {displayedTotalUsers}
        </AdminPill>
        <AdminPill tone="info">Showing {filteredUsers.length}</AdminPill>
        <AdminPill tone="gold">Day 1 {day1UsersCount}</AdminPill>
        <AdminPill tone="violet">Winter {winterUsersCount}</AdminPill>
        <AdminPill tone="success">Grant {lgbtqUsersCount}</AdminPill>
        {suspendedUsersCount > 0 && (
          <AdminPill tone="danger">Suspended {suspendedUsersCount}</AdminPill>
        )}
      </div>

      {localError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/40 text-sm text-[#FCA5A5] flex items-center justify-between gap-3"
        >
          <span>{localError}</span>
          <button
            type="button"
            onClick={() => setLocalError('')}
            className="text-xs text-[#FFFFFF] hover:underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading && usersList.length === 0 ? (
        <AdminSkeleton rows={3} />
      ) : filteredUsers.length === 0 ? (
        <AdminEmptyState
          title={
            usersList.length === 0
              ? 'No registered viewer accounts yet'
              : 'No accounts match your filter'
          }
          description="Viewers who sign up from the top navbar or Welcome page will appear here with their saved counts."
        />
      ) : (
        <div className="glass-surface rounded-2xl divide-y divide-[#FFFFFF]/10 overflow-hidden">
          {filteredUsers.map((userItem) => {
            const isEditing = editingUserId === userItem.id;
            const confirmingDelete = confirmDeleteUserId === userItem.id;

            return (
              <div key={userItem.id} className="p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-full glass-control flex items-center justify-center font-display text-sm font-bold text-[#FFFFFF] shrink-0"
                      aria-hidden="true"
                    >
                      {(userItem.displayName || userItem.username || '?')
                        .slice(0, 1)
                        .toUpperCase()}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-[#FFFFFF] truncate">
                          {userItem.displayName}
                        </span>
                        {userItem.verified && <VerifiedBadge />}
                        {isSiteOwner && currentOwnerUid === userItem.id && (
                          <AdminPill tone="gold" className="gap-1">
                            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                            <span>Site Owner</span>
                          </AdminPill>
                        )}
                        {isSiteOwner &&
                          currentOwnerUid !== userItem.id &&
                          adminUids.has(userItem.id) && (
                            <AdminPill tone="gold" className="gap-1">
                              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                              <span>Admin</span>
                            </AdminPill>
                          )}
                        {userItem.day1Blessed && <Day1Badge size="sm" showLabel />}
                        {userItem.winterBlessed && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#FBCFE8]">
                            <Snowflake className="w-3 h-3 text-[#F9A8D4]" aria-hidden="true" />
                            <span>Winter</span>
                          </span>
                        )}
                        {userItem.lgbtqBlessed && <PrideBadge size="xs" showLabel />}
                        <span className="font-mono text-xs text-[#FFFFFF]">
                          @{userItem.username}
                        </span>
                        {userItem.accountType === 'key' && (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#FFD100]">
                            <KeyRound className="w-3 h-3 text-[#FFFFFF]" aria-hidden="true" />
                            <span>Key Account</span>
                          </span>
                        )}
                        {userItem.suspended && (
                          <AdminPill tone="danger">Suspended</AdminPill>
                        )}
                      </div>
                      <p className="text-xs text-[#B3B3B3] font-mono tabular-nums">
                        {userItem.watchlistCount} in My List · {userItem.historyCount} in
                        Continue Watching · Joined {formatDate(userItem.createdAtMs)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenKeysConsole(userItem.id)}
                      className="px-3 py-1.5 rounded-lg glass-gold text-xs font-bold text-[#141414] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add Key</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onOpenDm({
                          recipientUid: userItem.id,
                          recipientDisplayName: userItem.displayName,
                          defaultTemplateId: 'custom',
                          lockRecipient: true,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#FFFFFF] text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare
                        className="w-3.5 h-3.5 text-[#FFFFFF]"
                        aria-hidden="true"
                      />
                      <span>Message</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        isEditing ? setEditingUserId(null) : startEditingUser(userItem)
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        isEditing
                          ? 'glass-cobalt text-[#141414] font-bold'
                          : 'glass-control text-[#FFFFFF] hover:!border-[#FFFFFF]/70'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isEditing ? 'Close Manage' : 'Manage'}</span>
                    </button>

                    {confirmingDelete ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleDeleteUser(userItem)}
                          className="px-3 py-1.5 rounded-lg bg-[#E61E2A] text-[#141414] text-xs font-bold cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUserId(null)}
                          className="px-2.5 py-1.5 rounded-lg glass-control text-xs text-[#D2D2D2] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteUserId(userItem.id)}
                        className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#E61E2A]/70 text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer"
                        aria-label={`Delete account @${userItem.username}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>

                {isEditing && (
                  <form
                    onSubmit={(e) => void handleSaveUserEdit(e, userItem)}
                    className="space-y-4 pt-4 border-t border-[#FFFFFF]/10"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-[#D2D2D2]">
                          Display Name
                        </span>
                        <input
                          type="text"
                          maxLength={40}
                          value={editDisplayName}
                          onChange={(e) => setEditDisplayName(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg glass-control focus:border-[#FFFFFF] focus:outline-none text-sm text-[#FFFFFF]"
                        />
                      </label>

                      <div className="flex flex-wrap items-center gap-5 pb-1.5">
                        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={editVerified}
                            onChange={(e) => setEditVerified(e.target.checked)}
                            className="w-4 h-4 accent-[#0EA5E9] rounded cursor-pointer"
                          />
                          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#FFFFFF]">
                            <span>Verified account</span>
                            <VerifiedBadge size="sm" />
                          </span>
                        </label>

                        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={editSuspended}
                            onChange={(e) => setEditSuspended(e.target.checked)}
                            className="w-4 h-4 accent-[#E61E2A] rounded cursor-pointer"
                          />
                          <span className="text-xs sm:text-sm font-semibold text-[#FCA5A5]">
                            Suspend account
                          </span>
                        </label>
                      </div>
                    </div>

                    {/* All Private Themes consolidated under Manage */}
                    <div className="pt-3 border-t border-[#FFFFFF]/10 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider font-mono text-[#D2D2D2]">
                          Themes &amp; Blessings
                        </span>
                        <span className="text-[11px] font-mono text-[#B3B3B3]">
                          Grant access &amp; choose active theme
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-5">
                        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={editDay1Blessed}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setEditDay1Blessed(checked);
                              if (checked) {
                                setEditActiveTheme('day1');
                              } else if (editActiveTheme === 'day1') {
                                setEditActiveTheme('default');
                              }
                            }}
                            className="w-4 h-4 accent-[#F6D365] rounded cursor-pointer"
                          />
                          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#F6D365]">
                            <span>Day 1 Theme</span>
                            <Day1Badge size="sm" />
                          </span>
                        </label>

                        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={editWinterBlessed}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setEditWinterBlessed(checked);
                              if (checked) {
                                setEditActiveTheme('winter');
                              } else if (editActiveTheme === 'winter') {
                                setEditActiveTheme('default');
                              }
                            }}
                            className="w-4 h-4 accent-[#F9A8D4] rounded cursor-pointer"
                          />
                          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#FBCFE8]">
                            <span>Winter Theme</span>
                            <Snowflake className="w-3.5 h-3.5 text-[#F9A8D4]" aria-hidden="true" />
                          </span>
                        </label>

                        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={editLgbtqBlessed}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setEditLgbtqBlessed(checked);
                              if (checked) {
                                setEditActiveTheme('lgbtq');
                              } else if (editActiveTheme === 'lgbtq') {
                                setEditActiveTheme('default');
                              }
                            }}
                            className="w-4 h-4 accent-[#C084FC] rounded cursor-pointer"
                          />
                          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#E9D5FF]">
                            <span>Grant Theme</span>
                            <PrideBadge size="xs" />
                          </span>
                        </label>
                      </div>

                      {(editDay1Blessed || editWinterBlessed || editLgbtqBlessed) && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="text-[11px] font-mono text-[#B3B3B3] mr-1">
                            Active right now:
                          </span>
                          {(
                            [
                              { id: 'default' as const, label: 'LIDLFLIX Modern', enabled: true },
                              { id: 'day1' as const, label: 'Day 1', enabled: editDay1Blessed },
                              { id: 'winter' as const, label: 'Winter', enabled: editWinterBlessed },
                              { id: 'lgbtq' as const, label: 'Grant', enabled: editLgbtqBlessed },
                            ]
                          )
                            .filter((opt) => opt.enabled)
                            .map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setEditActiveTheme(opt.id)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                                  editActiveTheme === opt.id
                                    ? 'glass-cobalt text-[#141414] font-bold'
                                    : 'glass-control text-[#D2D2D2] hover:text-[#FFFFFF]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                        </div>
                      )}
                    </div>

                    {isSiteOwner && (
                      <div className="pt-3 border-t border-[#FFFFFF]/10 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider font-mono text-[#FFFFFF] inline-flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Administrator Access (Owner Only)</span>
                          </span>
                          <span className="text-[11px] font-mono text-[#B3B3B3]">
                            Only you can grant or revoke admin access
                          </span>
                        </div>

                        {currentOwnerUid === userItem.id ? (
                          <p className="text-xs text-[#D2D2D2]">
                            This is your{' '}
                            <span className="text-[#FFFFFF] font-semibold">Site Owner</span>{' '}
                            account. Owner admin privileges are permanent and cannot be removed.
                          </p>
                        ) : userItem.accountType === 'key' ? (
                          <p className="text-xs text-[#B3B3B3]">
                            Key-only accounts (<code className="font-mono">@key.lidlflix.local</code>)
                            cannot be promoted to admin. Admin access requires a verified email or
                            Google account.
                          </p>
                        ) : (
                          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2.5 rounded-xl glass-control border border-[#FFFFFF]/25 hover:border-[#FFFFFF]/60 transition-colors">
                            <input
                              type="checkbox"
                              checked={editIsAdmin}
                              onChange={(e) => setEditIsAdmin(e.target.checked)}
                              className="w-4 h-4 accent-[#FFFFFF] rounded cursor-pointer"
                            />
                            <span className="text-xs sm:text-sm font-semibold text-[#FFFFFF]">
                              Grant Admin Access (Admin Panel &amp; Keys Console)
                            </span>
                          </label>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#FFFFFF]/10">
                      <button
                        type="button"
                        onClick={() => setEditingUserId(null)}
                        className="px-3.5 py-2 rounded-lg glass-control text-xs font-semibold text-[#D2D2D2] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingUserEdit}
                        className="px-4 py-2 rounded-lg glass-gold disabled:opacity-60 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{savingUserEdit ? 'Saving...' : 'Save Changes'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

