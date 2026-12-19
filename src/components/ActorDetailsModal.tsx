import { useEffect, useMemo, useState } from 'react';
import { Film, Play, Tv, User as UserIcon, X } from 'lucide-react';
import {
  getMediaTitle,
  getMediaYear,
  getPersonDetails,
  getTmdbPosterUrl,
  getTmdbProfileUrl,
  inferMediaKind,
} from '../services/tmdb';
import {
  MediaKind,
  TmdbCastMember,
  TmdbMediaSummary,
  TmdbPersonDetails,
} from '../types/tmdb';

interface ActorDetailsModalProps {
  actor: TmdbCastMember | null;
  excludeMediaKey?: string;
  onClose: () => void;
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onWatch?: (mediaType: MediaKind, tmdbId: number) => void;
}

type ActorCredit = TmdbMediaSummary & {
  character?: string;
  job?: string;
  order?: number;
  episode_count?: number;
};

type CreditFilter = 'all' | 'movie' | 'tv';

const TALK_OR_NEWS_GENRE_IDS = new Set([10763, 10767]);
const SELF_ROLE_PATTERN = /^(self|himself|herself|themselves|archive footage|guest|host|presenter|narrator)\b/i;

function formatBirthday(birthday: string | null | undefined): string {
  if (!birthday) return '';
  const parsed = new Date(`${birthday}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return birthday;
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function calculateAge(birthday: string | null | undefined): number | null {
  if (!birthday) return null;
  const parsed = new Date(`${birthday}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const monthDiff = today.getMonth() - parsed.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return age >= 0 && age < 130 ? age : null;
}

function isTalkOrSelfCredit(credit: ActorCredit): boolean {
  if (credit.genre_ids?.some((id) => TALK_OR_NEWS_GENRE_IDS.has(id))) {
    return true;
  }
  const char = (credit.character || '').trim();
  if (char && SELF_ROLE_PATTERN.test(char)) {
    return true;
  }
  return false;
}

function scoreCredit(credit: ActorCredit): number {
  const votes = Math.max(0, credit.vote_count || 0);
  const rating = Math.max(0, credit.vote_average || 0);
  const pop = Math.max(0, credit.popularity || 0);
  const weightedRating = votes >= 120 ? rating : rating * (0.35 + 0.65 * (votes / 120));
  const billingBoost =
    typeof credit.order === 'number'
      ? credit.order <= 2
        ? 3
        : credit.order <= 6
          ? 1.5
          : 0
      : 0;
  const posterBoost = credit.poster_path ? 2 : -4;
  return (
    weightedRating * 2.4 +
    Math.log10(votes + 1) * 3.5 +
    Math.log10(pop + 1) * 2.8 +
    billingBoost +
    posterBoost
  );
}

function rankBestCredits(
  person: TmdbPersonDetails | null,
  excludeMediaKey?: string
): Array<{ credit: ActorCredit; kind: MediaKind }> {
  if (!person?.combined_credits) return [];

  const rawList: ActorCredit[] =
    person.combined_credits.cast?.length > 0
      ? person.combined_credits.cast
      : person.combined_credits.crew || [];

  const deduped = new Map<string, { credit: ActorCredit; kind: MediaKind }>();

  for (const item of rawList) {
    if (item.media_type !== 'movie' && item.media_type !== 'tv') continue;
    const kind = inferMediaKind(item, 'movie');
    const key = `${kind}_${item.id}`;
    const existing = deduped.get(key);
    if (!existing) {
      deduped.set(key, { credit: item, kind });
    } else if (!existing.credit.character && item.character) {
      deduped.set(key, {
        credit: { ...existing.credit, character: item.character },
        kind,
      });
    }
  }

  let entries = Array.from(deduped.values());

  if (excludeMediaKey) {
    const withoutCurrent = entries.filter((entry) => `${entry.kind}_${entry.credit.id}` !== excludeMediaKey);
    if (withoutCurrent.length >= 4) {
      entries = withoutCurrent;
    }
  }

  const scriptedEntries = entries.filter((entry) => !isTalkOrSelfCredit(entry.credit));
  const pool = scriptedEntries.length >= 3 ? scriptedEntries : entries;

  return pool.sort((a, b) => scoreCredit(b.credit) - scoreCredit(a.credit));
}

interface CreditCardProps {
  credit: ActorCredit;
  kind: MediaKind;
  onSelect: () => void;
  onWatch?: () => void;
}

function ActorCreditCard({ credit, kind, onSelect, onWatch }: CreditCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const title = getMediaTitle(credit);
  const year = getMediaYear(credit);
  const posterUrl = getTmdbPosterUrl(credit.poster_path, 'w342');
  const rating = credit.vote_average > 0 ? credit.vote_average.toFixed(1) : 'NR';
  const roleLabel = (credit.character || credit.job || '').trim();

  return (
    <article className="group flex flex-col gap-2">
      <div className="relative aspect-[2/3] rounded-2xl overflow-hidden glass-surface-interactive group-hover:-translate-y-1">
        <button
          type="button"
          onClick={onSelect}
          className="w-full h-full block text-left cursor-pointer"
          aria-label={`Open ${title}`}
        >
          {posterUrl && !imgFailed ? (
            <img
              src={posterUrl}
              alt={`${title} poster`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="w-full h-full p-3.5 flex flex-col justify-between bg-gradient-to-br from-[#0050AA]/30 via-[#0F1420] to-[#07090F]">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#94A3B8]">
                <span>{year || 'TBA'}</span>
                {kind === 'tv' ? (
                  <Tv className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                ) : (
                  <Film className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                )}
              </div>
              <p className="font-display text-sm font-bold text-white line-clamp-3 leading-snug">
                {title}
              </p>
              <div className="h-1 w-7 bg-[#0050AA] rounded-full" aria-hidden="true" />
            </div>
          )}

          <div
            className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent opacity-65 group-hover:opacity-95 transition-opacity pointer-events-none"
            aria-hidden="true"
          />
        </button>

        {onWatch && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onWatch();
            }}
            className="absolute bottom-2.5 left-2.5 px-2.5 py-1.5 rounded-lg glass-gold text-[11px] font-bold inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            aria-label={`Watch ${title}`}
          >
            <Play className="w-3 h-3 fill-current" aria-hidden="true" />
            <span>Watch</span>
          </button>
        )}
      </div>

      <div className="space-y-0.5 px-0.5 min-w-0">
        <button
          type="button"
          onClick={onSelect}
          className="font-display text-xs sm:text-sm font-semibold text-white group-hover:text-[#FFF000] transition-colors truncate block w-full text-left cursor-pointer"
        >
          {title}
        </button>
        {roleLabel && (
          <p className="text-[11px] text-[#CBD5E1] truncate" title={roleLabel}>
            as {roleLabel}
          </p>
        )}
        <p className="text-[11px] font-mono text-[#94A3B8] tabular-nums truncate">
          {year || 'TBA'} · ★ {rating} · {kind === 'tv' ? 'TV' : 'Film'}
        </p>
      </div>
    </article>
  );
}

export function ActorDetailsModal({
  actor,
  excludeMediaKey,
  onClose,
  onSelectDetails,
  onWatch,
}: ActorDetailsModalProps) {
  const [person, setPerson] = useState<TmdbPersonDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [bioExpanded, setBioExpanded] = useState(false);
  const [creditFilter, setCreditFilter] = useState<CreditFilter>('all');
  const [portraitFailed, setPortraitFailed] = useState(false);

  useEffect(() => {
    if (!actor) return;

    let cancelled = false;
    setLoading(true);
    setErrorMsg('');
    setPerson(null);
    setBioExpanded(false);
    setCreditFilter('all');
    setPortraitFailed(false);

    getPersonDetails(actor.id)
      .then((details) => {
        if (!cancelled) {
          setPerson(details);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Unable to load actor profile right now.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [actor]);

  useEffect(() => {
    if (!actor) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [actor, onClose]);

  const rankedCredits = useMemo(
    () => rankBestCredits(person, excludeMediaKey),
    [person, excludeMediaKey]
  );

  const movieCount = useMemo(
    () => rankedCredits.filter((c) => c.kind === 'movie').length,
    [rankedCredits]
  );
  const tvCount = useMemo(
    () => rankedCredits.filter((c) => c.kind === 'tv').length,
    [rankedCredits]
  );

  const visibleCredits = useMemo(() => {
    const filtered =
      creditFilter === 'all'
        ? rankedCredits
        : rankedCredits.filter((entry) => entry.kind === creditFilter);
    return filtered.slice(0, 8);
  }, [creditFilter, rankedCredits]);

  if (!actor) return null;

  const displayName = person?.name || actor.name;
  const portraitUrl =
    getTmdbProfileUrl(person?.profile_path ?? actor.profile_path, 'h632') ||
    getTmdbProfileUrl(actor.profile_path, 'w185');
  const birthdayStr = formatBirthday(person?.birthday);
  const age = calculateAge(person?.birthday);
  const biography = (person?.biography || '').trim();
  const hasLongBio = biography.length > 340;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`${displayName} profile`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto glass-elevated rounded-3xl p-5 sm:p-8 space-y-7 relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close actor profile"
          className="sticky top-0 float-right z-20 w-9 h-9 rounded-xl glass-control text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Actor Hero Header */}
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          <div className="w-32 sm:w-44 aspect-[2/3] rounded-2xl overflow-hidden glass-surface shrink-0 bg-black/40">
            {portraitUrl && !portraitFailed ? (
              <img
                src={portraitUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setPortraitFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <UserIcon className="w-12 h-12 text-[#64748B]" />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-3 pt-0.5">
            <div className="space-y-1.5">
              <p className="text-xs font-mono uppercase tracking-wider text-[#FFF000]">
                {person?.known_for_department || 'Cast Member'}
                {actor.character ? ` · as ${actor.character}` : ''}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight">
                {displayName}
              </h2>

              {(birthdayStr || person?.place_of_birth) && (
                <p className="text-xs sm:text-sm text-[#94A3B8] flex flex-wrap items-center gap-x-2 gap-y-1">
                  {birthdayStr && (
                    <span>
                      Born {birthdayStr}
                      {age !== null ? ` (${age})` : ''}
                    </span>
                  )}
                  {birthdayStr && person?.place_of_birth && (
                    <span aria-hidden="true" className="text-[#64748B]">
                      ·
                    </span>
                  )}
                  {person?.place_of_birth && <span>{person.place_of_birth}</span>}
                </p>
              )}
            </div>

            {loading ? (
              <div className="space-y-2 pt-2">
                <div className="h-3.5 w-full rounded bg-white/10 animate-pulse" />
                <div className="h-3.5 w-11/12 rounded bg-white/10 animate-pulse" />
                <div className="h-3.5 w-3/4 rounded bg-white/10 animate-pulse" />
              </div>
            ) : errorMsg ? (
              <p className="text-sm text-red-200">{errorMsg}</p>
            ) : biography ? (
              <div className="space-y-1.5">
                <p
                  className={`text-sm text-[#E2E8F0] leading-relaxed ${
                    !bioExpanded && hasLongBio ? 'line-clamp-4' : ''
                  }`}
                >
                  {biography}
                </p>
                {hasLongBio && (
                  <button
                    type="button"
                    onClick={() => setBioExpanded((prev) => !prev)}
                    className="text-xs font-semibold text-[#FFF000] hover:underline underline-offset-4 cursor-pointer"
                  >
                    {bioExpanded ? 'Show less' : 'Read full biography'}
                  </button>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#94A3B8]">
                No biography is available for {displayName}.
              </p>
            )}
          </div>
        </div>

        {/* Best Films & TV Shows */}
        <section className="space-y-4 border-t border-white/10 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                Best Films &amp; Shows
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Select any title to view full details or start watching.
              </p>
            </div>

            {movieCount > 0 && tvCount > 0 && (
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'movie', label: 'Films' },
                    { id: 'tv', label: 'TV Shows' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCreditFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                      creditFilter === tab.id
                        ? 'glass-cobalt text-white'
                        : 'glass-control text-[#CBD5E1] hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[2/3] rounded-2xl glass-surface animate-pulse"
                />
              ))}
            </div>
          ) : visibleCredits.length === 0 ? (
            <div className="glass-surface rounded-2xl p-6 text-center text-sm text-[#94A3B8]">
              No standout film or TV credits found for {displayName}.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {visibleCredits.map(({ credit, kind }) => (
                <ActorCreditCard
                  key={`${kind}_${credit.id}`}
                  credit={credit}
                  kind={kind}
                  onSelect={() => {
                    onClose();
                    onSelectDetails(kind, credit.id);
                  }}
                  onWatch={
                    onWatch
                      ? () => {
                          onClose();
                          onWatch(kind, credit.id);
                        }
                      : undefined
                  }
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
