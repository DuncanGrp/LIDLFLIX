import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Gift,
  KeyRound,
  Loader2,
  Lock,
  Sparkles,
  TrendingUp,
  Tv,
} from 'lucide-react';
import { useAccount } from '../context/AccountContext';
import { useLibrary } from '../context/LibraryContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { formatAccessDuration } from '../services/firebaseAdmin';
import {
  generateReferralKey,
  subscribeToMyReferralKeys,
  subscribeToReferralState,
} from '../services/firebaseReferrals';
import {
  REFERRAL_TIERS,
  REFERRAL_WINDOW_DAYS,
  formatReferralWait,
  formatWatchTime,
  getNextReferralTierForSeconds,
  getReferralTierForSeconds,
  getReferralWindowResetAtMs,
  isReferralWindowActive,
  type ReferralState,
  type ReferralTier,
} from '../types/referral';
import type { AccessKeyItem } from '../types/admin';
import { copyTextToClipboard } from '../utils/clipboard';
import { formatUkDateTime } from '../utils/ukFormat';

function keyDurationLabel(tier: Pick<ReferralTier, 'keyDurationHours' | 'keyIsLifetime'>): string {
  return formatAccessDuration(tier.keyDurationHours, tier.keyIsLifetime);
}

interface ReferFriendPanelProps {
  showHeader?: boolean;
}

export function ReferFriendPanel({ showHeader = true }: ReferFriendPanelProps) {
  const { user } = useAccount();
  const { showToast } = useLibrary();
  const { siteConfig } = useSiteConfig();

  const [referralState, setReferralState] = useState<ReferralState | null>(null);
  const [stateLoaded, setStateLoaded] = useState(false);
  const [stateError, setStateError] = useState('');
  const [myKeys, setMyKeys] = useState<AccessKeyItem[]>([]);
  const [keysLoaded, setKeysLoaded] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [lastGenerated, setLastGenerated] = useState<{
    key: AccessKeyItem;
    tier: ReferralTier;
  } | null>(null);
  const [copiedKeyId, setCopiedKeyId] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const uid = user?.uid || '';

  useEffect(() => {
    if (!uid) return;
    setStateLoaded(false);
    setKeysLoaded(false);
    const unsubState = subscribeToReferralState(
      uid,
      (state) => {
        setReferralState(state);
        setStateLoaded(true);
        setStateError('');
      },
      () => {
        setStateLoaded(true);
        setStateError('Could not load your watch stats right now.');
      }
    );
    const unsubKeys = subscribeToMyReferralKeys(
      uid,
      (keys) => {
        setMyKeys(keys);
        setKeysLoaded(true);
      },
      () => {
        setKeysLoaded(true);
      }
    );
    return () => {
      unsubState();
      unsubKeys();
    };
  }, [uid]);

  useEffect(() => {
    const tick = () => setNowMs(Date.now());
    const timer = window.setInterval(tick, 30000);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', tick);
    };
  }, []);

  if (!user) return null;

  const canEarn = Boolean(user.emailVerified || user.isKeyAccount);
  const totalWatchSeconds = referralState?.totalWatchSeconds ?? 0;
  const tier = getReferralTierForSeconds(totalWatchSeconds);
  const nextTier = getNextReferralTierForSeconds(totalWatchSeconds);
  const windowActive = isReferralWindowActive(referralState, nowMs);
  const usedInWindow = windowActive && referralState ? referralState.generatedInWindow : 0;
  const remainingInWindow = Math.max(0, tier.keysPerWindow - usedInWindow);
  const windowResetAtMs = getReferralWindowResetAtMs(referralState);
  const resetLabel = windowActive ? formatReferralWait(windowResetAtMs - nowMs) : 'now';
  const canGenerate = canEarn && stateLoaded && !generating && remainingInWindow > 0;

  const nextTierAtSeconds = nextTier ? nextTier.minWatchHours * 3600 : 0;
  const secondsToNextTier = nextTier ? Math.max(0, nextTierAtSeconds - totalWatchSeconds) : 0;
  const tierProgressPct =
    nextTier && nextTierAtSeconds > 0
      ? Math.min(100, Math.round((totalWatchSeconds / nextTierAtSeconds) * 100))
      : 100;

  const handleGenerate = async () => {
    if (!canGenerate) return;
    setGenerating(true);
    setError('');
    setNotice('');
    try {
      const result = await generateReferralKey(user.username || user.displayName);
      setLastGenerated({ key: result.key, tier: result.tier });
      const durationLabel = keyDurationLabel(result.tier);
      const msg = `${durationLabel} referral key generated — ${result.remainingInWindow} left this window.`;
      setNotice(msg);
      showToast(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate a referral key right now.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (keyId: string) => {
    const ok = await copyTextToClipboard(keyId);
    if (!ok) {
      showToast('Could not copy the key — copy it manually.');
      return;
    }
    setCopiedKeyId(keyId);
    showToast('Referral key copied.');
    window.setTimeout(() => {
      setCopiedKeyId((prev) => (prev === keyId ? '' : prev));
    }, 2000);
  };

  if (siteConfig.referralsEnabled === false) {
    return null;
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      {showHeader && (
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl glass-gold text-[#141414] flex items-center justify-center shrink-0">
            <Gift className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="space-y-0.5 min-w-0">
            <h3 className="font-display text-sm font-bold text-[#FFFFFF]">Refer a Friend</h3>
            <p className="text-xs text-[#B3B3B3] leading-relaxed">
              Generate access keys to share with friends. Every {REFERRAL_WINDOW_DAYS} days your
              allowance resets — and the more hours you watch, the more keys and the longer they last.
            </p>
          </div>
        </div>
      )}

      {/* Eligibility / sync notice */}
      {!canEarn && (
        <div className="rounded-2xl glass-control !border-[#FFFFFF]/40 p-4 space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#FFFFFF]">
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Verify your email to unlock referrals</span>
          </p>
          <p className="text-xs text-[#B3B3B3] leading-relaxed">
            Confirm your email address from the Profile tab and you&apos;ll be able to generate
            referral keys and earn watch-time rewards.
          </p>
        </div>
      )}
      {stateError && (
        <p className="flex items-center gap-1.5 text-xs text-red-300" role="alert">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{stateError}</span>
        </p>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl glass-control p-3 space-y-1">
          <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-mono text-[#B3B3B3]">
            <Clock className="w-3 h-3" aria-hidden="true" />
            <span>Watched</span>
          </span>
          <p className="text-sm font-bold text-[#FFFFFF] tabular-nums">
            {formatWatchTime(totalWatchSeconds)}
          </p>
        </div>
        <div className="rounded-2xl glass-control p-3 space-y-1">
          <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-mono text-[#B3B3B3]">
            <Crown className="w-3 h-3" aria-hidden="true" />
            <span>Tier</span>
          </span>
          <p className="text-sm font-bold text-[#FFFFFF] truncate">{tier.name}</p>
        </div>
        <div className="rounded-2xl glass-control p-3 space-y-1">
          <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-mono text-[#B3B3B3]">
            <KeyRound className="w-3 h-3" aria-hidden="true" />
            <span>Keys left</span>
          </span>
          <p className="text-sm font-bold text-[#FFFFFF] tabular-nums">
            {remainingInWindow} <span className="text-[#B3B3B3] font-medium">/ {tier.keysPerWindow}</span>
          </p>
        </div>
      </div>

      {/* Next tier progress */}
      {nextTier ? (
        <div className="rounded-2xl glass-control p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#FFFFFF]">
              <TrendingUp className="w-3.5 h-3.5 shrink-0 text-[#FFFFFF]" aria-hidden="true" />
              <span>Next: {nextTier.name}</span>
            </span>
            <span className="font-mono text-[11px] text-[#B3B3B3] tabular-nums">
              {formatWatchTime(secondsToNextTier)} to go
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#FFFFFF]/10 overflow-hidden">
            <div
              className="h-full rounded-full glass-gold transition-[width] duration-500"
              style={{ width: `${tierProgressPct}%` }}
            />
          </div>
          <p className="text-[11px] text-[#B3B3B3] leading-relaxed">
            At {nextTier.minWatchHours} hrs watched you unlock {nextTier.keysPerWindow} keys every{' '}
            {REFERRAL_WINDOW_DAYS} days and {keyDurationLabel(nextTier)} access keys.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl glass-cobalt p-4 space-y-1">
          <p className="flex items-center gap-1.5 text-xs font-bold text-[#141414]">
            <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Legend tier — Lifetime keys unlocked</span>
          </p>
          <p className="text-[11px] text-[#141414]/80 leading-relaxed">
            You&apos;ve reached the top tier. Your referral keys now grant lifetime access.
          </p>
        </div>
      )}

      {/* Allowance + generate */}
      <div className="rounded-2xl glass-control p-4 space-y-3">
        <div className="space-y-0.5">
          <p className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider font-mono">
            {keyDurationLabel(tier)} referral keys
          </p>
          <p className="text-[11px] text-[#B3B3B3] leading-relaxed">
            {windowActive && referralState
              ? remainingInWindow > 0
                ? `${remainingInWindow} of ${tier.keysPerWindow} keys left this window · resets in ${resetLabel}${
                    windowResetAtMs > 0 ? ` (${formatUkDateTime(windowResetAtMs, { fallback: '' })})` : ''
                  }`
                : `All ${tier.keysPerWindow} keys used this window · next key in ${resetLabel}${
                    windowResetAtMs > 0 ? ` (${formatUkDateTime(windowResetAtMs, { fallback: '' })})` : ''
                  }`
              : `You can generate up to ${tier.keysPerWindow} keys every ${REFERRAL_WINDOW_DAYS} days, whenever you like.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={!canGenerate}
          className="w-full px-4 py-3 rounded-xl glass-cobalt text-sm font-bold text-[#141414] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all"
        >
          {generating ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            {generating
              ? 'Generating...'
              : !stateLoaded
                ? 'Loading...'
                : remainingInWindow > 0
                  ? `Generate ${keyDurationLabel(tier)} Key`
                  : `Next key in ${resetLabel}`}
          </span>
        </button>

        {error && (
          <p className="flex items-start gap-1.5 text-xs text-red-300" role="alert">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        {notice && (
          <p className="flex items-start gap-1.5 text-xs text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{notice}</span>
          </p>
        )}

        {lastGenerated && (
          <div className="rounded-xl bg-[#141414] border border-[#FFFFFF]/20 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase tracking-wider font-mono text-[#B3B3B3]">
                Your new key · {keyDurationLabel(lastGenerated.tier)}
              </span>
              <button
                type="button"
                onClick={() => void handleCopy(lastGenerated.key.id)}
                className="px-2.5 py-1 rounded-lg glass-gold text-[10px] font-bold text-[#141414] inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedKeyId === lastGenerated.key.id ? (
                  <>
                    <Check className="w-3 h-3" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <p className="font-mono text-sm tracking-wider text-[#FFFFFF] break-all select-all">
              {lastGenerated.key.id}
            </p>
            <p className="text-[11px] text-[#B3B3B3]">
              Send this to a friend — they redeem it in Profile → Redeem Key.
            </p>
          </div>
        )}
      </div>

      {/* Tier ladder */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider font-mono">
          Watch-time rewards
        </h4>
        <div className="space-y-1.5">
          {REFERRAL_TIERS.map((t) => {
            const unlocked = totalWatchSeconds >= t.minWatchHours * 3600;
            const isCurrent = t.id === tier.id;
            return (
              <div
                key={t.id}
                className={`rounded-xl p-2.5 flex items-center justify-between gap-2 border transition-colors ${
                  isCurrent
                    ? 'glass-gold text-[#141414] border-transparent'
                    : unlocked
                      ? 'glass-control text-[#FFFFFF]'
                      : 'glass-control text-[#B3B3B3] opacity-70'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {unlocked ? (
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">
                      {t.name}
                      {isCurrent && <span className="ml-1.5 text-[10px] font-mono uppercase">You</span>}
                    </p>
                    <p
                      className={`text-[10px] font-mono ${
                        isCurrent ? 'text-[#141414]/80' : 'text-[#B3B3B3]'
                      }`}
                    >
                      {t.minWatchHours === 0 ? 'Any hours watched' : `${t.minWatchHours}+ hrs watched`}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-bold tabular-nums">
                    {t.keysPerWindow} keys / {REFERRAL_WINDOW_DAYS}d
                  </p>
                  <p
                    className={`text-[10px] font-mono ${
                      isCurrent ? 'text-[#141414]/80' : t.keyIsLifetime ? 'text-[#FFFFFF]' : 'text-[#B3B3B3]'
                    }`}
                  >
                    {keyDurationLabel(t)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* My referral keys */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider font-mono flex items-center gap-1.5">
          <Tv className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Your referral keys</span>
          {myKeys.length > 0 && (
            <span className="text-[10px] text-[#B3B3B3] font-mono normal-case">
              ({myKeys.length})
            </span>
          )}
        </h4>
        {!keysLoaded ? (
          <div className="h-16 rounded-2xl glass-control animate-pulse" />
        ) : myKeys.length === 0 ? (
          <div className="rounded-2xl glass-control p-5 text-center space-y-1">
            <KeyRound className="w-5 h-5 text-[#FFFFFF] mx-auto" aria-hidden="true" />
            <p className="text-xs font-semibold text-[#FFFFFF]">No referral keys yet</p>
            <p className="text-[11px] text-[#B3B3B3]">
              Generate your first key above and share it with a friend.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {myKeys.map((k) => (
              <div
                key={k.id}
                className="rounded-xl glass-control p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-mono text-xs tracking-wider text-[#FFFFFF] break-all">{k.id}</p>
                  <p className="text-[10px] text-[#B3B3B3] font-mono">
                    {formatAccessDuration(k.durationHours, k.isLifetime)}
                    {k.createdAtMs > 0
                      ? ` · ${formatUkDateTime(k.createdAtMs, { fallback: '' })}`
                      : ''}
                    {k.status === 'redeemed'
                      ? k.redeemedByUsername
                        ? ` · used by @${k.redeemedByUsername}`
                        : ' · used'
                      : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {k.status === 'unused' && (
                    <>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase tracking-wider text-emerald-300 glass-control">
                        Unused
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(k.id)}
                        className="w-7 h-7 rounded-lg glass-control text-[#D2D2D2] hover:text-[#FFFFFF] inline-flex items-center justify-center cursor-pointer transition-colors"
                        aria-label={`Copy referral key ${k.id}`}
                      >
                        {copiedKeyId === k.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </>
                  )}
                  {k.status === 'redeemed' && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase tracking-wider text-[#B3B3B3] glass-control">
                      Used
                    </span>
                  )}
                  {k.status === 'revoked' && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase tracking-wider text-red-300 glass-control">
                      Revoked
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* How it works */}
      <div className="rounded-2xl glass-control p-4 space-y-2">
        <h4 className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider font-mono">
          How it works
        </h4>
        <ol className="space-y-1.5 text-[11px] text-[#B3B3B3] leading-relaxed list-decimal pl-4">
          <li>Generate a key whenever you like — you get a set allowance every {REFERRAL_WINDOW_DAYS} days.</li>
          <li>Share the code with a friend. They redeem it in Profile → Redeem Key to activate access.</li>
          <li>Keep watching. Hours watched raise your tier for more keys per window and longer access.</li>
          <li>Reach Legend (100+ hrs) to generate Lifetime keys for your friends.</li>
        </ol>
      </div>
    </div>
  );
}
