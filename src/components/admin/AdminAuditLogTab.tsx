import { useMemo, useState } from 'react';
import {
  Download,
  Film,
  KeyRound,
  Megaphone,
  MessageSquare,
  ScrollText,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  AdminEmptyState,
  AdminIconTile,
  AdminPill,
  AdminSearchField,
  AdminSectionHeader,
  AdminSegmented,
  AdminSkeleton,
  type AdminIconComponent,
  type AdminPillTone,
} from './AdminUI';
import { downloadCsv } from '../../utils/csvExport';
import type { AdminAuditLogEntry } from '../../types/admin';

type AuditGroup = 'all' | 'accounts' | 'keys' | 'catalog' | 'community' | 'site' | 'admin';

const GROUP_TARGETS: Record<AuditGroup, string[] | null> = {
  all: null,
  accounts: ['user', 'pass'],
  keys: ['key'],
  catalog: ['catalog', 'featured', 'backup'],
  community: ['comment', 'feedback', 'report', 'dm', 'party'],
  site: ['site', 'maintenance'],
  admin: ['admin'],
};

function auditTargetIcon(targetType: string): AdminIconComponent {
  switch (targetType) {
    case 'user':
    case 'pass':
      return Users;
    case 'key':
      return KeyRound;
    case 'catalog':
    case 'featured':
    case 'backup':
      return Film;
    case 'comment':
    case 'feedback':
    case 'report':
    case 'dm':
      return MessageSquare;
    case 'site':
    case 'maintenance':
      return Megaphone;
    case 'admin':
      return ShieldCheck;
    default:
      return ScrollText;
  }
}

function auditActionTone(action: string): AdminPillTone {
  if (action.includes('delete') || action.includes('revoke')) return 'danger';
  if (action.includes('create') || action.includes('grant')) return 'success';
  if (
    action.includes('update') ||
    action.includes('status') ||
    action.includes('send') ||
    action.includes('save') ||
    action.includes('close')
  ) {
    return 'info';
  }
  return 'neutral';
}

function isGroupMatch(entry: AdminAuditLogEntry, group: AuditGroup): boolean {
  const targets = GROUP_TARGETS[group];
  if (!targets) return true;
  return targets.includes(entry.targetType);
}

interface AdminAuditLogTabProps {
  entries: AdminAuditLogEntry[];
  loading: boolean;
  formatDate: (ms: number) => string;
}

export function AdminAuditLogTab({ entries, loading, formatDate }: AdminAuditLogTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [group, setGroup] = useState<AuditGroup>('all');

  const counts = useMemo(() => {
    const base: Record<AuditGroup, number> = {
      all: entries.length,
      accounts: 0,
      keys: 0,
      catalog: 0,
      community: 0,
      site: 0,
      admin: 0,
    };
    for (const entry of entries) {
      (Object.keys(GROUP_TARGETS) as AuditGroup[]).forEach((key) => {
        if (key !== 'all' && isGroupMatch(entry, key)) base[key] += 1;
      });
    }
    return base;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (!isGroupMatch(entry, group)) return false;
      if (!q) return true;
      return (
        entry.actorName.toLowerCase().includes(q) ||
        entry.actorEmail.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.targetLabel.toLowerCase().includes(q) ||
        entry.targetId.toLowerCase().includes(q) ||
        entry.detail.toLowerCase().includes(q)
      );
    });
  }, [entries, group, searchQuery]);

  const handleExportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    downloadCsv(
      `lidlflix-activity-log-${stamp}.csv`,
      [
        'Timestamp (ms)',
        'Timestamp (local)',
        'Actor',
        'Actor UID',
        'Actor Email',
        'Action',
        'Target Type',
        'Target ID',
        'Target Label',
        'Detail',
      ],
      filteredEntries.map((entry) => [
        entry.createdAtMs,
        formatDate(entry.createdAtMs),
        entry.actorName,
        entry.actorUid,
        entry.actorEmail,
        entry.action,
        entry.targetType,
        entry.targetId,
        entry.targetLabel,
        entry.detail,
      ])
    );
  };

  return (
    <section className="space-y-5">
      <AdminSectionHeader
        icon={ScrollText}
        accent="red"
        eyebrow="Site"
        title="Activity Log"
        description="Every admin action in the console is recorded here — who did what, to which target, and when."
        actions={
          <>
            <AdminPill tone="neutral">Recorded {entries.length}</AdminPill>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredEntries.length === 0}
              className="px-3.5 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </>
        }
      />

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3 flex-1 min-w-0">
          <AdminSearchField
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search by actor, action, target or detail..."
            ariaLabel="Search activity log"
            className="flex-1 min-w-0 md:max-w-md"
          />
          <AdminSegmented<AuditGroup>
            ariaLabel="Filter activity log by area"
            value={group}
            onChange={setGroup}
            options={[
              { id: 'all', label: `All (${counts.all})` },
              { id: 'accounts', label: `Accounts (${counts.accounts})` },
              { id: 'keys', label: `Keys (${counts.keys})` },
              { id: 'catalog', label: `Catalog (${counts.catalog})` },
              { id: 'community', label: `Community (${counts.community})` },
              { id: 'site', label: `Site (${counts.site})` },
              { id: 'admin', label: `Admins (${counts.admin})` },
            ]}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <AdminPill tone="info">Showing {filteredEntries.length}</AdminPill>
        {searchQuery.trim() && (
          <AdminPill tone="neutral">Search &ldquo;{searchQuery.trim().slice(0, 24)}&rdquo;</AdminPill>
        )}
      </div>

      {loading && entries.length === 0 ? (
        <AdminSkeleton rows={4} />
      ) : filteredEntries.length === 0 ? (
        <AdminEmptyState
          icon={ScrollText}
          accent="red"
          title={
            entries.length === 0
              ? 'No admin activity recorded yet'
              : 'No activity matches your filters'
          }
          description="Key grants, user edits, site settings, catalog changes and deletions are logged here automatically."
        />
      ) : (
        <ul className="glass-surface rounded-2xl divide-y divide-[#FFFFFF]/10 overflow-hidden">
          {filteredEntries.map((entry) => {
            const Icon = auditTargetIcon(entry.targetType);
            return (
              <li key={entry.id} className="p-4 flex items-start gap-3">
                <AdminIconTile icon={Icon} accent="neutral" size="sm" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <AdminPill tone={auditActionTone(entry.action)}>{entry.action}</AdminPill>
                    {entry.targetLabel && (
                      <span className="text-sm font-semibold text-[#FFFFFF] break-words">
                        {entry.targetLabel}
                      </span>
                    )}
                  </div>
                  {entry.detail && (
                    <p className="text-xs text-[#B3B3B3] leading-relaxed break-words">
                      {entry.detail}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#808080]">
                    <span className="text-[#D2D2D2]">
                      {entry.actorName}
                      {entry.actorEmail ? ` · ${entry.actorEmail}` : ''}
                    </span>
                    <span>
                      Target: {entry.targetType}
                      {entry.targetId ? ` · ${entry.targetId}` : ''}
                    </span>
                    <span className="tabular-nums">{formatDate(entry.createdAtMs)}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
