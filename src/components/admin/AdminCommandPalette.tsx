import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import type { AdminIconComponent } from './AdminUI';

export interface CommandPaletteNavItem {
  id: string;
  label: string;
  group: string;
  icon: AdminIconComponent;
  count?: number;
}

export interface CommandPaletteAction {
  id: string;
  label: string;
  description?: string;
  icon: AdminIconComponent;
  keywords?: string;
  group?: string;
  searchOnly?: boolean;
  onRun: () => void;
}

interface AdminCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  navItems: CommandPaletteNavItem[];
  activeNavId: string;
  onNavigate: (id: string) => void;
  actions: CommandPaletteAction[];
}

type PaletteEntry =
  | { kind: 'nav'; key: string; group: string; item: CommandPaletteNavItem }
  | { kind: 'action'; key: string; group: string; item: CommandPaletteAction };

export function AdminCommandPalette({
  open,
  onClose,
  navItems,
  activeNavId,
  onNavigate,
  actions,
}: AdminCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const navMatches = navItems
      .filter(
        (item) =>
          !q ||
          item.label.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q) ||
          item.id.includes(q)
      )
      .map<PaletteEntry>((item) => ({
        kind: 'nav',
        key: `nav_${item.id}`,
        group: item.group,
        item,
      }));
    const actionMatches = actions
      .filter(
        (action) =>
          (!action.searchOnly || Boolean(q)) &&
          (!q ||
            action.label.toLowerCase().includes(q) ||
            (action.description || '').toLowerCase().includes(q) ||
            (action.keywords || '').toLowerCase().includes(q))
      )
      .map<PaletteEntry>((item) => ({
        kind: 'action',
        key: `action_${item.id}`,
        group: item.group || 'Quick Actions',
        item,
      }));
    return [...navMatches, ...actionMatches];
  }, [actions, navItems, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (selectedIndex > entries.length - 1) {
      setSelectedIndex(Math.max(0, entries.length - 1));
    }
  }, [entries.length, selectedIndex]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          entries.length === 0 ? 0 : (prev + 1) % entries.length
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          entries.length === 0 ? 0 : (prev - 1 + entries.length) % entries.length
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const entry = entries[selectedIndex];
        if (!entry) return;
        onClose();
        if (entry.kind === 'nav') {
          onNavigate(entry.item.id);
        } else {
          entry.item.onRun();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entries, onClose, onNavigate, open, selectedIndex]);

  if (!open) return null;

  const runEntry = (entry: PaletteEntry) => {
    onClose();
    if (entry.kind === 'nav') {
      onNavigate(entry.item.id);
    } else {
      entry.item.onRun();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh] pb-6"
      role="dialog"
      aria-modal="true"
      aria-label="Admin command palette"
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-xl glass-elevated rounded-2xl overflow-hidden shadow-[0_32px_80px_-24px_rgba(0,0,0,0.9)] admin-rise">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#FFFFFF]/10">
          <Search className="w-4 h-4 text-[#B3B3B3] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a section or run an action..."
            aria-label="Search admin commands"
            className="flex-1 min-w-0 bg-transparent border-0 outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
          />
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg glass-control flex items-center justify-center text-[#B3B3B3] hover:text-[#FFFFFF] cursor-pointer shrink-0"
            aria-label="Close command palette"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[52vh] overflow-y-auto admin-scroll p-2">
          {entries.length === 0 ? (
            <div className="px-4 py-10 text-center space-y-1">
              <p className="text-sm font-semibold text-[#FFFFFF]">
                No matches for &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="text-xs text-[#B3B3B3]">
                Try a section name like &ldquo;Reports&rdquo;, &ldquo;Users&rdquo;, or
                &ldquo;Featured&rdquo;.
              </p>
            </div>
          ) : (
            entries.map((entry, index) => {
              const showHeader = index === 0 || entries[index - 1].group !== entry.group;
              const Icon = entry.item.icon;
              const isSelected = index === selectedIndex;
              return (
                <React.Fragment key={entry.key}>
                  {showHeader && (
                    <p className="px-3 pt-3 pb-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#808080]">
                      {entry.group}
                    </p>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIndex(index)}
                    onClick={() => runEntry(entry)}
                    className={`w-full px-3 py-2.5 rounded-xl flex items-center gap-3 text-left cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#E61E2A]' : 'hover:bg-[#FFFFFF]/8'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-[#141414]' : 'text-[#B3B3B3]'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-sm font-semibold truncate ${
                          isSelected ? 'text-[#141414]' : 'text-[#FFFFFF]'
                        }`}
                      >
                        {entry.item.label}
                      </span>
                      {entry.kind === 'action' && entry.item.description && (
                        <span
                          className={`block text-xs truncate ${
                            isSelected ? 'text-[#141414]/80' : 'text-[#B3B3B3]'
                          }`}
                        >
                          {entry.item.description}
                        </span>
                      )}
                    </span>
                    {entry.kind === 'nav' ? (
                      <span
                        className={`text-[11px] font-mono tabular-nums shrink-0 ${
                          isSelected ? 'text-[#141414]' : 'text-[#808080]'
                        }`}
                      >
                        {entry.item.id === activeNavId
                          ? 'Current'
                          : typeof entry.item.count === 'number'
                            ? entry.item.count
                            : ''}
                      </span>
                    ) : isSelected ? (
                      <CornerDownLeft
                        className="w-3.5 h-3.5 shrink-0 text-[#141414]"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-t border-[#FFFFFF]/10 text-[11px] text-[#B3B3B3]">
          <span className="inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="admin-kbd">↑</span>
              <span className="admin-kbd">↓</span>
              <span className="ml-1">Navigate</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="admin-kbd">↵</span>
              <span className="ml-1">Open</span>
            </span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="admin-kbd">Esc</span>
            <span className="ml-1">Close</span>
          </span>
        </div>
      </div>
    </div>
  );
}
