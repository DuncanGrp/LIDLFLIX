import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Play,
  ShieldAlert,
} from 'lucide-react';
import { BodyCamCard, formatBodyCamDate } from '../components/BodyCamCard';
import { PreRollIntroPlayer } from '../components/PreRollIntroPlayer';
import { useBodyCams } from '../context/BodyCamsContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { YOUTUBE_VIDEO_ID_REGEX } from '../types/bodycam';
import { sanitizeIntroVideoUrlOrEmpty } from '../utils/introVideo';

interface BodyCamWatchPageProps {
  videoId: string;
  onBack: () => void;
  onSelectVideo: (videoId: string) => void;
}

export function BodyCamWatchPage({
  videoId,
  onBack,
  onSelectVideo,
}: BodyCamWatchPageProps) {
  const { videos, loading, getVideoById } = useBodyCams();
  const { siteConfig } = useSiteConfig();

  const isValidVideoId = YOUTUBE_VIDEO_ID_REGEX.test(videoId);
  const video = getVideoById(videoId);

  const [acknowledgedVideoId, setAcknowledgedVideoId] = useState<string>('');
  const [completedPreRollKey, setCompletedPreRollKey] = useState<string>('');
  const [descExpanded, setDescExpanded] = useState(false);

  useEffect(() => {
    setDescExpanded(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [videoId]);

  const needsWarning = Boolean(
    video?.discretionRequired && acknowledgedVideoId !== videoId
  );

  const safePreRollUrl = useMemo(
    () =>
      siteConfig.introEnabled
        ? sanitizeIntroVideoUrlOrEmpty(siteConfig.introVideoUrl, 500)
        : '',
    [siteConfig.introEnabled, siteConfig.introVideoUrl]
  );

  const preRollKey = `bodycam_${videoId}`;
  const showPreRoll = Boolean(
    isValidVideoId &&
      !needsWarning &&
      safePreRollUrl &&
      completedPreRollKey !== preRollKey
  );

  const handlePreRollComplete = useCallback(() => {
    setCompletedPreRollKey(preRollKey);
  }, [preRollKey]);

  const relatedVideos = useMemo(() => {
    if (!video) return videos.filter((v) => v.videoId !== videoId).slice(0, 4);
    const sameRegion = videos.filter(
      (v) =>
        v.videoId !== video.videoId &&
        !v.hidden &&
        (v.region || 'US') === (video.region || 'US')
    );
    const sameAgencyOrType = sameRegion.filter(
      (v) =>
        (v.agency !== 'Unspecified Agency' && v.agency === video.agency) ||
        v.incidentType === video.incidentType ||
        v.channelId === video.channelId
    );
    const seen = new Set(sameAgencyOrType.map((v) => v.videoId));
    const filler = [...sameRegion, ...videos].filter(
      (v) => v.videoId !== video.videoId && !seen.has(v.videoId)
    );
    const uniqueFiller: typeof videos = [];
    for (const v of filler) {
      if (!seen.has(v.videoId)) {
        seen.add(v.videoId);
        uniqueFiller.push(v);
      }
    }
    return [...sameAgencyOrType, ...uniqueFiller].slice(0, 4);
  }, [video, videos, videoId]);

  const embedUrl = useMemo(() => {
    if (!isValidVideoId) return '';
    const params = new URLSearchParams({
      rel: '0',
      modestbranding: '1',
      playsinline: '1',
      autoplay: acknowledgedVideoId === videoId || completedPreRollKey === preRollKey ? '1' : '0',
    });
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`;
  }, [isValidVideoId, videoId, acknowledgedVideoId, completedPreRollKey, preRollKey]);

  const watchExternalUrl = isValidVideoId
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
    : '';

  if (!isValidVideoId) {
    return (
      <div className="glass-surface rounded-2xl p-10 text-center space-y-4">
        <ShieldAlert className="w-8 h-8 text-[#FCA5A5] mx-auto" aria-hidden="true" />
        <h1 className="font-display text-xl font-bold text-white">Invalid Video Link</h1>
        <p className="text-sm text-[#94A3B8]">
          That body camera link doesn&apos;t look valid. Return to the library to pick a video.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl glass-gold text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Body Cams</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2 rounded-xl glass-control hover:!border-[#FFF000] text-xs font-semibold text-white inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
          <span>Back to Body Cams</span>
        </button>

        {watchExternalUrl && (
          <a
            href={watchExternalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl glass-control hover:!border-white/40 text-xs font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Open on YouTube</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        )}
      </div>

      {/* Theater Video Frame */}
      <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black/95 border border-white/20 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)]">
        {needsWarning && video ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-5 sm:p-8">
            {video.thumbnailUrl && (
              <img
                src={video.thumbnailUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-40"
              />
            )}
            <div className="absolute inset-0 bg-[#05070E]/82 backdrop-blur-xl" aria-hidden="true" />

            <div className="relative z-10 max-w-lg w-full glass-elevated rounded-2xl p-6 sm:p-7 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6 text-[#FDE68A]" aria-hidden="true" />
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-mono text-[#FDE68A] tracking-wide">
                  Viewer Discretion Advised
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white [text-wrap:balance]">
                  Sensitive Footage Notice
                </h2>
                <p className="text-sm text-[#CBD5E1] leading-relaxed">
                  {video.discretionReason ||
                    'This police body camera video may contain intense situations, strong language, or graphic law enforcement footage.'}
                </p>
              </div>

              <p className="text-xs text-[#94A3B8] tabular-nums">
                <span className="font-mono text-[#CBD5E1]">{video.region || 'US'}</span>
                <span aria-hidden="true"> · </span>
                <span>{video.agency}</span>
                <span aria-hidden="true"> · </span>
                <span>{video.incidentType}</span>
                {video.city !== 'United States' && video.city !== 'United Kingdom' && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span>{video.city}</span>
                  </>
                )}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onBack}
                  className="px-4 py-2.5 rounded-xl glass-control text-xs sm:text-sm font-semibold text-white whitespace-nowrap cursor-pointer"
                >
                  Go Back
                </button>
                <button
                  type="button"
                  onClick={() => setAcknowledgedVideoId(videoId)}
                  className="px-5 py-2.5 rounded-xl glass-gold text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Continue to Video</span>
                </button>
              </div>
            </div>
          </div>
        ) : showPreRoll ? (
          <PreRollIntroPlayer
            key={preRollKey}
            src={safePreRollUrl}
            skipAfterSeconds={siteConfig.introSkipAfterSeconds ?? 5}
            onComplete={handlePreRollComplete}
          />
        ) : (
          <iframe
            key={videoId}
            src={embedUrl}
            title={video?.title || 'Police Body Cam Video'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="w-full h-full border-0"
          />
        )}
      </div>

      {/* Metadata Panel */}
      <section className="glass-surface rounded-2xl p-5 sm:p-6 space-y-4">
        {loading && !video ? (
          <div className="space-y-2.5">
            <div className="h-6 w-2/3 rounded bg-white/5 animate-pulse" />
            <div className="h-4 w-1/3 rounded bg-white/5 animate-pulse" />
          </div>
        ) : video ? (
          <>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#94A3B8] tabular-nums">
                <span className="text-[#FFF000] font-semibold">{video.channelName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#CBD5E1]">{video.region || 'US'}</span>
                <span aria-hidden="true">·</span>
                <span>{video.agency}</span>
                <span aria-hidden="true">·</span>
                <span>{video.city}</span>
                <span aria-hidden="true">·</span>
                <span>{video.incidentType}</span>
                {video.publishedAtMs > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{formatBodyCamDate(video.publishedAtMs)}</span>
                  </>
                )}
                {video.discretionRequired && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#FDE68A]">
                      <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                      <span>Viewer Discretion</span>
                    </span>
                  </>
                )}
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                {video.title}
              </h1>
            </div>

            {video.description && (
              <div className="space-y-2 border-t border-white/10 pt-3">
                <p
                  className={`text-sm text-[#CBD5E1] leading-relaxed whitespace-pre-line max-w-4xl ${
                    descExpanded ? '' : 'line-clamp-3'
                  }`}
                >
                  {video.description}
                </p>
                {video.description.length > 220 && (
                  <button
                    type="button"
                    onClick={() => setDescExpanded((prev) => !prev)}
                    className="text-xs font-semibold text-[#FFF000] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    {descExpanded ? (
                      <>
                        <span>Show Less</span>
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        <span>Read More</span>
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            <p className="text-xs text-[#94A3B8] border-t border-white/10 pt-3">
              Playback blocked by the video owner?{' '}
              <a
                href={watchExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#FFF000] hover:underline font-medium"
              >
                Watch directly on YouTube
              </a>
              .
            </p>
          </>
        ) : (
          <div className="space-y-2">
            <h1 className="font-display text-xl font-bold text-white">Police Body Cam Video</h1>
            <p className="text-xs text-[#94A3B8]">
              This video isn&apos;t in the current feed snapshot, but playback is available directly from YouTube above.
            </p>
          </div>
        )}
      </section>

      {/* Related Body Cams */}
      {relatedVideos.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg sm:text-xl font-bold text-white">
            Related Body Cams
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {relatedVideos.map((rel, idx) => (
              <BodyCamCard
                key={rel.videoId}
                video={rel}
                index={idx}
                onSelect={onSelectVideo}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
