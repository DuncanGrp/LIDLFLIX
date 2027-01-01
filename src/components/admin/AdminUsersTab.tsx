import React, { useMemo, useState } from 'react';
import {
  Download,
  KeyRound,
  MessageSquare,
  Pencil,
  Save,
  Send,
  ShieldCheck,
  Snowflake,
  Trash2,
  UserCheck,
  UserX,
  X,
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
  grantAccessKeyToUserInFirestore,
  grantAdminRoleInFirestore,
  revokeAdminRoleInFirestore,
  sendAdminDirectMessage,
  updateAdminUserInFirestore,
} from '../../services/firebaseAdmin';
import { downloadCsv } from '../../utils/csvExport';
import { ACCESS_DURATION_PRESETS } from '../../types/admin';
import type { AccountThemeId } from '../../types/account';
import type { AdminUserSummary, DirectMessageCategory } from '../../types/admin';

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
  onOpenUser: (user: AdminUserSummary) => void;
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
  onOpenUser,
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

  // Multi-select bulk actions
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(() => new Set());
  const [bulkDmOpen, setBulkDmOpen] = useState(false);
  const [bulkDmSubject, setBulkDmSubject] = useState('');
  const [bulkDmBody, setBulkDmBody] = useState('');
  const [bulkDmCategory, setBulkDmCategory] = useState<DirectMessageCategory>('general');
  const [bulkKeyOpen, setBulkKeyOpen] = useState(false);
  const [bulkKeyPresetId, setBulkKeyPresetId] = useState('30d');
  const [bulkKeyNote, setBulkKeyNote] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);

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

  const selectedUsers = useMemo(
    () => usersList.filter((u) => selectedUserIds.has(u.id)),
    [selectedUserIds, usersList]
  );
  const selectedSuspendedCount = selectedUsers.filter((u) => u.suspended).length;
  const selectedActiveCount = selectedUsers.length - selectedSuspendedCount;
  const allFilteredSelected =
    filteredUsers.length > 0 && filteredUsers.every((u) => selectedUserIds.has(u.id));

  const toggleUserSelected = (userId: string) => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredUsers.forEach((u) => next.delete(u.id));
      } else {
        filteredUsers.forEach((u) => next.add(u.id));
      }
      return next;
    });
  };

  const clearUserSelection = () => setSelectedUserIds(new Set());

  const handleExportUsersCsv = () => {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    downloadCsv(
      `lidlflix-users-${stamp}.csv`,
      [
        'Username',
        'Display Name',
        'UID',
        'Account Type',
        'Verified',
        'Suspended',
        'Day 1',
        'Winter',
        'Grant',
        'Active Theme',
        'Watchlist Count',
        'History Count',
        'Joined (ms)',
        'Joined (local)',
      ],
      filteredUsers.map((u) => [
        u.username,
        u.displayName,
        u.id,
        u.accountType || '',
        Boolean(u.verified),
        Boolean(u.suspended),
        Boolean(u.day1Blessed),
        Boolean(u.winterBlessed),
        Boolean(u.lgbtqBlessed),
        u.activeTheme || 'default',
        u.watchlistCount,
        u.historyCount,
        u.createdAtMs,
        formatDate(u.createdAtMs),
      ])
    );
  };

  const handleBulkDmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedUsers.length === 0) return;
    const subject = bulkDmSubject.trim();
    const body = bulkDmBody.trim();
    if (!subject || !body) {
      setLocalError('Enter both a subject and a message for the bulk DM.');
      return;
    }
    setBulkBusy(true);
    setLocalError('');
    let sent = 0;
    const failed: string[] = [];
    for (const target of selectedUsers) {
      try {
        await sendAdminDirectMessage({
          recipientUid: target.id,
          recipientUsername: target.username,
          recipientDisplayName: target.displayName,
          subject,
          body,
          category: bulkDmCategory,
        });
        sent += 1;
      } catch {
        failed.push(`@${target.username}`);
      }
    }
    setBulkBusy(false);
    setBulkDmOpen(false);
    setBulkDmSubject('');
    setBulkDmBody('');
    onBanner(
      `Sent DM to ${sent}/${selectedUsers.length} selected account${selectedUsers.length === 1 ? '' : 's'}.` +
        (failed.length ? ` Failed: ${failed.join(', ')}.` : '')
    );
    if (failed.length) setLocalError(`Could not send DM to: ${failed.join(', ')}.`);
  };

  const handleBulkSuspend = async (nextSuspended: boolean) => {
    const targets = selectedUsers.filter((u) => Boolean(u.suspended) !== nextSuspended);
    if (targets.length === 0) {
      setLocalError(
        `All selected accounts are already ${nextSuspended ? 'suspended' : 'active'}.`
      );
      return;
    }
    setBulkBusy(true);
    setLocalError('');
    let updatedCount = 0;
    const failed: string[] = [];
    for (const target of targets) {
      try {
        await updateAdminUserInFirestore(target.id, { suspended: nextSuspended });
        onUserPatched(target.id, { suspended: nextSuspended, updatedAtMs: Date.now() });
        updatedCount += 1;
      } catch {
        failed.push(`@${target.username}`);
      }
    }
    setBulkBusy(false);
    onBanner(
      `${nextSuspended ? 'Suspended' : 'Unsuspended'} ${updatedCount} account${updatedCount === 1 ? '' : 's'}.` +
        (failed.length ? ` Failed: ${failed.join(', ')}.` : '')
    );
    if (failed.length) setLocalError(`Could not update: ${failed.join(', ')}.`);
  };

  const handleBulkGrantKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedUsers.length === 0) return;
    const preset =
      ACCESS_DURATION_PRESETS.find((p) => p.id === bulkKeyPresetId) ||
      ACCESS_DURATION_PRESETS[2];
    const note = bulkKeyNote.trim();
    setBulkBusy(true);
    setLocalError('');
    let granted = 0;
    const failed: string[] = [];
    for (const target of selectedUsers) {
      try {
        await grantAccessKeyToUserInFirestore({
          targetUid: target.id,
          targetUsername: target.username,
          durationHours: preset.durationHours,
          isLifetime: preset.isLifetime,
          note: note || undefined,
        });
        granted += 1;
      } catch {
        failed.push(`@${target.username}`);
      }
    }
    setBulkBusy(false);
    setBulkKeyOpen(false);
    setBulkKeyNote('');
    onBanner(
      `Granted a ${preset.label} access key to ${granted}/${selectedUsers.length} selected account${selectedUsers.length === 1 ? '' : 's'}.` +
        (failed.length ? ` Failed: ${failed.join(', ')}.` : '')
    );
    if (failed.length) setLocalError(`Could not grant keys to: ${failed.join(', ')}.`);
  };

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
      setSelectedUserIds((prev) => {
        if (!prev.has(userItem.id)) return prev;
        const next = new Set(prev);
        next.delete(userItem.id);
        return next;
      });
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
        <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-[#CDD2E1] px-2">
          <input
            type="checkbox"
            checked={allFilteredSelected}
            onChange={toggleSelectAllFiltered}
            disabled={filteredUsers.length === 0}
            className="w-4 h-4 accent-[#FF3B4E] cursor-pointer"
          />
          <span>Select all</span>
        </label>
        <button
          type="button"
          onClick={handleExportUsersCsv}
          disabled={filteredUsers.length === 0}
          className="ml-auto px-3.5 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </div>

      {localError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-[#FF3B4E]/15 border border-[#FF3B4E]/40 text-sm text-[#FF9AA6] flex items-center justify-between gap-3"
        >
          <span>{localError}</span>
          <button
            type="button"
            onClick={() => setLocalError('')}
            className="text-xs text-[#F8F7F3] hover:underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {selectedUsers.length > 0 && (
        <div className="glass-surface rounded-2xl p-3.5 space-y-3 admin-rise">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <AdminPill tone="info">{selectedUsers.length} selected</AdminPill>
              <span className="text-[11px] font-mono text-[#7E8599]">
                {selectedActiveCount} active · {selectedSuspendedCount} suspended
              </span>
            </div>
            <button
              type="button"
              onClick={clearUserSelection}
              disabled={bulkBusy}
              className="px-2.5 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#CDD2E1] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear selection</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => {
                setBulkDmOpen((prev) => !prev);
                setBulkKeyOpen(false);
              }}
              className="px-3 py-1.5 rounded-lg glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Send DM to selected</span>
            </button>
            <button
              type="button"
              disabled={bulkBusy || selectedActiveCount === 0}
              onClick={() => void handleBulkSuspend(true)}
              className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#FF3B4E]/70 text-xs font-semibold text-[#FF9AA6] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <UserX className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Suspend{selectedActiveCount > 0 ? ` (${selectedActiveCount})` : ''}</span>
            </button>
            <button
              type="button"
              disabled={bulkBusy || selectedSuspendedCount === 0}
              onClick={() => void handleBulkSuspend(false)}
              className="px-3 py-1.5 rounded-lg glass-control text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Unsuspend{selectedSuspendedCount > 0 ? ` (${selectedSuspendedCount})` : ''}
              </span>
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => {
                setBulkKeyOpen((prev) => !prev);
                setBulkDmOpen(false);
              }}
              className="px-3 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Grant Access Key</span>
            </button>
            {bulkBusy && (
              <span className="text-[11px] font-mono text-[#A9B0C4]">
                Working through selected accounts...
              </span>
            )}
          </div>

          {bulkDmOpen && (
            <form
              onSubmit={(e) => void handleBulkDmSubmit(e)}
              className="space-y-3 pt-3 border-t border-[#F8F7F3]/10"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#CDD2E1]">Subject</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={bulkDmSubject}
                    onChange={(e) => setBulkDmSubject(e.target.value)}
                    placeholder="e.g. LIDLFLIX service update"
                    className="w-full px-3 py-2 rounded-lg glass-control focus:border-[#F8F7F3] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#CDD2E1]">Category</span>
                  <select
                    value={bulkDmCategory}
                    onChange={(e) =>
                      setBulkDmCategory(e.target.value as DirectMessageCategory)
                    }
                    className="w-full px-3 py-2 rounded-lg glass-control bg-[#111320] text-sm text-[#F8F7F3]"
                  >
                    <option value="general" className="bg-[#111320] text-[#F8F7F3]">
                      General
                    </option>
                    <option value="stream_fixed" className="bg-[#111320] text-[#F8F7F3]">
                      Stream Sorted
                    </option>
                    <option value="request_added" className="bg-[#111320] text-[#F8F7F3]">
                      Request Added
                    </option>
                  </select>
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#CDD2E1]">Message</span>
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={bulkDmBody}
                  onChange={(e) => setBulkDmBody(e.target.value)}
                  placeholder="Write the message every selected viewer will receive..."
                  className="w-full px-3 py-2 rounded-lg glass-control focus:border-[#F8F7F3] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
                />
              </label>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBulkDmOpen(false)}
                  disabled={bulkBusy}
                  className="px-3 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#CDD2E1] cursor-pointer disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bulkBusy}
                  className="px-4 py-2 rounded-lg glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{bulkBusy ? 'Sending...' : `Send to ${selectedUsers.length}`}</span>
                </button>
              </div>
            </form>
          )}

          {bulkKeyOpen && (
            <form
              onSubmit={(e) => void handleBulkGrantKey(e)}
              className="space-y-3 pt-3 border-t border-[#F8F7F3]/10"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#CDD2E1]">Access Duration</span>
                  <select
                    value={bulkKeyPresetId}
                    onChange={(e) => setBulkKeyPresetId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg glass-control bg-[#111320] text-sm text-[#F8F7F3]"
                  >
                    {ACCESS_DURATION_PRESETS.map((preset) => (
                      <option
                        key={preset.id}
                        value={preset.id}
                        className="bg-[#111320] text-[#F8F7F3]"
                      >
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#CDD2E1]">Note (optional)</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={bulkKeyNote}
                    onChange={(e) => setBulkKeyNote(e.target.value)}
                    placeholder="e.g. Community giveaway"
                    className="w-full px-3 py-2 rounded-lg glass-control focus:border-[#F8F7F3] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
                  />
                </label>
              </div>
              <p className="text-[11px] text-[#7E8599]">
                Each selected account receives its own newly issued access key for the chosen
                duration and is activated immediately.
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBulkKeyOpen(false)}
                  disabled={bulkBusy}
                  className="px-3 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#CDD2E1] cursor-pointer disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bulkBusy}
                  className="px-4 py-2 rounded-lg glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {bulkBusy ? 'Granting...' : `Grant to ${selectedUsers.length}`}
                  </span>
                </button>
              </div>
            </form>
          )}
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
        <div className="glass-surface rounded-2xl divide-y divide-[#F8F7F3]/10 overflow-hidden">
          {filteredUsers.map((userItem) => {
            const isEditing = editingUserId === userItem.id;
            const confirmingDelete = confirmDeleteUserId === userItem.id;

            return (
              <div
                key={userItem.id}
                className={`p-5 space-y-4 transition-colors ${
                  selectedUserIds.has(userItem.id) ? 'bg-[#FF3B4E]/10' : ''
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <label className="inline-flex items-center justify-center pt-3 cursor-pointer select-none shrink-0">
                      <input
                        type="checkbox"
                        checked={selectedUserIds.has(userItem.id)}
                        onChange={() => toggleUserSelected(userItem.id)}
                        aria-label={`Select @${userItem.username}`}
                        className="w-4 h-4 accent-[#FF3B4E] cursor-pointer"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => onOpenUser(userItem)}
                      title={`Open Account 360 for @${userItem.username}`}
                      className="flex items-start gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                    >
                    <div
                      className="w-10 h-10 rounded-full glass-control flex items-center justify-center font-display text-sm font-bold text-[#F8F7F3] shrink-0"
                      aria-hidden="true"
                    >
                      {(userItem.displayName || userItem.username || '?')
                        .slice(0, 1)
                        .toUpperCase()}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-[#F8F7F3] truncate">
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
                        <span className="font-mono text-xs text-[#F8F7F3]">
                          @{userItem.username}
                        </span>
                        {userItem.accountType === 'key' && (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#FFC857]">
                            <KeyRound className="w-3 h-3 text-[#F8F7F3]" aria-hidden="true" />
                            <span>Key Account</span>
                          </span>
                        )}
                        {userItem.suspended && (
                          <AdminPill tone="danger">Suspended</AdminPill>
                        )}
                      </div>
                      <p className="text-xs text-[#A9B0C4] font-mono tabular-nums">
                        {userItem.watchlistCount} in My List · {userItem.historyCount} in
                        Continue Watching · Joined {formatDate(userItem.createdAtMs)}{' '}
                        <span className="text-[#F8F7F3] underline decoration-dotted underline-offset-2 group-hover:text-[#FFC857]">
                          Open 360 →
                        </span>
                      </p>
                    </div>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenKeysConsole(userItem.id)}
                      className="px-3 py-1.5 rounded-lg glass-gold text-xs font-bold text-[#07080F] inline-flex items-center gap-1.5 cursor-pointer"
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
                      className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#F8F7F3] text-xs font-semibold text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare
                        className="w-3.5 h-3.5 text-[#F8F7F3]"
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
                          ? 'glass-cobalt text-[#07080F] font-bold'
                          : 'glass-control text-[#F8F7F3] hover:!border-[#F8F7F3]/70'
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
                          className="px-3 py-1.5 rounded-lg bg-[#FF3B4E] text-[#07080F] text-xs font-bold cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUserId(null)}
                          className="px-2.5 py-1.5 rounded-lg glass-control text-xs text-[#CDD2E1] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteUserId(userItem.id)}
                        className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#FF3B4E]/70 text-xs font-semibold text-[#FF9AA6] inline-flex items-center gap-1.5 cursor-pointer"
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
                    className="space-y-4 pt-4 border-t border-[#F8F7F3]/10"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-[#CDD2E1]">
                          Display Name
                        </span>
                        <input
                          type="text"
                          maxLength={40}
                          value={editDisplayName}
                          onChange={(e) => setEditDisplayName(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg glass-control focus:border-[#F8F7F3] focus:outline-none text-sm text-[#F8F7F3]"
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
                          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#F8F7F3]">
                            <span>Verified account</span>
                            <VerifiedBadge size="sm" />
                          </span>
                        </label>

                        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={editSuspended}
                            onChange={(e) => setEditSuspended(e.target.checked)}
                            className="w-4 h-4 accent-[#FF3B4E] rounded cursor-pointer"
                          />
                          <span className="text-xs sm:text-sm font-semibold text-[#FF9AA6]">
                            Suspend account
                          </span>
                        </label>
                      </div>
                    </div>

                    {/* All Private Themes consolidated under Manage */}
                    <div className="pt-3 border-t border-[#F8F7F3]/10 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider font-mono text-[#CDD2E1]">
                          Themes &amp; Blessings
                        </span>
                        <span className="text-[11px] font-mono text-[#A9B0C4]">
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
                            className="w-4 h-4 accent-[#E2B857] rounded cursor-pointer"
                          />
                          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#E2B857]">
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
                          <span className="text-[11px] font-mono text-[#A9B0C4] mr-1">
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
                                    ? 'glass-cobalt text-[#07080F] font-bold'
                                    : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                        </div>
                      )}
                    </div>

                    {isSiteOwner && (
                      <div className="pt-3 border-t border-[#F8F7F3]/10 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider font-mono text-[#F8F7F3] inline-flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Administrator Access (Owner Only)</span>
                          </span>
                          <span className="text-[11px] font-mono text-[#A9B0C4]">
                            Only you can grant or revoke admin access
                          </span>
                        </div>

                        {currentOwnerUid === userItem.id ? (
                          <p className="text-xs text-[#CDD2E1]">
                            This is your{' '}
                            <span className="text-[#F8F7F3] font-semibold">Site Owner</span>{' '}
                            account. Owner admin privileges are permanent and cannot be removed.
                          </p>
                        ) : userItem.accountType === 'key' ? (
                          <p className="text-xs text-[#A9B0C4]">
                            Key-only accounts (<code className="font-mono">@key.lidlflix.local</code>)
                            cannot be promoted to admin. Admin access requires a verified email or
                            Google account.
                          </p>
                        ) : (
                          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2.5 rounded-xl glass-control border border-[#F8F7F3]/25 hover:border-[#F8F7F3]/60 transition-colors">
                            <input
                              type="checkbox"
                              checked={editIsAdmin}
                              onChange={(e) => setEditIsAdmin(e.target.checked)}
                              className="w-4 h-4 accent-[#F8F7F3] rounded cursor-pointer"
                            />
                            <span className="text-xs sm:text-sm font-semibold text-[#F8F7F3]">
                              Grant Admin Access (Admin Panel &amp; Keys Console)
                            </span>
                          </label>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F8F7F3]/10">
                      <button
                        type="button"
                        onClick={() => setEditingUserId(null)}
                        className="px-3.5 py-2 rounded-lg glass-control text-xs font-semibold text-[#CDD2E1] cursor-pointer"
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

