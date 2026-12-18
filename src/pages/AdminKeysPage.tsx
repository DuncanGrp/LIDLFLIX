import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Infinity as InfinityIcon,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react';
import { AdminAuthGate } from '../components/admin/AdminAuthGate';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { useAdmin } from '../context/AdminContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  createAccessKeysInFirestore,
  deleteAccessKeyFromFirestore,
  fetchAccessKeysFromFirestore,
  fetchAdminUsersFromFirestore,
  fetchUserAccessPassesFromFirestore,
  formatAccessDuration,
  grantAccessKeyToUserInFirestore,
  isUserAccessPassActive,
  revokeAccessKeyInFirestore,
  revokeUserAccessPassInFirestore,
  saveSiteConfigInFirestore,
} from '../services/firebaseAdmin';
import {
  ACCESS_DURATION_PRESETS,
  type AccessKeyItem,
  type AdminUserSummary,
  type UserAccessPass,
} from '../types/admin';

interface AdminKeysPageProps {
  initialTargetUid?: string;
  onOpenAdminDashboard: () => void;
  onBackToSite: () => void;
}

type KeysSectionTab = 'generate' | 'ledger' | 'passes';
type KeyLedgerFilter = 'all' | 'unused' | 'redeemed' | 'revoked';
type GrantMode = 'new' | 'existing';
type CustomUnit = 'hours' | 'days';

function formatDateTime(ms: number): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return '—';
  }
}

function resolveDurationHours(
  presetId: string,
  customValue: number,
  customUnit: CustomUnit
): { durationHours: number; isLifetime: boolean } {
  if (presetId === 'lifetime') {
    return { durationHours: 0, isLifetime: true };
  }
  if (presetId === 'custom') {
    const cleanVal = Math.max(1, Math.round(Number(customValue) || 1));
    const hours = customUnit === 'days' ? cleanVal * 24 : cleanVal;
    return { durationHours: Math.min(87600, Math.max(1, hours)), isLifetime: false };
  }
  const preset = ACCESS_DURATION_PRESETS.find((p) => p.id === presetId);
  if (preset) {
    return { durationHours: preset.durationHours, isLifetime: preset.isLifetime };
  }
  return { durationHours: 24 * 30, isLifetime: false };
}

export function AdminKeysPage({
  initialTargetUid,
  onOpenAdminDashboard,
  onBackToSite,
}: AdminKeysPageProps) {
  const { isAdminAuthenticated, clearAdminSession } = useAdmin();
  const { siteConfig } = useSiteConfig();

  const [activeTab, setActiveTab] = useState<KeysSectionTab>('generate');
  const [loading, setLoading] = useState(false);
  const [actionBanner, setActionBanner] = useState('');
  const [actionError, setActionError] = useState('');

  // Data
  const [keysList, setKeysList] = useState<AccessKeyItem[]>([]);
  const [passesList, setPassesList] = useState<UserAccessPass[]>([]);
  const [usersList, setUsersList] = useState<AdminUserSummary[]>([]);

  // Master Key Gate settings
  const [gateEnabled, setGateEnabled] = useState(siteConfig.requireAccessKey ?? true);
  const [gateMessage, setGateMessage] = useState(siteConfig.accessGateMessage || '');
  const [savingGate, setSavingGate] = useState(false);

  // Key Generator state
  const [genPresetId, setGenPresetId] = useState<string>('30d');
  const [genCustomAmount, setGenCustomAmount] = useState(14);
  const [genCustomUnit, setGenCustomUnit] = useState<CustomUnit>('days');
  const [genQuantity, setGenQuantity] = useState(1);
  const [genNote, setGenNote] = useState('');
  const [genTargetUid, setGenTargetUid] = useState('');
  const [generating, setGenerating] = useState(false);
  const [latestGenerated, setLatestGenerated] = useState<AccessKeyItem[]>([]);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [copiedAllBatch, setCopiedAllBatch] = useState(false);
  const [copiedPageUrl, setCopiedPageUrl] = useState(false);

  // Direct Grant Onto Account Panel state
  const [grantMode, setGrantMode] = useState<GrantMode>('new');
  const [grantUserSearch, setGrantUserSearch] = useState('');
  const [selectedUserUid, setSelectedUserUid] = useState(initialTargetUid || '');
  const [grantPresetId, setGrantPresetId] = useState<string>('30d');
  const [grantCustomAmount, setGrantCustomAmount] = useState(7);
  const [grantCustomUnit, setGrantCustomUnit] = useState<CustomUnit>('days');
  const [grantNote, setGrantNote] = useState('');
  const [selectedExistingKeyId, setSelectedExistingKeyId] = useState('');
  const [granting, setGranting] = useState(false);
  const [revokingUid, setRevokingUid] = useState<string | null>(null);

  // Ledger & Passes filters
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerFilter, setLedgerFilter] = useState<KeyLedgerFilter>('all');
  const [passesSearch, setPassesSearch] = useState('');
  const [busyKeyId, setBusyKeyId] = useState<string | null>(null);
  const [confirmDeleteKeyId, setConfirmDeleteKeyId] = useState<string | null>(null);

  useEffect(() => {
    setGateEnabled(siteConfig.requireAccessKey ?? true);
    setGateMessage(siteConfig.accessGateMessage || '');
  }, [siteConfig.accessGateMessage, siteConfig.requireAccessKey]);

  useEffect(() => {
    if (initialTargetUid) {
      setSelectedUserUid(initialTargetUid);
      setActiveTab('generate');
    }
  }, [initialTargetUid]);

  const loadAllKeysData = useCallback(async () => {
    if (!isAdminAuthenticated) return;
    setLoading(true);
    setActionError('');
    try {
      const [keys, passes, users] = await Promise.all([
        fetchAccessKeysFromFirestore(),
        fetchUserAccessPassesFromFirestore(),
        fetchAdminUsersFromFirestore(),
      ]);
      setKeysList(keys);
      setPassesList(passes);
      setUsersList(users);
      setSelectedUserUid((prev) => prev || initialTargetUid || users[0]?.id || '');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load access keys.');
    } finally {
      setLoading(false);
    }
  }, [initialTargetUid, isAdminAuthenticated]);

  useEffect(() => {
    if (isAdminAuthenticated) {
      void loadAllKeysData();
    }
  }, [isAdminAuthenticated, loadAllKeysData]);

  const passesByUid = useMemo(() => {
    const map: Record<string, UserAccessPass> = {};
    for (const p of passesList) {
      map[p.uid] = p;
    }
    return map;
  }, [passesList]);

  const unusedKeys = useMemo(
    () => keysList.filter((k) => k.status === 'unused'),
    [keysList]
  );

  const activePassCount = useMemo(() => {
    const now = Date.now();
    return passesList.filter((p) => isUserAccessPassActive(p, now)).length;
  }, [passesList]);

  const lifetimePassCount = useMemo(() => {
    const now = Date.now();
    return passesList.filter((p) => p.isLifetime && isUserAccessPassActive(p, now)).length;
  }, [passesList]);

  const revokedOrExpiredCount = useMemo(() => {
    const now = Date.now();
    const expiredPasses = passesList.filter((p) => !isUserAccessPassActive(p, now)).length;
    const revokedKeys = keysList.filter((k) => k.status === 'revoked').length;
    return expiredPasses + revokedKeys;
  }, [keysList, passesList]);

  const filteredGrantUsers = useMemo(() => {
    const q = grantUserSearch.trim().toLowerCase();
    if (!q) return usersList;
    return usersList.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
    );
  }, [grantUserSearch, usersList]);

  const selectedUserObj = useMemo(
    () => usersList.find((u) => u.id === selectedUserUid) || null,
    [selectedUserUid, usersList]
  );

  const selectedUserPass = selectedUserObj ? passesByUid[selectedUserObj.id] || null : null;

  const filteredKeys = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return keysList.filter((k) => {
      if (ledgerFilter !== 'all' && k.status !== ledgerFilter) return false;
      if (!q) return true;
      return (
        k.id.toLowerCase().includes(q) ||
        k.redeemedByUsername.toLowerCase().includes(q) ||
        k.note.toLowerCase().includes(q)
      );
    });
  }, [keysList, ledgerFilter, ledgerSearch]);

  const filteredUsersForPasses = useMemo(() => {
    const q = passesSearch.trim().toLowerCase();
    const sorted = [...usersList].sort((a, b) => {
      const aActive = isUserAccessPassActive(passesByUid[a.id]) ? 1 : 0;
      const bActive = isUserAccessPassActive(passesByUid[b.id]) ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      return b.createdAtMs - a.createdAtMs;
    });
    if (!q) return sorted;
    return sorted.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        (passesByUid[u.id]?.activeKeyId || '').toLowerCase().includes(q)
    );
  }, [passesByUid, passesSearch, usersList]);

  const handleCopyText = async (text: string, keyId?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      if (keyId === '__batch__') {
        setCopiedAllBatch(true);
        window.setTimeout(() => setCopiedAllBatch(false), 2000);
      } else if (keyId === '__url__') {
        setCopiedPageUrl(true);
        window.setTimeout(() => setCopiedPageUrl(false), 2000);
      } else if (keyId) {
        setCopiedKeyId(keyId);
        window.setTimeout(() => setCopiedKeyId(null), 2000);
      }
    } catch {
      setActionBanner(`Copied value: ${text}`);
    }
  };

  const handleSaveGateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGate(true);
    setActionError('');
    setActionBanner('');
    try {
      await saveSiteConfigInFirestore({
        announcementEnabled: siteConfig.announcementEnabled,
        announcementTitle: siteConfig.announcementTitle,
        announcementMessage: siteConfig.announcementMessage,
        announcementTone: siteConfig.announcementTone,
        announcementCtaLabel: siteConfig.announcementCtaLabel,
        announcementCtaUrl: siteConfig.announcementCtaUrl,
        announcementVersion: siteConfig.announcementVersion,
        holidayThemeEnabled: siteConfig.holidayThemeEnabled,
        maintenanceMode: siteConfig.maintenanceMode,
        maintenanceTitle: siteConfig.maintenanceTitle,
        maintenanceMessage: siteConfig.maintenanceMessage,
        maintenanceEta: siteConfig.maintenanceEta,
        maintenanceStartsAtMs: siteConfig.maintenanceStartsAtMs,
        maintenanceEndsAtMs: siteConfig.maintenanceEndsAtMs,
        requireAccessKey: gateEnabled,
        accessGateMessage: gateMessage.trim(),
      });
      setActionBanner(
        gateEnabled
          ? 'Access Key Gate is ACTIVE — non-admin visitors must redeem a key to enter LIDLFLIX.'
          : 'Access Key Gate is PAUSED — website is open without a key.'
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save gate settings.');
    } finally {
      setSavingGate(false);
    }
  };

  const handleGenerateKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setActionError('');
    setActionBanner('');
    try {
      const { durationHours, isLifetime } = resolveDurationHours(
        genPresetId,
        genCustomAmount,
        genCustomUnit
      );

      if (genTargetUid) {
        const targetUser = usersList.find((u) => u.id === genTargetUid);
        if (!targetUser) {
          throw new Error('Selected target user account was not found.');
        }
        const { key, pass } = await grantAccessKeyToUserInFirestore({
          targetUid: targetUser.id,
          targetUsername: targetUser.username,
          durationHours,
          isLifetime,
          note: genNote,
        });
        setLatestGenerated([key]);
        setKeysList((prev) => [key, ...prev]);
        setPassesList((prev) => [pass, ...prev.filter((p) => p.uid !== pass.uid)]);
        setGenTargetUid('');
        setGenNote('');
        setActionBanner(
          `Generated ${key.id} (${formatAccessDuration(durationHours, isLifetime)}) and added directly onto @${targetUser.username}.`
        );
      } else {
        const created = await createAccessKeysInFirestore({
          count: genQuantity,
          durationHours,
          isLifetime,
          note: genNote,
        });
        setLatestGenerated(created);
        setKeysList((prev) => [...created, ...prev]);
        setGenNote('');
        setActionBanner(
          `Generated ${created.length} ${formatAccessDuration(durationHours, isLifetime)} access key${created.length === 1 ? '' : 's'}.`
        );
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to generate access key.');
    } finally {
      setGenerating(false);
    }
  };

  const handleGrantToAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserObj) {
      setActionError('Select a user account first.');
      return;
    }

    setGranting(true);
    setActionError('');
    setActionBanner('');
    try {
      if (grantMode === 'existing') {
        if (!selectedExistingKeyId) {
          throw new Error('Select an unused key to attach to this account.');
        }
        const { key, pass } = await grantAccessKeyToUserInFirestore({
          targetUid: selectedUserObj.id,
          targetUsername: selectedUserObj.username,
          existingKeyId: selectedExistingKeyId,
          note: grantNote,
        });
        setKeysList((prev) => prev.map((k) => (k.id === key.id ? key : k)));
        setPassesList((prev) => [pass, ...prev.filter((p) => p.uid !== pass.uid)]);
        setSelectedExistingKeyId('');
        setGrantNote('');
        setActionBanner(
          `Attached key ${key.id} (${formatAccessDuration(key.durationHours, key.isLifetime)}) onto @${selectedUserObj.username}.`
        );
      } else {
        const { durationHours, isLifetime } = resolveDurationHours(
          grantPresetId,
          grantCustomAmount,
          grantCustomUnit
        );
        const { key, pass } = await grantAccessKeyToUserInFirestore({
          targetUid: selectedUserObj.id,
          targetUsername: selectedUserObj.username,
          durationHours,
          isLifetime,
          note: grantNote,
        });
        setLatestGenerated([key]);
        setKeysList((prev) => [key, ...prev]);
        setPassesList((prev) => [pass, ...prev.filter((p) => p.uid !== pass.uid)]);
        setGrantNote('');
        setActionBanner(
          `Added ${formatAccessDuration(durationHours, isLifetime)} access key (${key.id}) onto @${selectedUserObj.username}.`
        );
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to add key onto account.');
    } finally {
      setGranting(false);
    }
  };

  const handleRevokePass = async (userItem: AdminUserSummary) => {
    setRevokingUid(userItem.id);
    setActionError('');
    setActionBanner('');
    try {
      await revokeUserAccessPassInFirestore(userItem.id);
      setPassesList((prev) => {
        const existing = prev.find((p) => p.uid === userItem.id);
        if (!existing) {
          return [
            {
              uid: userItem.id,
              activeKeyId: '',
              isLifetime: false,
              durationHours: 0,
              note: 'Revoked by admin',
              grantedByAdmin: true,
              revoked: true,
              activatedAtMs: Date.now(),
              expiresAtMs: 0,
              updatedAtMs: Date.now(),
            },
            ...prev,
          ];
        }
        return prev.map((p) =>
          p.uid === userItem.id ? { ...p, revoked: true, updatedAtMs: Date.now() } : p
        );
      });
      setActionBanner(`Revoked website access for @${userItem.username}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not revoke account pass.');
    } finally {
      setRevokingUid(null);
    }
  };

  const handleRevokeKey = async (key: AccessKeyItem) => {
    setBusyKeyId(key.id);
    setActionError('');
    setActionBanner('');
    try {
      await revokeAccessKeyInFirestore(key);
      setKeysList((prev) =>
        prev.map((k) => (k.id === key.id ? { ...k, status: 'revoked' } : k))
      );
      if (key.redeemedByUid) {
        setPassesList((prev) =>
          prev.map((p) =>
            p.uid === key.redeemedByUid && p.activeKeyId === key.id
              ? { ...p, revoked: true, updatedAtMs: Date.now() }
              : p
          )
        );
      }
      setActionBanner(`Key ${key.id} has been revoked.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not revoke access key.');
    } finally {
      setBusyKeyId(null);
    }
  };

  const handleDeleteKey = async (keyId: string) => {
    setBusyKeyId(keyId);
    setActionError('');
    try {
      await deleteAccessKeyFromFirestore(keyId);
      setKeysList((prev) => prev.filter((k) => k.id !== keyId));
      setConfirmDeleteKeyId(null);
      setActionBanner(`Deleted key ${keyId}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete access key.');
    } finally {
      setBusyKeyId(null);
    }
  };

  if (!isAdminAuthenticated) {
    return (
      <AdminAuthGate
        eyebrow="LIDLFLIX Access Control"
        title="Admin Key Generator"
        onBackToSite={onBackToSite}
      />
    );
  }

  const navItems: Array<{
    id: KeysSectionTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'generate', label: 'Generate & Grant', icon: KeyRound },
    { id: 'ledger', label: 'Keys Ledger', icon: Lock, count: keysList.length },
    { id: 'passes', label: 'User Passes', icon: Users, count: activePassCount },
  ];

  const activeTitle =
    activeTab === 'generate'
      ? 'Generate Keys & Account Grants'
      : activeTab === 'ledger'
        ? 'Generated Keys Ledger'
        : 'User Access Passes';

  const keysConsoleUrl =
    typeof window === 'undefined'
      ? '#/keys'
      : `${window.location.origin}${window.location.pathname}#/keys`;

  return (
    <div className="min-h-screen text-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Left Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 border-r border-white/10 glass-bar p-5 justify-between">
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center px-2.5 py-1 rounded bg-[#0050AA] border border-[#FFF000] font-display text-lg font-extrabold tracking-tight leading-none mt-3">
              <span className="text-[#FFF000]">LIDL</span>
              <span className="text-white ml-0.5">FLIX</span>
              <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-[#E60A14]" aria-hidden="true" />
            </div>
            <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.16em] text-[#94A3B8]">
              <KeyRound className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
              <span>Keys Console</span>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Key console sections">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'glass-cobalt text-white'
                      : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FFF000]' : 'text-[#94A3B8]'}`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span className="text-xs font-mono tabular-nums text-[#FFF000]">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onOpenAdminDashboard}
            className="w-full px-3.5 py-2 rounded-xl glass-cobalt text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
          >
            <LayoutDashboard className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
            <span>Admin Dashboard</span>
          </button>
          <button
            type="button"
            onClick={onBackToSite}
            className="w-full px-3.5 py-2 rounded-xl glass-control text-xs font-semibold text-[#E2E8F0] inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to LIDLFLIX</span>
          </button>
          <button
            type="button"
            onClick={() => void clearAdminSession()}
            className="w-full px-3.5 py-2 rounded-xl glass-control hover:!border-[#E60A14]/70 text-xs font-semibold text-[#FCA5A5] hover:text-white inline-flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lock Console</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 glass-bar border-b border-white/12 px-5 sm:px-8 py-4">
          <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-xs font-mono text-[#94A3B8]">
                LIDLFLIX <span aria-hidden="true">/</span> Admin Keys Console{' '}
                <span aria-hidden="true">/</span>{' '}
                <span className="text-[#FFF000]">{activeTitle}</span>
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                {activeTitle}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyText(keysConsoleUrl, '__url__')}
                className="px-3.5 py-2 rounded-xl glass-control text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                title="Copy direct Keys Console URL (#/keys)"
              >
                {copiedPageUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                    <span>Copy #/keys Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void loadAllKeysData()}
                disabled={loading}
                className="px-3.5 py-2 rounded-xl glass-control text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

              <button
                type="button"
                onClick={onOpenAdminDashboard}
                className="lg:hidden px-3 py-2 rounded-xl glass-cobalt text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                <span>Admin</span>
              </button>

              <button
                type="button"
                onClick={onBackToSite}
                className="lg:hidden px-3 py-2 rounded-xl glass-control text-xs font-semibold text-[#E2E8F0] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Site</span>
              </button>
            </div>
          </div>

          {/* Mobile Tabs */}
          <div className="lg:hidden mt-3 flex items-center gap-2 overflow-x-auto pb-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive ? 'glass-gold font-bold' : 'glass-control text-[#CBD5E1]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                  {typeof item.count === 'number' && (
                    <span className="font-mono tabular-nums">({item.count})</span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        <div className="max-w-[1200px] w-full mx-auto px-5 sm:px-8 py-8 space-y-6 pb-20">
          {actionBanner && (
            <div
              role="status"
              className="px-4 py-3 rounded-xl bg-[#0050AA]/25 border border-[#0050AA] text-sm text-white flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#FFF000] shrink-0" />
                <span>{actionBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionBanner('')}
                className="text-xs text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="px-4 py-3 rounded-xl bg-[#E60A14]/15 border border-[#E60A14]/40 text-sm text-[#FCA5A5] flex items-center justify-between gap-3"
            >
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError('')}
                className="text-xs text-white hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-surface rounded-2xl p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <span>Website Gate</span>
                {gateEnabled ? (
                  <Lock className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
                ) : (
                  <Unlock className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                )}
              </div>
              <p
                className={`font-display text-2xl font-extrabold ${
                  gateEnabled ? 'text-[#FFF000]' : 'text-emerald-300'
                }`}
              >
                {gateEnabled ? 'Key Required' : 'Open Public'}
              </p>
              <p className="text-xs text-[#94A3B8]">Admins always bypass gate</p>
            </div>

            <div className="glass-surface rounded-2xl p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <span>Unused Keys Ready</span>
                <KeyRound className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
              </div>
              <p className="font-display text-2xl font-extrabold text-white tabular-nums">
                {unusedKeys.length}
              </p>
              <p className="text-xs text-[#94A3B8] tabular-nums">
                {keysList.length} total generated
              </p>
            </div>

            <div className="glass-surface rounded-2xl p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <span>Active User Passes</span>
                <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              </div>
              <p className="font-display text-2xl font-extrabold text-white tabular-nums">
                {activePassCount}
              </p>
              <p className="text-xs text-[#94A3B8] tabular-nums">
                {lifetimePassCount} lifetime · {usersList.length} accounts
              </p>
            </div>

            <div className="glass-surface rounded-2xl p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <span>Expired &amp; Revoked</span>
                <Ban className="w-4 h-4 text-[#FCA5A5]" aria-hidden="true" />
              </div>
              <p className="font-display text-2xl font-extrabold text-white tabular-nums">
                {revokedOrExpiredCount}
              </p>
              <p className="text-xs text-[#94A3B8]">Revoked keys or ended passes</p>
            </div>
          </div>

          {/* ============================================================== */}
          {/* TAB 1: GENERATE KEYS & GRANT ONTO ACCOUNTS                     */}
          {/* ============================================================== */}
          {activeTab === 'generate' && (
            <div className="space-y-6">
              {/* Master Website Key Gate Control */}
              <form
                onSubmit={(e) => void handleSaveGateSettings(e)}
                className="glass-surface rounded-2xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-bold text-white">
                      Website Access Key Gate
                    </h2>
                    <p className="text-xs text-[#94A3B8]">
                      When active, all non-admin visitors must sign in and hold an active key to use LIDLFLIX.
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-3 cursor-pointer shrink-0 select-none">
                    <span className="text-xs font-semibold text-white">
                      {gateEnabled ? 'Gate Active' : 'Gate Paused'}
                    </span>
                    <input
                      type="checkbox"
                      checked={gateEnabled}
                      onChange={(e) => setGateEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="relative w-12 h-6 bg-slate-800 rounded-full peer peer-checked:bg-[#0050AA] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-6" />
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <input
                    type="text"
                    maxLength={320}
                    value={gateMessage}
                    onChange={(e) => setGateMessage(e.target.value)}
                    placeholder="Optional gate message (e.g. Invite-only beta. Ask an admin for a key.)"
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFF000] focus:outline-none text-xs sm:text-sm text-white placeholder:text-[#64748B]"
                  />
                  <button
                    type="submit"
                    disabled={savingGate}
                    className="px-4 py-2.5 rounded-xl glass-gold disabled:opacity-50 text-[#07090F] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {savingGate ? 'Saving...' : 'Save Gate Settings'}
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                {/* LEFT CARD: Generate Access Keys */}
                <form
                  onSubmit={(e) => void handleGenerateKeys(e)}
                  className="glass-surface rounded-2xl p-5 sm:p-6 space-y-5"
                >
                  <div className="space-y-1 border-b border-white/10 pb-3">
                    <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                      <Plus className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
                      <span>Generate Access Keys</span>
                    </h2>
                    <p className="text-xs text-[#94A3B8]">
                      Choose how long the key stays active once redeemed, including Lifetime access.
                    </p>
                  </div>

                  {/* Duration Presets + Custom */}
                  <div className="space-y-2.5">
                    <span className="block text-xs font-semibold text-[#E2E8F0]">
                      Active Duration (starts on redemption)
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {ACCESS_DURATION_PRESETS.map((preset) => {
                        const selected = genPresetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setGenPresetId(preset.id)}
                            className={`px-3 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                              selected
                                ? 'glass-gold text-[#07090F]'
                                : 'glass-control text-[#CBD5E1] hover:text-white'
                            }`}
                          >
                            {preset.isLifetime && (
                              <InfinityIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>{preset.label}</span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setGenPresetId('custom')}
                        className={`px-3 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap col-span-2 sm:col-span-3 ${
                          genPresetId === 'custom'
                            ? 'glass-cobalt text-white'
                            : 'glass-control text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Custom Duration</span>
                      </button>
                    </div>

                    {genPresetId === 'custom' && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="number"
                          min={1}
                          max={genCustomUnit === 'days' ? 3650 : 87600}
                          value={genCustomAmount}
                          onChange={(e) => setGenCustomAmount(Number(e.target.value) || 1)}
                          className="w-28 px-3 py-2 rounded-xl glass-control focus:!border-[#FFF000] focus:outline-none text-sm font-mono text-white tabular-nums"
                        />
                        <select
                          value={genCustomUnit}
                          onChange={(e) => setGenCustomUnit(e.target.value as CustomUnit)}
                          className="flex-1 px-3 py-2 rounded-xl glass-control text-xs font-semibold text-white bg-[#07090F] focus:!border-[#FFF000] focus:outline-none cursor-pointer"
                        >
                          <option value="hours">Hours</option>
                          <option value="days">Days</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Quantity + Label */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#CBD5E1]">Quantity</span>
                      <input
                        type="number"
                        min={1}
                        max={25}
                        disabled={Boolean(genTargetUid)}
                        value={genTargetUid ? 1 : genQuantity}
                        onChange={(e) =>
                          setGenQuantity(Math.min(25, Math.max(1, Number(e.target.value) || 1)))
                        }
                        className="w-full px-3 py-2.5 rounded-xl glass-control focus:!border-[#FFF000] focus:outline-none text-sm font-mono text-white tabular-nums disabled:opacity-50"
                      />
                    </label>

                    <label className="block space-y-1.5 sm:col-span-2">
                      <span className="text-xs font-semibold text-[#CBD5E1]">
                        Note / Label (optional)
                      </span>
                      <input
                        type="text"
                        maxLength={120}
                        value={genNote}
                        onChange={(e) => setGenNote(e.target.value)}
                        placeholder="e.g. VIP friend, 30-day invite"
                        className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                      />
                    </label>
                  </div>

                  {/* Optional Direct Account Attachment */}
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#CBD5E1]">
                      Assign directly onto an account? (optional)
                    </span>
                    <select
                      value={genTargetUid}
                      onChange={(e) => setGenTargetUid(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl glass-control text-xs sm:text-sm text-white bg-[#07090F] focus:!border-[#FFF000] focus:outline-none cursor-pointer"
                    >
                      <option value="">Leave unassigned (generate shareable key code)</option>
                      {usersList.map((u) => (
                        <option key={u.id} value={u.id}>
                          @{u.username} — {u.displayName}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="submit"
                    disabled={generating}
                    className="w-full px-5 py-3 rounded-xl glass-gold disabled:opacity-50 font-display font-bold text-sm text-[#07090F] inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {generating
                        ? 'Generating...'
                        : genTargetUid
                          ? 'Generate & Add Onto Account'
                          : `Generate ${genQuantity > 1 ? `${genQuantity} Keys` : 'Access Key'}`}
                    </span>
                  </button>

                  {/* Newly Generated Output */}
                  {latestGenerated.length > 0 && (
                    <div className="rounded-2xl glass-control !border-[#FFF000]/45 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono uppercase tracking-wider text-[#FFF000] font-semibold">
                          Latest Generated ({latestGenerated.length})
                        </span>
                        {latestGenerated.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyText(
                                latestGenerated.map((k) => k.id).join('\n'),
                                '__batch__'
                              )
                            }
                            className="text-xs font-semibold text-white hover:text-[#FFF000] inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedAllBatch ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Copied All</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-[#FFF000]" />
                                <span>Copy All</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                        {latestGenerated.map((key) => (
                          <div
                            key={key.id}
                            className="flex items-center justify-between gap-2 rounded-xl bg-[#07090F]/80 px-3 py-2 border border-white/10"
                          >
                            <div className="min-w-0">
                              <p className="font-mono text-xs sm:text-sm font-bold text-white tracking-wider truncate">
                                {key.id}
                              </p>
                              <p className="text-[11px] text-[#94A3B8]">
                                {formatAccessDuration(key.durationHours, key.isLifetime)}
                                {key.redeemedByUsername ? ` · Added to @${key.redeemedByUsername}` : ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleCopyText(key.id, key.id)}
                              className="px-2.5 py-1 rounded-lg glass-control text-xs font-semibold text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              {copiedKeyId === key.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-400" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3 text-[#FFF000]" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </form>

                {/* RIGHT CARD: Add Key Onto Someone's Account */}
                <form
                  onSubmit={(e) => void handleGrantToAccount(e)}
                  className="glass-surface rounded-2xl p-5 sm:p-6 space-y-5"
                >
                  <div className="space-y-1 border-b border-white/10 pb-3">
                    <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
                      <span>Add Key Onto User Account</span>
                    </h2>
                    <p className="text-xs text-[#94A3B8]">
                      Pick any registered account to activate an access pass immediately without them typing a key.
                    </p>
                  </div>

                  {/* Account Finder + Selector */}
                  <div className="space-y-2.5">
                    <div className="relative">
                      <Search
                        className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={grantUserSearch}
                        onChange={(e) => setGrantUserSearch(e.target.value)}
                        placeholder="Filter users by @username or display name..."
                        className="w-full pl-9 pr-3 py-2 rounded-xl glass-control focus:!border-[#FFF000] focus:outline-none text-xs sm:text-sm text-white placeholder:text-[#64748B]"
                      />
                    </div>

                    <select
                      value={selectedUserUid}
                      onChange={(e) => setSelectedUserUid(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl glass-control text-xs sm:text-sm text-white bg-[#07090F] focus:!border-[#FFF000] focus:outline-none cursor-pointer"
                    >
                      {filteredGrantUsers.length === 0 ? (
                        <option value="">No matching user accounts</option>
                      ) : (
                        filteredGrantUsers.map((u) => {
                          const pass = passesByUid[u.id];
                          const active = isUserAccessPassActive(pass);
                          const statusTxt = active
                            ? pass?.isLifetime
                              ? 'Lifetime'
                              : 'Active Pass'
                            : pass?.revoked
                              ? 'Revoked'
                              : pass
                                ? 'Expired'
                                : 'No Key';
                          return (
                            <option key={u.id} value={u.id}>
                              @{u.username} ({u.displayName}) — {statusTxt}
                            </option>
                          );
                        })
                      )}
                    </select>
                  </div>

                  {/* Selected Account Pass Summary */}
                  {selectedUserObj && (
                    <div className="rounded-xl glass-control p-3.5 flex flex-wrap items-center justify-between gap-3 border border-white/10">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-white truncate">
                            {selectedUserObj.displayName}
                          </span>
                          {selectedUserObj.verified && <VerifiedBadge size="sm" />}
                          <span className="text-xs font-mono text-[#FFF000]">
                            @{selectedUserObj.username}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8]">
                          {isUserAccessPassActive(selectedUserPass)
                            ? selectedUserPass?.isLifetime
                              ? `Active Lifetime pass (${selectedUserPass.activeKeyId || 'Admin Grant'})`
                              : `Active until ${formatDateTime(selectedUserPass!.expiresAtMs)} (${selectedUserPass!.activeKeyId})`
                            : selectedUserPass?.revoked
                              ? 'Current pass is revoked'
                              : selectedUserPass
                                ? `Expired on ${formatDateTime(selectedUserPass.expiresAtMs)}`
                                : 'Currently has no active access key'}
                        </p>
                      </div>

                      {selectedUserPass && !selectedUserPass.revoked && (
                        <button
                          type="button"
                          disabled={revokingUid === selectedUserObj.id}
                          onClick={() => void handleRevokePass(selectedUserObj)}
                          className="px-2.5 py-1.5 rounded-lg glass-control hover:!border-[#E60A14]/70 text-[11px] font-semibold text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          <Ban className="w-3 h-3" />
                          <span>
                            {revokingUid === selectedUserObj.id ? 'Revoking...' : 'Revoke Access'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Mode Toggle: Create & Grant vs Attach Unused Key */}
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl glass-control">
                    <button
                      type="button"
                      onClick={() => setGrantMode('new')}
                      className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                        grantMode === 'new'
                          ? 'glass-cobalt text-white'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      Generate &amp; Add Key
                    </button>
                    <button
                      type="button"
                      onClick={() => setGrantMode('existing')}
                      className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                        grantMode === 'existing'
                          ? 'glass-cobalt text-white'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      Attach Unused Key ({unusedKeys.length})
                    </button>
                  </div>

                  {grantMode === 'new' ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {ACCESS_DURATION_PRESETS.map((preset) => {
                          const selected = grantPresetId === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setGrantPresetId(preset.id)}
                              className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                                selected
                                  ? 'glass-gold text-[#07090F]'
                                  : 'glass-control text-[#CBD5E1] hover:text-white'
                              }`}
                            >
                              {preset.isLifetime && (
                                <InfinityIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>{preset.label}</span>
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => setGrantPresetId('custom')}
                          className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap col-span-2 sm:col-span-3 ${
                            grantPresetId === 'custom'
                              ? 'glass-cobalt text-white'
                              : 'glass-control text-[#CBD5E1] hover:text-white'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Custom Duration</span>
                        </button>
                      </div>

                      {grantPresetId === 'custom' && (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={grantCustomUnit === 'days' ? 3650 : 87600}
                            value={grantCustomAmount}
                            onChange={(e) => setGrantCustomAmount(Number(e.target.value) || 1)}
                            className="w-28 px-3 py-2 rounded-xl glass-control focus:!border-[#FFF000] focus:outline-none text-sm font-mono text-white tabular-nums"
                          />
                          <select
                            value={grantCustomUnit}
                            onChange={(e) => setGrantCustomUnit(e.target.value as CustomUnit)}
                            className="flex-1 px-3 py-2 rounded-xl glass-control text-xs font-semibold text-white bg-[#07090F] focus:!border-[#FFF000] focus:outline-none cursor-pointer"
                          >
                            <option value="hours">Hours</option>
                            <option value="days">Days</option>
                          </select>
                        </div>
                      )}
                    </div>
                  ) : (
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#CBD5E1]">
                        Select Unused Access Key
                      </span>
                      <select
                        value={selectedExistingKeyId}
                        onChange={(e) => setSelectedExistingKeyId(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl glass-control text-xs font-mono text-white bg-[#07090F] focus:!border-[#FFF000] focus:outline-none cursor-pointer"
                      >
                        <option value="">Choose an unused key...</option>
                        {unusedKeys.map((k) => (
                          <option key={k.id} value={k.id}>
                            {k.id} ({formatAccessDuration(k.durationHours, k.isLifetime)}
                            {k.note ? ` · ${k.note}` : ''})
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#CBD5E1]">
                      Admin Note (optional)
                    </span>
                    <input
                      type="text"
                      maxLength={120}
                      value={grantNote}
                      onChange={(e) => setGrantNote(e.target.value)}
                      placeholder="e.g. Gifted lifetime pass"
                      className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={
                      granting ||
                      !selectedUserObj ||
                      (grantMode === 'existing' && !selectedExistingKeyId)
                    }
                    className="w-full px-5 py-3 rounded-xl glass-cobalt disabled:opacity-50 font-display font-bold text-sm text-white inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4 text-[#FFF000] shrink-0" aria-hidden="true" />
                    <span>
                      {granting
                        ? 'Adding Key...'
                        : selectedUserObj
                          ? `Add Key Onto @${selectedUserObj.username}`
                          : 'Select an Account'}
                    </span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: GENERATED KEYS LEDGER                                   */}
          {/* ============================================================== */}
          {activeTab === 'ledger' && (
            <section className="space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={ledgerSearch}
                    onChange={(e) => setLedgerSearch(e.target.value)}
                    placeholder="Search key code, @username, or note..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-control focus:!border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: 'all', label: `All (${keysList.length})` },
                      {
                        id: 'unused',
                        label: `Unused (${keysList.filter((k) => k.status === 'unused').length})`,
                      },
                      {
                        id: 'redeemed',
                        label: `Redeemed (${keysList.filter((k) => k.status === 'redeemed').length})`,
                      },
                      {
                        id: 'revoked',
                        label: `Revoked (${keysList.filter((k) => k.status === 'revoked').length})`,
                      },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setLedgerFilter(f.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer tabular-nums ${
                        ledgerFilter === f.id
                          ? 'glass-cobalt text-white'
                          : 'glass-control text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {loading && keysList.length === 0 ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-20 rounded-2xl glass-surface animate-pulse" />
                  ))}
                </div>
              ) : filteredKeys.length === 0 ? (
                <div className="glass-surface rounded-2xl p-10 text-center space-y-2">
                  <p className="font-display text-lg font-semibold text-white">
                    No access keys found
                  </p>
                  <p className="text-sm text-[#94A3B8]">
                    Generate new keys in the Generate &amp; Grant tab to see them here.
                  </p>
                </div>
              ) : (
                <div className="glass-surface rounded-2xl divide-y divide-white/10 overflow-hidden">
                  {filteredKeys.map((key) => {
                    const isBusy = busyKeyId === key.id;
                    const confirmingDelete = confirmDeleteKeyId === key.id;
                    const durationLabel = formatAccessDuration(key.durationHours, key.isLifetime);

                    return (
                      <div
                        key={key.id}
                        className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono text-sm font-bold text-white tracking-wider">
                              {key.id}
                            </span>
                            <span aria-hidden="true" className="text-[#64748B]">
                              ·
                            </span>
                            <span
                              className={`font-mono uppercase font-semibold ${
                                key.status === 'unused'
                                  ? 'text-[#FFF000]'
                                  : key.status === 'redeemed'
                                    ? 'text-emerald-300'
                                    : 'text-[#FCA5A5]'
                              }`}
                            >
                              {key.status}
                            </span>
                            <span aria-hidden="true" className="text-[#64748B]">
                              ·
                            </span>
                            <span className="font-mono text-[#CBD5E1]">{durationLabel}</span>
                            {key.note && (
                              <>
                                <span aria-hidden="true" className="text-[#64748B]">
                                  ·
                                </span>
                                <span className="text-[#94A3B8] truncate max-w-[220px]">
                                  {key.note}
                                </span>
                              </>
                            )}
                          </div>

                          <p className="text-xs text-[#94A3B8] font-mono tabular-nums">
                            Created {formatDateTime(key.createdAtMs)}
                            {key.redeemedByUsername
                              ? ` · Redeemed by @${key.redeemedByUsername} (${formatDateTime(key.redeemedAtMs)})`
                              : ''}
                            {key.status === 'redeemed' && !key.isLifetime && key.expiresAtMs > 0
                              ? ` · Expires ${formatDateTime(key.expiresAtMs)}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCopyText(key.id, key.id)}
                            className="px-3 py-1.5 rounded-lg glass-control text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedKeyId === key.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-[#FFF000]" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>

                          {key.status === 'unused' && (
                            <button
                              type="button"
                              onClick={() => {
                                setGrantMode('existing');
                                setSelectedExistingKeyId(key.id);
                                setActiveTab('generate');
                              }}
                              className="px-3 py-1.5 rounded-lg glass-cobalt text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5 text-[#FFF000]" />
                              <span>Add to User</span>
                            </button>
                          )}

                          {key.status !== 'revoked' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRevokeKey(key)}
                              className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#E60A14]/70 text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Revoke</span>
                            </button>
                          )}

                          {key.status !== 'redeemed' &&
                            (confirmingDelete ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDeleteKey(key.id)}
                                  className="px-3 py-1.5 rounded-lg bg-[#E60A14] text-white text-xs font-bold cursor-pointer"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKeyId(null)}
                                  className="px-2.5 py-1.5 rounded-lg glass-control text-xs text-[#CBD5E1] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKeyId(key.id)}
                                className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#E60A14]/70 text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* ============================================================== */}
          {/* TAB 3: USER ACCESS PASSES                                      */}
          {/* ============================================================== */}
          {activeTab === 'passes' && (
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={passesSearch}
                    onChange={(e) => setPassesSearch(e.target.value)}
                    placeholder="Search user account or key code..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-control focus:!border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                  />
                </div>
                <p className="text-xs font-mono text-[#94A3B8] tabular-nums">
                  {activePassCount} active · {usersList.length} total accounts
                </p>
              </div>

              {filteredUsersForPasses.length === 0 ? (
                <div className="glass-surface rounded-2xl p-10 text-center space-y-2">
                  <p className="font-display text-lg font-semibold text-white">
                    No matching accounts
                  </p>
                  <p className="text-sm text-[#94A3B8]">
                    Try clearing your search filter or wait for viewers to register.
                  </p>
                </div>
              ) : (
                <div className="glass-surface rounded-2xl divide-y divide-white/10 overflow-hidden">
                  {filteredUsersForPasses.map((u) => {
                    const pass = passesByUid[u.id] || null;
                    const active = isUserAccessPassActive(pass);

                    return (
                      <div
                        key={u.id}
                        className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-display text-base font-bold text-white truncate">
                              {u.displayName}
                            </span>
                            {u.verified && <VerifiedBadge />}
                            <span className="font-mono text-[#FFF000]">@{u.username}</span>
                            <span aria-hidden="true" className="text-[#64748B]">
                              ·
                            </span>
                            <span
                              className={`font-mono uppercase font-semibold ${
                                active
                                  ? 'text-emerald-300'
                                  : pass?.revoked
                                    ? 'text-[#FCA5A5]'
                                    : pass
                                      ? 'text-[#FDE68A]'
                                      : 'text-[#94A3B8]'
                              }`}
                            >
                              {active
                                ? pass?.isLifetime
                                  ? 'Lifetime Active'
                                  : 'Active Pass'
                                : pass?.revoked
                                  ? 'Revoked'
                                  : pass
                                    ? 'Expired'
                                    : 'No Key'}
                            </span>
                          </div>

                          <p className="text-xs text-[#94A3B8] font-mono tabular-nums">
                            {pass?.activeKeyId ? `Key: ${pass.activeKeyId}` : 'No key assigned'}
                            {pass && !pass.isLifetime && pass.expiresAtMs > 0
                              ? ` · ${active ? 'Expires' : 'Expired'} ${formatDateTime(pass.expiresAtMs)}`
                              : ''}
                            {pass?.grantedByAdmin ? ' · Admin Granted' : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUserUid(u.id);
                              setGrantMode('new');
                              setActiveTab('generate');
                            }}
                            className="px-3 py-1.5 rounded-lg glass-cobalt text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5 text-[#FFF000]" />
                            <span>{active ? 'Replace Key' : 'Add Key'}</span>
                          </button>

                          {pass && !pass.revoked && (
                            <button
                              type="button"
                              disabled={revokingUid === u.id}
                              onClick={() => void handleRevokePass(u)}
                              className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#E60A14]/70 text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>{revokingUid === u.id ? 'Revoking...' : 'Revoke'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
