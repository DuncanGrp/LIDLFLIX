import { useMemo } from 'react';
import { AlertTriangle, ArrowLeft, Film, Tv } from 'lucide-react';
import { CommentsSection } from '../components/CommentsSection';
import { useAdmin } from '../context/AdminContext';
import { getTmdbBackdropUrl, getTmdbPosterUrl } from '../services/tmdb';

interface CustomWatchPageProps {
  customId: string;
  onBack: () => void;
}

function getSafeHttpsUrl(raw?: string): string {
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

export function CustomWatchPage({ customId, onBack }: CustomWatchPageProps) {
  const { customCatalogLoaded, getCustomItemById } = useAdmin();
  const item = getCustomItemById(customId);

  const safeStreamUrl = useMemo(
    () => getSafeHttpsUrl(item?.streamUrl),
    [item?.streamUrl]
  );

  const isDirectVideo = useMemo(() => {
    if (!safeStreamUrl) return false;
    try {
      const parsed = new URL(safeStreamUrl);
      return /\.(mp4|webm|m4v|ogg)(\?|$)/i.test(parsed.pathname);
    } catch {
      return false;
    }
  }, [safeStreamUrl]);

  if (!customCatalogLoaded) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-10">
        <div className="aspect-video rounded-2xl bg-[#0F1420] animate-pulse" />
      </div>
    );
  }

  if (!item || !safeStreamUrl) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center space-y-4">
        <div className="bg-[#0F1420] border border-[#E60A14]/40 rounded-2xl p-8 space-y-4">
          <AlertTriangle className="w-10 h-10 text-[#E60A14] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-white">Stream Unavailable</h1>
          <p className="text-sm text-[#CBD5E1]">
            This custom title could not be found or its stream link is unavailable.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="px-5 py-2.5 rounded-lg bg-[#FFF000] text-[#07090F] text-sm font-bold cursor-pointer"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const poster = getTmdbBackdropUrl(item.backdropUrl || item.posterUrl, 'w1280') ||
    getTmdbPosterUrl(item.posterUrl, 'w780');

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-6 pb-20 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-lg bg-[#0F1420] border border-white/15 hover:border-[#0050AA] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#FFF000]" />
          <span>Back to Browse</span>
        </button>
      </div>

      <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-white/15 shadow-2xl">
        {isDirectVideo ? (
          <video
            src={safeStreamUrl}
            poster={poster || undefined}
            controls
            playsInline
            className="w-full h-full bg-black"
          />
        ) : (
          <iframe
            src={safeStreamUrl}
            title={`LIDLFLIX Player — ${item.title}`}
            className="w-full h-full border-0"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        )}
      </div>

      <section className="bg-[#0F1420] border border-white/10 rounded-2xl p-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#94A3B8] tabular-nums">
          <span className="inline-flex items-center gap-1 text-[#FFF000] font-semibold">
            {item.mediaType === 'tv' ? (
              <Tv className="w-3.5 h-3.5" />
            ) : (
              <Film className="w-3.5 h-3.5" />
            )}
            <span>{item.mediaType === 'tv' ? 'TV Show' : 'Movie'}</span>
          </span>
          {item.year && (
            <>
              <span aria-hidden="true">·</span>
              <span>{item.year}</span>
            </>
          )}
          {item.genre && (
            <>
              <span aria-hidden="true">·</span>
              <span>{item.genre}</span>
            </>
          )}
          {item.voteAverage > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>★ {item.voteAverage.toFixed(1)}</span>
            </>
          )}
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">{item.title}</h1>

        {item.overview && (
          <p className="text-sm sm:text-[15px] text-[#CBD5E1] leading-relaxed max-w-4xl">
            {item.overview}
          </p>
        )}
      </section>

      <CommentsSection
        targetKey={item.id.startsWith('custom_') ? item.id : `custom_${item.id}`}
        title={item.title}
        mediaType={item.mediaType}
      />
    </div>
  );
}
