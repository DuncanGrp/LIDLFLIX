import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Film,
  Loader2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Server,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import {
  deleteBackupPlayerOverrideFromFirestore,
  fetchBackupPlayerStatus,
  saveBackupPlayerOverrideInFirestore,
} from '../../services/firebaseAdmin';
import {
  getMediaTitle,
  getMediaYear,
  getTmdbPosterUrl,
  getTvDetails,
  searchMovies,
  searchTvShows,
} from '../../services/tmdb';
import { buildBackupOverrideId } from '../../types/admin';
import type { AdminMediaType, BackupPlayerOverride } from '../../types/admin';
import type { MediaKind, TmdbMediaSummary, TmdbSeasonSummary } from '../../types/tmdb';

interface AdminBackupPlayerTabProps {
  overrides: BackupPlayerOverride[];
  onWatchCatalog: (mediaType: MediaKind, tmdbId: number, season?: number, episode?: number) => void;
  onStatusBanner: (msg: string) => void;
  onError: (msg: string) => void;
  formatDate: (ms: number) => string;
}

type OverrideFilter = 'all' | 'active' | 'disabled' | 'movie' | 'tv';

export function AdminBackupPlayerTab({
  overrides,
  onWatchCatalog,
  onStatusBanner,
  onError,
  formatDate,
}: AdminBackupPlayerTabProps) {
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Search & Add override state
  const [searchKind, setSearchKind] = useState<AdminMediaType>('movie');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<TmdbMediaSummary[]>([]);
  const [searching, setSearching] = useState(false);

  // Selected target for adding override
  const [selectedItem, setSelectedItem] = useState<TmdbMediaSummary | null>(null);
  const [tvSeasons, setTvSeasons] = useState<TmdbSeasonSummary[]>([]);
  const [loadingSeasons, setLoadingSeasons] = useState(false);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [selectedEpisode, setSelectedEpisode] = useState(1);
  const [tvScope, setTvScope] = useState<'episode' | 'season'>('episode');
  const [overrideNote, setOverrideNote] = useState('');
  const [savingNew, setSavingNew] = useState(false);

  // List filters & row states
  const [filter, setFilter] = useState<OverrideFilter>('all');
  const [listQuery, setListQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');

  const handleSaveOverrideNote = async (item: BackupPlayerOverride) => {
    setBusyId(item.id);
    onError('');
    try {
      await saveBackupPlayerOverrideInFirestore({
        mediaType: item.mediaType,
        tmdbId: item.tmdbId,
        seasonNumber: item.mediaType === 'tv' ? item.seasonNumber : 0,
        episodeNumber: item.mediaType === 'tv' ? item.episodeNumber : 0,
        title: item.title,
        posterPath: item.posterPath,
        enabled: item.enabled,
        note: editingNoteText.trim(),
      });
      setEditingNoteId(null);
      onStatusBanner(`Saved backup player settings for ${item.title}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save override note.');
    } finally {
      setBusyId(null);
    }
  };

  const checkKeyStatus = useCallback(async () => {
    setCheckingStatus(true);
    try {
      const res = await fetchBackupPlayerStatus();
      setServerConfigured(res.configured);
    } catch {
      setServerConfigured(false);
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    void checkKeyStatus();
  }, [checkKeyStatus]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    onError('');
    try {
      const res =
        searchKind === 'tv' ? await searchTvShows(q, 1) : await searchMovies(q, 1);
      setSearchResults((res.results ?? []).slice(0, 10));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to search TMDB.');
    } finally {
      setSearching(false);
    }
  };

  const handlePickItem = async (item: TmdbMediaSummary) => {
    setSelectedItem(item);
    setOverrideNote('');
    setSelectedSeason(1);
    setSelectedEpisode(1);
    setTvScope('episode');
    setTvSeasons([]);

    if (searchKind === 'tv') {
      setLoadingSeasons(true);
      try {
        const details = await getTvDetails(item.id);
        const regularSeasons = (details.seasons ?? []).filter(
          (s) => s.season_number >= 1 && s.episode_count > 0
        );
        setTvSeasons(regularSeasons);
        if (regularSeasons.length > 0) {
          setSelectedSeason(regularSeasons[0].season_number);
          setSelectedEpisode(1);
        }
      } catch {
        // Admin can still pick season/episode numbers manually
      } finally {
        setLoadingSeasons(false);
      }
    }
  };

  const activeSeasonMeta = useMemo(
    () => tvSeasons.find((s) => s.season_number === selectedSeason) || null,
    [selectedSeason, tvSeasons]
  );

  const existingSelectedOverride = useMemo(() => {
    if (!selectedItem) return null;
    const id = buildBackupOverrideId(
      searchKind,
      selectedItem.id,
      searchKind === 'tv' ? selectedSeason : 0,
      searchKind === 'tv' && tvScope === 'episode' ? selectedEpisode : 0
    );
    return overrides.find((o) => o.id === id) || null;
  }, [overrides, searchKind, selectedEpisode, selectedItem, selectedSeason, tvScope]);

  const handleSaveNewOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || savingNew) return;
    setSavingNew(true);
    onError('');
    try {
      const title = getMediaTitle(selectedItem);
      const isFullSeason = searchKind === 'tv' && tvScope === 'season';
      const saved = await saveBackupPlayerOverrideInFirestore({
        mediaType: searchKind,
        tmdbId: selectedItem.id,
        seasonNumber: searchKind === 'tv' ? selectedSeason : 0,
        episodeNumber: searchKind === 'tv' ? (isFullSeason ? 0 : selectedEpisode) : 0,
        title,
        posterPath: selectedItem.poster_path || '',
        enabled: true,
        note: overrideNote,
      });
      const seasonTag = `S${String(saved.seasonNumber).padStart(2, '0')}`;
      onStatusBanner(
        saved.mediaType === 'tv'
          ? saved.episodeNumber === 0
            ? `Backup player enabled for all of ${saved.title} (${seasonTag}).`
            : `Backup player enabled for ${saved.title} (${seasonTag}E${String(saved.episodeNumber).padStart(2, '0')}).`
          : `Backup player enabled for ${saved.title}.`
      );
      setSelectedItem(null);
      setOverrideNote('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save backup override.');
    } finally {
      setSavingNew(false);
    }
  };

  const handleToggleOverride = async (item: BackupPlayerOverride) => {
    setBusyId(item.id);
    onError('');
    try {
      const nextEnabled = !item.enabled;
      await saveBackupPlayerOverrideInFirestore({
        mediaType: item.mediaType,
        tmdbId: item.tmdbId,
        seasonNumber: item.seasonNumber,
        episodeNumber: item.episodeNumber,
        title: item.title,
        posterPath: item.posterPath,
        enabled: nextEnabled,
        note: item.note,
      });
      const seasonTag = `S${String(item.seasonNumber).padStart(2, '0')}`;
      const label =
        item.mediaType === 'tv'
          ? item.episodeNumber === 0
            ? `${item.title} (${seasonTag} · Full Season)`
            : `${item.title} (${seasonTag}E${String(item.episodeNumber).padStart(2, '0')})`
          : item.title;
      onStatusBanner(
        nextEnabled
          ? `Backup player enabled for ${label}.`
          : `Switched ${label} back to CineSRC.`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update backup override.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteOverride = async (item: BackupPlayerOverride) => {
    setBusyId(item.id);
    onError('');
    try {
      await deleteBackupPlayerOverrideFromFirestore(item.id);
      setConfirmDeleteId(null);
      onStatusBanner(`Removed backup override for ${item.title}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to remove backup override.');
    } finally {
      setBusyId(null);
    }
  };

  const activeCount = useMemo(
    () => overrides.filter((o) => o.enabled).length,
    [overrides]
  );

  const filteredOverrides = useMemo(() => {
    const q = listQuery.trim().toLowerCase();
    return overrides.filter((o) => {
      if (filter === 'active' && !o.enabled) return false;
      if (filter === 'disabled' && o.enabled) return false;
      if (filter === 'movie' && o.mediaType !== 'movie') return false;
      if (filter === 'tv' && o.mediaType !== 'tv') return false;
      if (q && !o.title.toLowerCase().includes(q) && !o.note.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [filter, listQuery, overrides]);

  return (
    <div className="space-y-6">
      {/* Server Key Readiness Card */}
      <div className="glass-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              serverConfigured ? 'glass-cobalt' : 'bg-[#E61E2A]/20 border border-[#E61E2A]/45'
            }`}
          >
            {serverConfigured ? (
              <Server className="w-5 h-5 text-[#141414]" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-[#FCA5A5]" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold text-[#FFFFFF]">
                CodeSpecters Backup Player
              </h2>
              {serverConfigured === true && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 px-2 py-0.5 rounded-full">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  <span>Secret Configured</span>
                </span>
              )}
              {serverConfigured === false && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#FCA5A5] bg-[#E61E2A]/20 border border-[#E61E2A]/45 px-2 py-0.5 rounded-full">
                  <span>Key Missing</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#B3B3B3] leading-relaxed">
              {serverConfigured === false ? (
                <>
                  Set <code className="font-mono text-[#FFFFFF]">CODESPECTERS_API_KEY</code> in AI Studio Secrets (server-side only) so backup streams can play. Overrides you toggle stay hidden from viewers.
                </>
              ) : (
                'Admin-exclusive override routing. Enable per movie, full TV season, or individual episode when CineSRC has broken audio, black screen, or missing sources.'
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void checkKeyStatus()}
          disabled={checkingStatus}
          className="px-3.5 py-2 rounded-xl glass-control text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-55 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
          <span>Check Status</span>
        </button>
      </div>

      {/* Add New Override Panel */}
      <section className="glass-surface rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#FFFFFF]/10 pb-4">
          <div>
            <h3 className="font-display text-base font-bold text-[#FFFFFF]">
              Add Movie, Season, or Episode Override
            </h3>
            <p className="text-xs text-[#B3B3B3]">
              Search TMDB to switch a movie, a full TV season, or an individual episode onto CodeSpecters.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-control self-start sm:self-auto">
            {(
              [
                { id: 'movie', label: 'Movie', icon: Film },
                { id: 'tv', label: 'TV Show', icon: Tv },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSearchKind(id);
                  setSearchResults([]);
                  setSelectedItem(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  searchKind === id ? 'glass-cobalt text-[#141414]' : 'text-[#D2D2D2] hover:text-[#FFFFFF]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={(e) => void handleSearch(e)} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#B3B3B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                searchKind === 'tv'
                  ? 'Search TV show title (e.g. Severance)...'
                  : 'Search movie title (e.g. Inception)...'
              }
              className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-control focus:border-[#FFFFFF] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
            />
          </div>
          <button
            type="submit"
            disabled={searching || !searchQuery.trim()}
            className="px-5 py-2.5 rounded-xl glass-cobalt text-xs font-bold text-[#141414] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55 whitespace-nowrap"
          >
            {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>Search</span>
          </button>
        </form>

        {/* Search Results */}
        {searchResults.length > 0 && !selectedItem && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {searchResults.map((item) => {
              const title = getMediaTitle(item);
              const year = getMediaYear(item);
              const poster = getTmdbPosterUrl(item.poster_path, 'w185');
              return (
                <button
                  key={`${searchKind}_${item.id}`}
                  type="button"
                  onClick={() => void handlePickItem(item)}
                  className="glass-control hover:border-[#FFFFFF] rounded-xl p-2.5 flex items-center gap-3 text-left cursor-pointer"
                >
                  <div className="w-10 h-14 rounded-lg overflow-hidden bg-[#141414] shrink-0">
                    {poster ? (
                      <img
                        src={poster}
                        alt={title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-[#808080]">
                        TMDB
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs font-bold text-[#FFFFFF] truncate">{title}</p>
                    <p className="text-[11px] font-mono text-[#B3B3B3]">
                      {year || 'N/A'} · ID {item.id}
                    </p>
                  </div>
                  <Plus className="w-4 h-4 text-[#FFFFFF] shrink-0" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}

        {/* Selected Target Configuration Form */}
        {selectedItem && (
          <form
            onSubmit={(e) => void handleSaveNewOverride(e)}
            className="rounded-2xl bg-[#FFFFFF]/[0.04] border border-[#FFFFFF]/35 p-4 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-16 rounded-lg overflow-hidden bg-[#141414] shrink-0">
                  {getTmdbPosterUrl(selectedItem.poster_path, 'w185') ? (
                    <img
                      src={getTmdbPosterUrl(selectedItem.poster_path, 'w185') || ''}
                      alt={getMediaTitle(selectedItem)}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[#FFFFFF] truncate">
                    {getMediaTitle(selectedItem)}
                  </p>
                  <p className="text-[11px] font-mono text-[#B3B3B3]">
                    {searchKind === 'tv'
                      ? tvScope === 'season'
                        ? 'Full TV Season Override'
                        : 'TV Episode Override'
                      : 'Movie Override'}{' '}
                    · TMDB {selectedItem.id}
                  </p>
                  {existingSelectedOverride && (
                    <p className="text-[11px] font-semibold text-[#FFFFFF] mt-0.5">
                      Override already exists ({existingSelectedOverride.enabled ? 'Backup ON' : 'Disabled'}) — saving will update and enable it.
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-1.5 rounded-lg glass-control text-[#B3B3B3] hover:text-[#FFFFFF] cursor-pointer"
                aria-label="Cancel selection"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {searchKind === 'tv' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#D2D2D2]">Override Scope</span>
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-control">
                    {(
                      [
                        { id: 'episode', label: 'Single Episode' },
                        { id: 'season', label: 'Full Season' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTvScope(opt.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          tvScope === opt.id
                            ? 'glass-cobalt text-[#141414]'
                            : 'text-[#D2D2D2] hover:text-[#FFFFFF]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className={`grid grid-cols-1 gap-3 ${
                    tvScope === 'episode' ? 'sm:grid-cols-2' : ''
                  }`}
                >
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#D2D2D2]">
                      Season {loadingSeasons ? '(loading...)' : ''}
                    </span>
                    {tvSeasons.length > 0 ? (
                      <select
                        value={selectedSeason}
                        onChange={(e) => {
                          setSelectedSeason(Number(e.target.value));
                          setSelectedEpisode(1);
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl glass-control bg-[#181818] text-sm text-[#FFFFFF]"
                      >
                        {tvSeasons.map((s) => (
                          <option
                            key={s.season_number}
                            value={s.season_number}
                            className="bg-[#181818] text-[#FFFFFF]"
                          >
                            Season {s.season_number} ({s.episode_count} eps)
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={selectedSeason}
                        onChange={(e) =>
                          setSelectedSeason(Math.max(1, Number(e.target.value) || 1))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl glass-control text-sm text-[#FFFFFF]"
                      />
                    )}
                  </label>

                  {tvScope === 'episode' && (
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#D2D2D2]">Episode Number</span>
                      {activeSeasonMeta && activeSeasonMeta.episode_count > 0 ? (
                        <select
                          value={selectedEpisode}
                          onChange={(e) => setSelectedEpisode(Number(e.target.value))}
                          className="w-full px-3.5 py-2.5 rounded-xl glass-control bg-[#181818] text-sm text-[#FFFFFF]"
                        >
                          {Array.from({ length: activeSeasonMeta.episode_count }).map((_, i) => (
                            <option
                              key={i + 1}
                              value={i + 1}
                              className="bg-[#181818] text-[#FFFFFF]"
                            >
                              Episode {i + 1}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="number"
                          min={1}
                          max={2000}
                          value={selectedEpisode}
                          onChange={(e) =>
                            setSelectedEpisode(Math.max(1, Number(e.target.value) || 1))
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl glass-control text-sm text-[#FFFFFF]"
                        />
                      )}
                    </label>
                  )}
                </div>

                {tvScope === 'season' && (
                  <p className="text-[11px] text-[#B3B3B3] leading-relaxed">
                    Every episode in Season {selectedSeason} will use the backup player. Any individual episode override you add takes priority over the season setting.
                  </p>
                )}
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#D2D2D2]">Optional Admin Note</span>
              <input
                type="text"
                maxLength={240}
                value={overrideNote}
                onChange={(e) => setOverrideNote(e.target.value)}
                placeholder="e.g. CineSRC audio out of sync / buffering"
                className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FFFFFF] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
              />
            </label>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="px-4 py-2 rounded-xl glass-control text-xs font-semibold text-[#D2D2D2] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingNew}
                className="px-5 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {savingNew ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{savingNew ? 'Saving...' : 'Save & Enable Backup Player'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Saved Overrides List */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${overrides.length})` },
                { id: 'active', label: `Active (${activeCount})` },
                { id: 'disabled', label: `Off (${overrides.length - activeCount})` },
                { id: 'movie', label: 'Movies' },
                { id: 'tv', label: 'TV Shows' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer tabular-nums ${
                  filter === tab.id ? 'glass-cobalt text-[#141414]' : 'glass-control text-[#D2D2D2] hover:text-[#FFFFFF]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search
              className="w-3.5 h-3.5 text-[#B3B3B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={listQuery}
              onChange={(e) => setListQuery(e.target.value)}
              placeholder="Filter overrides..."
              className="w-full pl-9 pr-3 py-2 rounded-xl glass-control focus:border-[#FFFFFF] focus:outline-none text-xs text-[#FFFFFF] placeholder:text-[#808080]"
            />
          </div>
        </div>

        {filteredOverrides.length === 0 ? (
          <div className="glass-surface rounded-2xl p-10 text-center space-y-2">
            <Server className="w-7 h-7 text-[#FFFFFF] mx-auto" aria-hidden="true" />
            <p className="font-display text-lg font-semibold text-[#FFFFFF]">
              {overrides.length === 0
                ? 'No backup player overrides yet'
                : 'No overrides match your filter'}
            </p>
            <p className="text-sm text-[#B3B3B3]">
              Search above or use the quick toggle inside Stream Reports to route a broken movie, full season, or episode to CodeSpecters.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredOverrides.map((item) => {
              const poster = getTmdbPosterUrl(item.posterPath, 'w185');
              const isBusy = busyId === item.id;
              const confirmingDelete = confirmDeleteId === item.id;

              return (
                <article
                  key={item.id}
                  className="glass-surface rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-11 h-16 rounded-lg overflow-hidden bg-[#141414] shrink-0">
                      {poster ? (
                        <img
                          src={poster}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-[#808080]">
                          {item.mediaType.toUpperCase()}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold text-[#FFFFFF] truncate">
                          {item.title}
                        </span>
                        {item.mediaType === 'tv' && (
                          <span className="px-2 py-0.5 rounded-md bg-[#FFFFFF]/10 text-[11px] font-mono text-[#FFFFFF]">
                            {item.episodeNumber === 0
                              ? `S${String(item.seasonNumber).padStart(2, '0')} · Full Season`
                              : `S${String(item.seasonNumber).padStart(2, '0')}E${String(item.episodeNumber).padStart(2, '0')}`}
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full ${
                            item.enabled
                              ? 'bg-[#FFFFFF]/15 border border-[#FFFFFF]/45 text-[#FFFFFF]'
                              : 'bg-[#FFFFFF]/5 border border-[#FFFFFF]/10 text-[#B3B3B3]'
                          }`}
                        >
                          {item.enabled ? 'Backup ON' : 'CineSRC'}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-[#B3B3B3]">
                        {item.mediaType === 'tv'
                          ? item.episodeNumber === 0
                            ? 'TV Season'
                            : 'TV Episode'
                          : 'Movie'}{' '}
                        · TMDB {item.tmdbId}
                        {item.updatedAtMs > 0 ? ` · Updated ${formatDate(item.updatedAtMs)}` : ''}
                      </p>
                      {editingNoteId === item.id ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="text"
                            maxLength={240}
                            value={editingNoteText}
                            onChange={(e) => setEditingNoteText(e.target.value)}
                            placeholder="Admin note..."
                            className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg glass-control focus:border-[#FFFFFF] focus:outline-none text-xs text-[#FFFFFF] placeholder:text-[#808080]"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleSaveOverrideNote(item)}
                            className="px-3 py-1.5 rounded-lg glass-gold text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-55"
                          >
                            <Save className="w-3 h-3" aria-hidden="true" />
                            <span>{isBusy ? 'Saving...' : 'Save'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="px-2.5 py-1.5 rounded-lg glass-control text-xs text-[#D2D2D2] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        item.note && (
                          <p className="text-xs text-[#D2D2D2] truncate">{item.note}</p>
                        )
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setEditingNoteId(item.id);
                        setEditingNoteText(item.note || '');
                      }}
                      className="px-2.5 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] inline-flex items-center gap-1 cursor-pointer disabled:opacity-55"
                      title="Edit note"
                    >
                      <Pencil className="w-3 h-3" aria-hidden="true" />
                      <span>Edit Note</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleOverride(item)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-55 ${
                        item.enabled
                          ? 'glass-gold text-[#141414]'
                          : 'glass-control text-[#FFFFFF] hover:border-[#FFFFFF]'
                      }`}
                    >
                      {item.enabled ? 'Backup ON' : 'Turn Backup ON'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onWatchCatalog(
                          item.mediaType,
                          item.tmdbId,
                          item.mediaType === 'tv' ? item.seasonNumber : undefined,
                          item.mediaType === 'tv'
                            ? item.episodeNumber >= 1
                              ? item.episodeNumber
                              : 1
                            : undefined
                        )
                      }
                      className="px-3 py-1.5 rounded-lg glass-cobalt text-[#141414] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>Test Stream</span>
                    </button>

                    {confirmingDelete ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteOverride(item)}
                          className="px-3 py-1.5 rounded-lg bg-[#E61E2A] text-[#141414] text-xs font-bold cursor-pointer disabled:opacity-55"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 rounded-lg glass-control text-xs text-[#D2D2D2] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="p-1.5 rounded-lg glass-control hover:!border-[#E61E2A]/70 text-[#B3B3B3] hover:text-[#FCA5A5] cursor-pointer disabled:opacity-55"
                        aria-label={`Delete override for ${item.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
