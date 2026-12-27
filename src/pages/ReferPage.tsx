import { ArrowLeft, Clock, Crown, Gift, KeyRound, LogIn, Sparkles } from 'lucide-react';
import { ReferFriendPanel } from '../components/ReferFriendPanel';
import { useAccount } from '../context/AccountContext';
import {
  REFERRAL_TIERS,
  REFERRAL_WINDOW_DAYS,
} from '../types/referral';

interface ReferPageProps {
  onBack?: () => void;
}

export function ReferPage({ onBack }: ReferPageProps) {
  const { user, openAuthModal } = useAccount();

  const topTier = REFERRAL_TIERS[REFERRAL_TIERS.length - 1];
  const maxKeys = Math.max(...REFERRAL_TIERS.map((t) => t.keysPerWindow));

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B3B3B3] hover:text-[#FFFFFF] cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back</span>
        </button>
      )}

      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl glass-elevated border border-[#FFFFFF]/10 p-6 sm:p-8 shadow-2xl">
        <div
          className="pointer-events-none absolute -top-24 -right-16 w-64 h-64 rounded-full bg-[#FFD100]/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-28 -left-16 w-64 h-64 rounded-full bg-[#E61E2A]/20 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative space-y-4">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl glass-gold text-[#141414] flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="space-y-0.5">
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#FFD100]">
                Share LIDLFLIX
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#FFFFFF] tracking-[-0.02em]">
                Refer a Friend
              </h1>
            </div>
          </div>
          <p className="text-sm text-[#D2D2D2] leading-relaxed max-w-xl">
            Generate your own LIDLFLIX access keys and send them to friends. You get a fresh
            allowance every {REFERRAL_WINDOW_DAYS} days — and the more hours you watch, the more
            keys you can generate and the longer each key lasts.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-control text-[11px] font-semibold text-[#FFFFFF]">
              <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{REFERRAL_TIERS[0].keysPerWindow} keys every {REFERRAL_WINDOW_DAYS} days</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-control text-[11px] font-semibold text-[#FFFFFF]">
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Watch hours = more keys</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-control text-[11px] font-semibold text-[#FFFFFF]">
              <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Up to {maxKeys} keys · {topTier.keyIsLifetime ? 'Lifetime' : 'top tier'} at {topTier.name}</span>
            </span>
          </div>
        </div>
      </section>

      {user ? (
        <section className="rounded-3xl glass-elevated border border-[#FFFFFF]/10 p-5 sm:p-7 shadow-2xl">
          <ReferFriendPanel showHeader={false} />
        </section>
      ) : (
        <section className="rounded-3xl glass-elevated border border-[#FFFFFF]/10 p-6 sm:p-8 text-center space-y-4 shadow-2xl">
          <span className="w-12 h-12 rounded-2xl glass-cobalt text-[#FFFFFF] mx-auto flex items-center justify-center">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-bold text-[#FFFFFF]">
              Sign in to start referring friends
            </h2>
            <p className="text-xs text-[#B3B3B3] leading-relaxed max-w-sm mx-auto">
              Referral keys are tied to your account and your watch hours. Sign in or create an
              account to see your tier and generate keys.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="px-5 py-2.5 rounded-xl glass-gold text-sm font-bold text-[#141414] inline-flex items-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>Sign In</span>
          </button>
        </section>
      )}
    </div>
  );
}
