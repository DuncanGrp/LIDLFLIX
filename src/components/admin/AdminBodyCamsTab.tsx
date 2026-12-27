import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useBodyCams } from '../../context/BodyCamsContext';
import {
  deleteBodyCamChannelInFirestore,
  deleteBodyCamOverrideInFirestore,
  saveBodyCamChannelInFirestore,
  saveBodyCamOverrideInFirestore,
} from '../../services/firebaseBodyCams';
import {
  BODYCAM_INCIDENT_TYPES,
  DEFAULT_BODYCAM_CHANNELS,
  DEFAULT_UK_BODYCAM_CHANNELS,
  YOUTUBE_CHANNEL_ID_REGEX,
  resolveBodyCamChannelRegion,
  type BodyCamChannel,
  type BodyCamIncidentType,
  type BodyCamVideo,
} from '../../types/bodycam';

export function AdminBodyCamsTab() {
  const {
    channels,
    hasSavedChannels,
    allVideos,
    overrides,
    loading,
    refreshing,
    error,
    refreshFeed,
  } = useBodyCams();

  const [newChannelId, setNewChannelId] = useState('');
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelHandle, setNewChannelHandle] = useState('');
  const [newChannelDiscretion, setNewChannelDiscretion] = useState(false);

  const [busyId, setBusyId] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [actionError, setActionError] = useState('');

  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [editDiscretion, setEditDiscretion] = useState(false);
  const [editReason, setEditReason] = useState('');
  const [editAgency, setEditAgency] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editIncidentType, setEditIncidentType] = useState<BodyCamIncidentType | ''>('');
  const [editHidden, setEditHidden] = useState(false);
  const [videoSearch, setVideoSearch] = useState('');

  const filteredVideos = useMemo(() => {
    const q = videoSearch.trim().toLowerCase();
    if (!q) return allVideos.slice(0, 40);
    return allVideos
      .filter((v) =>
        `${v.title} ${v.channelName} ${v.agency} ${v.city} ${v.incidentType}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 40);
  }, [allVideos, videoSearch]);

  const showNotice = (msg: string) => {
    setStatusMsg(msg);
    setActionError('');
  };

  const missingBuiltInUkChannels = useMemo(() => {
    const existingIds = new Set(channels.map((c) => c.id));
    return DEFAULT_UK_BODYCAM_CHANNELS.filter((ch) => !existingIds.has(ch.id));
  }, [channels]);

  const handleSeedDefaults = async () => {
    setBusyId('seed');
    setActionError('');
    try {
      for (const ch of DEFAULT_BODYCAM_CHANNELS) {
        await saveBodyCamChannelInFirestore({
          id: ch.id,
          name: ch.name,
          handle: ch.handle,
          enabled: ch.enabled,
          defaultDiscretion: ch.defaultDiscretion,
        });
      }
      showNotice(
        `Saved all ${DEFAULT_BODYCAM_CHANNELS.length} built-in US & UK channels so you can customize them.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save default channels.');
    } finally {
      setBusyId('');
    }
  };

  const handleSaveAllChannels = async () => {
    setBusyId('save-all-channels');
    setActionError('');
    try {
      const listToSave = hasSavedChannels ? channels : DEFAULT_BODYCAM_CHANNELS;
      for (const ch of listToSave) {
        await saveBodyCamChannelInFirestore({
          id: ch.id,
          name: ch.name,
          handle: ch.handle,
          enabled: ch.enabled,
          defaultDiscretion: ch.defaultDiscretion,
        });
      }
      showNotice(`Saved all ${listToSave.length} Body Cam channels.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save channels.');
    } finally {
      setBusyId('');
    }
  };

  const handleAddBuiltInUkChannels = async () => {
    setBusyId('seed-uk');
    setActionError('');
    try {
      for (const ch of missingBuiltInUkChannels) {
        await saveBodyCamChannelInFirestore({
          id: ch.id,
          name: ch.name,
          handle: ch.handle,
          enabled: ch.enabled,
          defaultDiscretion: ch.defaultDiscretion,
        });
      }
      showNotice(
        `Added ${missingBuiltInUkChannels.length} UK police show ${
          missingBuiltInUkChannels.length === 1 ? 'channel' : 'channels'
        } to your feed.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not add UK channels.');
    } finally {
      setBusyId('');
    }
  };

  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = newChannelId.trim();
    if (!YOUTUBE_CHANNEL_ID_REGEX.test(cleanId)) {
      setActionError('YouTube Channel ID must start with "UC" and be 24 characters long.');
      return;
    }
    if (!newChannelName.trim()) {
      setActionError('Please enter a channel name.');
      return;
    }

    setBusyId('add-channel');
    setActionError('');
    try {
      // Persist defaults first so adding a custom channel doesn't hide the built-in ones
      if (!hasSavedChannels) {
        for (const ch of DEFAULT_BODYCAM_CHANNELS) {
          await saveBodyCamChannelInFirestore({
            id: ch.id,
            name: ch.name,
            handle: ch.handle,
            enabled: ch.enabled,
            defaultDiscretion: ch.defaultDiscretion,
          });
        }
      }
      await saveBodyCamChannelInFirestore({
        id: cleanId,
        name: newChannelName.trim(),
        handle: newChannelHandle.trim(),
        enabled: true,
        defaultDiscretion: newChannelDiscretion,
      });
      setNewChannelId('');
      setNewChannelName('');
      setNewChannelHandle('');
      setNewChannelDiscretion(false);
      showNotice(`Added ${newChannelName.trim()} to the Body Cams feed.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not add channel.');
    } finally {
      setBusyId('');
    }
  };

  const handleToggleChannel = async (
    ch: BodyCamChannel,
    field: 'enabled' | 'defaultDiscretion'
  ) => {
    setBusyId(ch.id);
    setActionError('');
    try {
      if (!hasSavedChannels) {
        for (const def of DEFAULT_BODYCAM_CHANNELS) {
          await saveBodyCamChannelInFirestore({
            id: def.id,
            name: def.name,
            handle: def.handle,
            enabled: def.id === ch.id && field === 'enabled' ? !def.enabled : def.enabled,
            defaultDiscretion:
              def.id === ch.id && field === 'defaultDiscretion'
                ? !def.defaultDiscretion
                : def.defaultDiscretion,
          });
        }
      } else {
        await saveBodyCamChannelInFirestore({
          id: ch.id,
          name: ch.name,
          handle: ch.handle,
          enabled: field === 'enabled' ? !ch.enabled : ch.enabled,
          defaultDiscretion:
            field === 'defaultDiscretion' ? !ch.defaultDiscretion : ch.defaultDiscretion,
        });
      }
      showNotice(`Updated ${ch.name}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update channel.');
    } finally {
      setBusyId('');
    }
  };

  const handleDeleteChannel = async (ch: BodyCamChannel) => {
    setBusyId(ch.id);
    setActionError('');
    try {
      await deleteBodyCamChannelInFirestore(ch.id);
      showNotice(`Removed ${ch.name}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not remove channel.');
    } finally {
      setBusyId('');
    }
  };

  const openVideoEditor = (video: BodyCamVideo) => {
    const existing = overrides[video.videoId];
    setEditingVideoId(video.videoId);
    setEditDiscretion(existing ? existing.discretionRequired : video.discretionRequired);
    setEditReason(existing ? existing.discretionReason : video.discretionReason);
    setEditAgency(existing?.agency || video.agency);
    setEditCity(existing?.city || video.city);
    setEditIncidentType(existing?.incidentType || video.incidentType);
    setEditHidden(Boolean(existing?.hidden ?? video.hidden));
    setActionError('');
  };

  const handleSaveOverride = async (videoId: string) => {
    setBusyId(videoId);
    setActionError('');
    try {
      await saveBodyCamOverrideInFirestore({
        videoId,
        discretionRequired: editDiscretion,
        discretionReason: editReason,
        agency: editAgency,
        city: editCity,
        incidentType: editIncidentType,
        hidden: editHidden,
      });
      setEditingVideoId(null);
      showNotice('Saved video override.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save override.');
    } finally {
      setBusyId('');
    }
  };

  const handleQuickDiscretionToggle = async (video: BodyCamVideo) => {
    setBusyId(video.videoId);
    setActionError('');
    try {
      const nextDiscretion = !video.discretionRequired;
      const existing = overrides[video.videoId];
      await saveBodyCamOverrideInFirestore({
        videoId: video.videoId,
        discretionRequired: nextDiscretion,
        discretionReason: nextDiscretion
          ? existing?.discretionReason ||
            video.discretionReason ||
            'Viewer discretion is advised before playing this footage.'
          : '',
        agency: existing?.agency || '',
        city: existing?.city || '',
        incidentType: existing?.incidentType || '',
        hidden: Boolean(existing?.hidden ?? video.hidden),
      });
      showNotice(
        nextDiscretion
          ? 'Turned ON viewer discretion warning for that clip.'
          : 'Turned OFF viewer discretion warning for that clip.'
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update warning flag.');
    } finally {
      setBusyId('');
    }
  };

  const handleResetOverride = async (videoId: string) => {
    setBusyId(videoId);
    setActionError('');
    try {
      await deleteBodyCamOverrideInFirestore(videoId);
      setEditingVideoId(null);
      showNotice('Cleared custom override; reverted to auto-detected metadata.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not clear override.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-[#FFFFFF] flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#FFFFFF]" aria-hidden="true" />
            <span>Police Body Cams</span>
          </h2>
          <p className="text-xs text-[#B3B3B3]">
            Manage public YouTube channel feeds and per-video viewer discretion warnings, agency tags, city labels, or visibility.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshFeed(true)}
          disabled={loading || refreshing}
          className="px-4 py-2 rounded-xl glass-control hover:!border-[#FFFFFF] text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-[#FFFFFF] ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{refreshing ? 'Refreshing...' : 'Refresh Feeds Now'}</span>
        </button>
      </div>

      {statusMsg && (
        <div className="glass-control !border-[#34D399]/40 rounded-xl px-4 py-2.5 text-xs text-[#6EE7B7]">
          {statusMsg}
        </div>
      )}
      {(actionError || error) && (
        <div
          role="alert"
          className="glass-control !border-[#E61E2A]/40 rounded-xl px-4 py-2.5 text-xs text-[#FCA5A5]"
        >
          {actionError || error}
        </div>
      )}

      {/* Channel Management */}
      <div className="glass-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#FFFFFF]">YouTube Feed Channels</h3>
            <p className="text-xs text-[#B3B3B3]">
              {hasSavedChannels
                ? 'Custom channel list stored in Firestore.'
                : `Currently using the ${DEFAULT_BODYCAM_CHANNELS.length} built-in US & UK public channels. Save or add one to customize.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasSavedChannels && missingBuiltInUkChannels.length > 0 && (
              <button
                type="button"
                disabled={busyId === 'seed-uk'}
                onClick={() => void handleAddBuiltInUkChannels()}
                className="px-3 py-1.5 rounded-xl glass-gold text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {busyId === 'seed-uk'
                  ? 'Adding UK Channels...'
                  : `Add ${missingBuiltInUkChannels.length} UK Channels`}
              </button>
            )}
            {!hasSavedChannels && (
              <button
                type="button"
                disabled={busyId === 'seed'}
                onClick={() => void handleSeedDefaults()}
                className="px-3 py-1.5 rounded-xl glass-control text-xs font-semibold text-[#FFFFFF] cursor-pointer disabled:opacity-50"
              >
                Save Defaults to Edit
              </button>
            )}
            <button
              type="button"
              disabled={busyId === 'save-all-channels'}
              onClick={() => void handleSaveAllChannels()}
              className="px-3.5 py-1.5 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{busyId === 'save-all-channels' ? 'Saving...' : 'Save All Channels'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {channels.map((ch) => (
            <div
              key={ch.id}
              className="rounded-xl border border-[#FFFFFF]/10 bg-[#FFFFFF]/[0.03] p-3.5 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#FFFFFF] truncate">
                    {ch.name}{' '}
                    <span className="font-mono text-[11px] font-medium text-[#B3B3B3]">
                      · {resolveBodyCamChannelRegion(ch)}
                    </span>
                  </p>
                  <p className="text-[11px] font-mono text-[#B3B3B3] truncate">
                    {ch.handle || ch.id}
                  </p>
                </div>
                {hasSavedChannels && (
                  <button
                    type="button"
                    disabled={busyId === ch.id}
                    onClick={() => void handleDeleteChannel(ch)}
                    aria-label={`Remove ${ch.name}`}
                    className="w-8 h-8 rounded-lg glass-control text-[#FCA5A5] hover:text-[#FFFFFF] hover:!border-[#E61E2A] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === ch.id}
                  onClick={() => void handleToggleChannel(ch, 'enabled')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    ch.enabled
                      ? 'glass-cobalt text-[#141414]'
                      : 'glass-control text-[#B3B3B3] hover:text-[#FFFFFF]'
                  }`}
                >
                  {ch.enabled ? 'Feed Active' : 'Feed Paused'}
                </button>
                <button
                  type="button"
                  disabled={busyId === ch.id}
                  onClick={() => void handleToggleChannel(ch, 'defaultDiscretion')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    ch.defaultDiscretion
                      ? 'bg-[#F59E0B]/20 border border-[#F59E0B]/50 text-[#FDE68A]'
                      : 'glass-control text-[#B3B3B3] hover:text-[#FFFFFF]'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                  <span>
                    {ch.defaultDiscretion ? 'Auto-Warn All Clips' : 'Keyword Warnings Only'}
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Add Channel Form */}
        <form
          onSubmit={(e) => void handleAddChannel(e)}
          className="border-t border-[#FFFFFF]/10 pt-4 space-y-3"
        >
          <p className="text-xs font-semibold text-[#FFFFFF]">Add Another Public YouTube Channel</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={newChannelId}
              onChange={(e) => setNewChannelId(e.target.value)}
              placeholder="Channel ID (UC...)"
              className="px-3 py-2 rounded-xl glass-control focus:!border-[#FFFFFF] focus:outline-none text-xs font-mono text-[#FFFFFF] placeholder:text-[#808080]"
            />
            <input
              type="text"
              value={newChannelName}
              onChange={(e) => setNewChannelName(e.target.value)}
              placeholder="Display Name"
              className="px-3 py-2 rounded-xl glass-control focus:!border-[#FFFFFF] focus:outline-none text-xs text-[#FFFFFF] placeholder:text-[#808080]"
            />
            <input
              type="text"
              value={newChannelHandle}
              onChange={(e) => setNewChannelHandle(e.target.value)}
              placeholder="@handle (optional)"
              className="px-3 py-2 rounded-xl glass-control focus:!border-[#FFFFFF] focus:outline-none text-xs text-[#FFFFFF] placeholder:text-[#808080]"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#D2D2D2] cursor-pointer">
              <input
                type="checkbox"
                checked={newChannelDiscretion}
                onChange={(e) => setNewChannelDiscretion(e.target.checked)}
                className="rounded accent-[#FFFFFF]"
              />
              <span>Warn before all videos from this channel</span>
            </label>
            <button
              type="submit"
              disabled={busyId === 'add-channel'}
              className="px-4 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{busyId === 'add-channel' ? 'Saving...' : 'Save Channel'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Per-Video Warning & Metadata Overrides */}
      <div className="glass-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#FFFFFF]">
              Per-Video Warnings &amp; Tags
            </h3>
            <p className="text-xs text-[#B3B3B3]">
              Toggle viewer discretion warnings or fix auto-detected agency, city, and incident type for individual clips.
            </p>
          </div>
          <input
            type="text"
            value={videoSearch}
            onChange={(e) => setVideoSearch(e.target.value)}
            placeholder="Filter fetched clips..."
            aria-label="Filter body cam videos in admin"
            className="w-full sm:w-64 px-3 py-2 rounded-xl glass-control focus:!border-[#FFFFFF] focus:outline-none text-xs text-[#FFFFFF] placeholder:text-[#808080]"
          />
        </div>

        {filteredVideos.length === 0 ? (
          <p className="text-xs text-[#B3B3B3] py-4 text-center">
            No body cam clips loaded yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {filteredVideos.map((video) => {
              const isEditing = editingVideoId === video.videoId;
              return (
                <div
                  key={video.videoId}
                  className={`rounded-xl border p-3 space-y-3 ${
                    video.hidden
                      ? 'border-[#E61E2A]/35 bg-[#E61E2A]/[0.05]'
                      : 'border-[#FFFFFF]/10 bg-[#FFFFFF]/[0.03]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={video.thumbnailUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-20 aspect-video rounded-lg object-cover shrink-0 bg-black/40"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs sm:text-sm font-semibold text-[#FFFFFF] line-clamp-1">
                          {video.title}
                        </p>
                        <p className="text-[11px] text-[#B3B3B3] tabular-nums truncate">
                          {video.region || 'US'} · {video.channelName} · {video.agency} · {video.city} · {video.incidentType}
                          {video.hidden ? ' · Hidden' : ''}
                          {video.hasOverride ? ' · Custom' : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === video.videoId}
                        onClick={() => void handleQuickDiscretionToggle(video)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                          video.discretionRequired
                            ? 'bg-[#F59E0B]/20 border border-[#F59E0B]/50 text-[#FDE68A]'
                            : 'glass-control text-[#D2D2D2] hover:text-[#FFFFFF]'
                        }`}
                      >
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        <span>{video.discretionRequired ? 'Warning ON' : 'Warning OFF'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          isEditing ? setEditingVideoId(null) : openVideoEditor(video)
                        }
                        className="px-2.5 py-1.5 rounded-lg glass-control hover:!border-[#FFFFFF] text-[11px] font-semibold text-[#FFFFFF] cursor-pointer whitespace-nowrap"
                      >
                        {isEditing ? 'Close' : 'Edit Tags'}
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="border-t border-[#FFFFFF]/10 pt-3 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={editAgency}
                          onChange={(e) => setEditAgency(e.target.value)}
                          placeholder="Agency / Department"
                          className="px-3 py-2 rounded-xl glass-control focus:!border-[#FFFFFF] focus:outline-none text-xs text-[#FFFFFF] placeholder:text-[#808080]"
                        />
                        <input
                          type="text"
                          value={editCity}
                          onChange={(e) => setEditCity(e.target.value)}
                          placeholder="City, ST"
                          className="px-3 py-2 rounded-xl glass-control focus:!border-[#FFFFFF] focus:outline-none text-xs text-[#FFFFFF] placeholder:text-[#808080]"
                        />
                        <select
                          value={editIncidentType}
                          onChange={(e) =>
                            setEditIncidentType(e.target.value as BodyCamIncidentType | '')
                          }
                          className="px-3 py-2 rounded-xl glass-control focus:!border-[#FFFFFF] focus:outline-none text-xs text-[#FFFFFF] cursor-pointer"
                        >
                          <option value="">Auto Incident Type</option>
                          {BODYCAM_INCIDENT_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>

                      <input
                        type="text"
                        maxLength={160}
                        value={editReason}
                        onChange={(e) => setEditReason(e.target.value)}
                        placeholder="Custom viewer discretion notice (optional)"
                        className="w-full px-3 py-2 rounded-xl glass-control focus:!border-[#FFFFFF] focus:outline-none text-xs text-[#FFFFFF] placeholder:text-[#808080]"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-4 text-xs text-[#D2D2D2]">
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editDiscretion}
                              onChange={(e) => setEditDiscretion(e.target.checked)}
                              className="rounded accent-[#FFFFFF]"
                            />
                            <span>Require Discretion Warning</span>
                          </label>
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editHidden}
                              onChange={(e) => setEditHidden(e.target.checked)}
                              className="rounded accent-[#E61E2A]"
                            />
                            <span className="inline-flex items-center gap-1">
                              {editHidden ? (
                                <EyeOff className="w-3.5 h-3.5 text-[#FCA5A5]" />
                              ) : (
                                <Eye className="w-3.5 h-3.5 text-[#B3B3B3]" />
                              )}
                              <span>Hide from Site</span>
                            </span>
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          {video.hasOverride && (
                            <button
                              type="button"
                              disabled={busyId === video.videoId}
                              onClick={() => void handleResetOverride(video.videoId)}
                              className="px-3 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" aria-hidden="true" />
                              <span>Reset</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === video.videoId}
                            onClick={() => void handleSaveOverride(video.videoId)}
                            className="px-3.5 py-1.5 rounded-lg glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Save className="w-3 h-3" aria-hidden="true" />
                            <span>Save Override</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
