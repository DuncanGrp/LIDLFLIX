import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Clock,
  Coins,
  Crown,
  Flame,
  Gift,
  Lock,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Timer,
  TrendingUp,
  User,
  Wallet,
  Zap,
} from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import type { CasinoGameId, CasinoPageId } from '../../types/casino';
import {
  DAILY_BONUS,
  FAUCET_AMOUNT,
  FAUCET_THRESHOLD,
  JACKPOT_RATE,
  JACKPOT_SEED,
  formatCoins,
} from '../../utils/casinoFair';
import { CASINO_GAME_MAP } from '../../utils/casinoGames';
import { GameCard } from './CasinoUi';

interface ViewProps {
  onNavigate: (page: CasinoPageId) => void;
  onEnterSite: () => void;
  onOpenWallet: () => void;
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

export function LiveCasinoView({ onNavigate, onEnterSite }: ViewProps) {
  const liveIds: CasinoGameId[] = ['roulette', 'blackjack', 'wheel'];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-[#4ADE80] casino-pulse-dot" />
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#86EFAC]">
              Studio tables · open 24/7
            </span>
          </div>
          <h1 className="casino-display text-3xl sm:text-4xl text-white">Live Casino</h1>
          <p className="mt-1 text-sm text-[#B9ADDC] max-w-2xl">
            Take a seat at the studio-style tables — Roulette, Blackjack and the Prize Wheel.
            Every table runs on free play coins.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('roulette')}
          className="glass-cobalt inline-flex items-center gap-2 rounded-full h-11 px-5 text-sm font-bold text-white cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          Quick Seat
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {liveIds.map((id, index) => (
          <div key={id} className="space-y-2.5">
            <GameCard game={CASINO_GAME_MAP[id]} onSelect={onNavigate} eager={index === 0} />
            <div className="glass-surface rounded-2xl px-4 py-3">
              <p className="font-display text-sm font-bold text-[#F7F3FF]">
                {CASINO_GAME_MAP[id].label} Table
              </p>
              <p className="mt-1 text-xs text-[#9A89C2] leading-relaxed">
                {CASINO_GAME_MAP[id].tagline}
              </p>
              <button
                type="button"
                onClick={() => onNavigate(id)}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#C084FC] hover:text-[#FFD34D] cursor-pointer"
              >
                Take a seat
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="glass-surface rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-2xl bg-[#7C3AED]/20 text-[#C084FC] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </span>
          <div>
            <p className="font-display text-sm font-bold text-[#F7F3FF]">
              Simulated dealers, real odds
            </p>
            <p className="mt-0.5 text-xs text-[#9A89C2] leading-relaxed max-w-xl">
              These are locally simulated studio tables, not streamed human dealers. Every round
              settles instantly from a local seed — no real money, ever.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onEnterSite}
          className="glass-control shrink-0 rounded-full h-10 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#E9D5FF] hover:text-white cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5 text-[#FFD34D]" />
          Enter LIDLFLIX
        </button>
      </div>
    </div>
  );
}

export function JackpotView({ onNavigate }: ViewProps) {
  const { jackpotPool } = useCasinoWallet();
  const steps = [
    {
      icon: Coins,
      title: 'Every bet feeds the pool',
      text: `Each wager adds ${Math.round(JACKPOT_RATE * 100)}% (at least 1 coin) to the shared jackpot — from any game.`,
    },
    {
      icon: Crown,
      title: 'Land three lucky 7s on Slots',
      text: 'Three sevens pays 100× your bet plus the entire progressive pool on top.',
    },
    {
      icon: RotateCcw,
      title: 'The pool resets',
      text: `After a jackpot win the pool starts growing again from ${formatCoins(JACKPOT_SEED)} coins.`,
    },
  ];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="casino-display text-3xl sm:text-4xl text-white">Jackpot</h1>
          <p className="mt-1 text-sm text-[#B9ADDC] max-w-2xl">
            One shared progressive coin jackpot that grows every time anyone places a bet.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD34D]/35 bg-[#FFD34D]/10 px-3 py-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#FFE27A]">
          <Flame className="w-3.5 h-3.5" />
          Growing live
        </span>
      </div>

      <section className="relative overflow-hidden rounded-3xl border border-[#FFD34D]/30 bg-[radial-gradient(120%_120%_at_50%_0%,#3B1477_0%,#1B0B3A_48%,#0B0418_100%)] casino-panel-glow p-6 sm:p-9 text-center">
        <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[420px] h-[260px] rounded-full bg-[#FFD34D]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-10 left-4 text-[#FFD34D]/10 -rotate-12">
          <Coins className="w-32 h-32" />
        </div>
        <div className="pointer-events-none absolute -bottom-8 right-5 text-[#FFD34D]/10 rotate-12">
          <Coins className="w-28 h-28" />
        </div>
        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FFD34D]/35 bg-[#FFD34D]/10 px-3.5 py-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-[#FFE27A]">
            <Crown className="w-3.5 h-3.5" />
            Progressive Jackpot
          </span>
          <p className="mt-5 casino-display casino-gold-text text-5xl sm:text-7xl tabular-nums leading-none">
            {formatCoins(jackpotPool)}
          </p>
          <p className="mt-3 text-xs font-mono uppercase tracking-[0.18em] text-[#C4B5FD]">
            Virtual coins · not redeemable for cash
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('slots')}
              className="glass-cobalt inline-flex items-center gap-2 rounded-full h-12 px-7 font-display font-bold text-base text-white cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Play Slots to Win It
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="glass-control inline-flex items-center gap-1.5 rounded-full h-12 px-5 text-sm font-bold text-[#E9D5FF] hover:text-white cursor-pointer"
            >
              Back to Lobby
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid gap-3 sm:grid-cols-3">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="glass-surface rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#C026D3] text-white flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="font-mono text-[10px] text-[#8E7DB6]">STEP {index + 1}</span>
                </div>
                <h2 className="font-display text-sm font-bold text-[#F7F3FF]">{step.title}</h2>
                <p className="mt-1.5 text-xs text-[#9A89C2] leading-relaxed">{step.text}</p>
              </div>
            );
          })}
        </div>
        <div className="glass-surface rounded-3xl p-4">
          <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#8E7DB6] mb-2.5">
            Jackpot game
          </p>
          <GameCard game={CASINO_GAME_MAP.slots} onSelect={onNavigate} />
          <p className="mt-3 text-[11px] text-[#9A89C2] leading-relaxed">
            Three sevens on the middle line triggers the jackpot. Other Slots wins pay their
            normal multiplier from the paytable.
          </p>
        </div>
      </div>
    </div>
  );
}

export function RewardsView({ onNavigate }: ViewProps) {
  const { balance, wagered, won, bestWin, claimDaily, claimFaucet, nextDailyAt } =
    useCasinoWallet();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const dailyReady = nextDailyAt === 0 || now >= nextDailyAt;
  const faucetReady = balance < FAUCET_THRESHOLD;

  const stats = [
    { label: 'Balance', value: formatCoins(balance), tone: 'text-[#F7F3FF]' },
    { label: 'Total wagered', value: formatCoins(wagered), tone: 'text-[#E9D5FF]' },
    { label: 'Total won', value: formatCoins(won), tone: 'text-[#FFD34D]' },
    { label: 'Biggest win', value: formatCoins(bestWin), tone: 'text-[#FFD34D]' },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="casino-display text-3xl sm:text-4xl text-white">Rewards</h1>
        <p className="mt-1 text-sm text-[#B9ADDC] max-w-2xl">
          Free coin drops to keep the fun going. No purchases, no cash value — just play money.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="glass-surface rounded-3xl p-5 sm:p-6 relative overflow-hidden">
          <div className="pointer-events-none absolute -right-8 -top-8 w-40 h-40 rounded-full bg-[#FFD34D]/10 blur-2xl" />
          <div className="relative">
            <div className="flex items-center justify-between gap-2">
              <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FFE27A] to-[#FFB320] text-[#1A0B2E] flex items-center justify-center">
                <Gift className="w-5 h-5" />
              </span>
              <span className="font-mono text-xs font-bold text-[#FFD34D]">+{DAILY_BONUS} coins</span>
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-[#F7F3FF]">Daily Bonus</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#9A89C2] leading-relaxed">
              Claim a free stack of coins once every 24 hours. The timer starts as soon as you
              claim.
            </p>
            <button
              type="button"
              disabled={!dailyReady}
              onClick={() => claimDaily()}
              className={`mt-4 w-full h-12 rounded-full font-display font-bold text-sm transition-all ${
                dailyReady
                  ? 'glass-gold cursor-pointer'
                  : 'border border-[#A855F7]/20 bg-[#F7F3FF]/[0.03] text-[#8E7DB6] cursor-not-allowed'
              }`}
            >
              {dailyReady
                ? `Claim +${DAILY_BONUS} coins`
                : `Next bonus in ${formatCountdown(nextDailyAt - now)}`}
            </button>
          </div>
        </section>

        <section className="glass-surface rounded-3xl p-5 sm:p-6 relative overflow-hidden">
          <div className="pointer-events-none absolute -right-8 -top-8 w-40 h-40 rounded-full bg-[#A855F7]/15 blur-2xl" />
          <div className="relative">
            <div className="flex items-center justify-between gap-2">
              <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#C026D3] text-white flex items-center justify-center">
                <Zap className="w-5 h-5" />
              </span>
              <span className="font-mono text-xs font-bold text-[#C084FC]">
                +{FAUCET_AMOUNT} coins
              </span>
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-[#F7F3FF]">Free Top-Up</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#9A89C2] leading-relaxed">
              Run out of luck? Whenever your balance drops below {FAUCET_THRESHOLD} coins you can
              grab a free refill of {FAUCET_AMOUNT} coins.
            </p>
            <button
              type="button"
              disabled={!faucetReady}
              onClick={() => claimFaucet()}
              className={`mt-4 w-full h-12 rounded-full font-display font-bold text-sm transition-all ${
                faucetReady
                  ? 'glass-cobalt text-white cursor-pointer'
                  : 'border border-[#A855F7]/20 bg-[#F7F3FF]/[0.03] text-[#8E7DB6] cursor-not-allowed'
              }`}
            >
              {faucetReady
                ? `Claim +${FAUCET_AMOUNT} coins`
                : `Unlocks below ${FAUCET_THRESHOLD} coins`}
            </button>
          </div>
        </section>
      </div>

      <section className="glass-surface rounded-3xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-4 h-4 text-[#C084FC]" />
          <h2 className="font-display text-base font-bold text-[#F7F3FF]">Your progress</h2>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-[#A855F7]/20 bg-[#0B0520]/60 px-4 py-3"
            >
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8E7DB6]">
                {stat.label}
              </p>
              <p className={`mt-1 font-display text-xl font-extrabold tabular-nums ${stat.tone}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#C084FC] hover:text-[#FFD34D] cursor-pointer"
        >
          Back to the games
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </section>
    </div>
  );
}

interface BoardRow {
  name: string;
  best: number;
  won: number;
  you?: boolean;
}

const BOARD_PROFILES: BoardRow[] = [
  { name: 'HighRoller', best: 3100, won: 26480 },
  { name: 'Player123', best: 2450, won: 18420 },
  { name: 'NeonAce', best: 1980, won: 15960 },
  { name: 'CoinQueen', best: 1720, won: 13890 },
  { name: 'GamerKing', best: 1450, won: 12040 },
  { name: 'BetMaster', best: 1260, won: 9850 },
  { name: 'LuckyChick', best: 940, won: 7610 },
  { name: 'RocketFan', best: 820, won: 6320 },
  { name: 'LuckyDude', best: 610, won: 4890 },
  { name: 'Dreamer', best: 480, won: 3240 },
];

const AVATAR_TONES = [
  'from-[#7C3AED] to-[#4C1D95]',
  'from-[#EC4899] to-[#9D174D]',
  'from-[#F59E0B] to-[#B45309]',
  'from-[#10B981] to-[#065F46]',
  'from-[#3B82F6] to-[#1E3A8A]',
  'from-[#C026D3] to-[#701A75]',
];

export function LeaderboardView({ onNavigate }: ViewProps) {
  const { won, bestWin } = useCasinoWallet();
  const rows: BoardRow[] = [...BOARD_PROFILES, { name: 'You', best: bestWin, won, you: true }].sort(
    (a, b) => b.won - a.won || b.best - a.best
  );
  const yourRank = rows.findIndex((row) => row.you) + 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="casino-display text-3xl sm:text-4xl text-white">Leaderboard</h1>
          <p className="mt-1 text-sm text-[#B9ADDC] max-w-2xl">
            The biggest play-money winners this season. Win games to climb the board — you are
            currently #{yourRank}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('crash')}
          className="glass-cobalt inline-flex items-center gap-2 rounded-full h-11 px-5 text-sm font-bold text-white cursor-pointer"
        >
          <TrendingUp className="w-4 h-4" />
          Climb the board
        </button>
      </div>

      <section className="glass-surface casino-panel-glow rounded-3xl overflow-hidden">
        <div className="hidden sm:grid grid-cols-[64px_minmax(0,1fr)_140px_140px] gap-2 px-5 py-3 border-b border-[#A855F7]/20 text-[10px] font-mono uppercase tracking-[0.16em] text-[#8E7DB6]">
          <span>Rank</span>
          <span>Player</span>
          <span className="text-right">Best Win</span>
          <span className="text-right">Total Won</span>
        </div>
        <ul>
          {rows.map((row, index) => {
            const rank = index + 1;
            const rankTone =
              rank === 1
                ? 'from-[#FFE27A] to-[#FFB320] text-[#1A0B2E]'
                : rank === 2
                  ? 'from-[#E9D5FF] to-[#A78BFA] text-[#1A0B2E]'
                  : rank === 3
                    ? 'from-[#FDBA74] to-[#C2410C] text-white'
                    : 'from-[#7C3AED]/30 to-[#4C1D95]/40 text-[#C4B5FD]';
            return (
              <li
                key={row.name}
                className={`grid grid-cols-[44px_minmax(0,1fr)_auto] sm:grid-cols-[64px_minmax(0,1fr)_140px_140px] items-center gap-2 px-4 sm:px-5 py-3 border-b border-[#A855F7]/10 last:border-b-0 ${
                  row.you ? 'bg-[#7C3AED]/15' : 'hover:bg-[#7C3AED]/[0.07]'
                } transition-colors`}
              >
                <span
                  className={`w-8 h-8 rounded-xl bg-gradient-to-br flex items-center justify-center font-display text-xs font-extrabold tabular-nums ${rankTone}`}
                >
                  {rank}
                </span>
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-full bg-gradient-to-br ${
                      AVATAR_TONES[index % AVATAR_TONES.length]
                    } flex items-center justify-center text-xs font-extrabold text-white shrink-0`}
                  >
                    {row.name.charAt(0)}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span
                        className={`font-display text-sm font-bold truncate ${
                          row.you ? 'text-[#FFD34D]' : 'text-[#F7F3FF]'
                        }`}
                      >
                        {row.name}
                      </span>
                      {row.you && (
                        <span className="rounded-full border border-[#FFD34D]/40 bg-[#FFD34D]/10 px-2 py-0.5 text-[9px] font-mono font-bold uppercase tracking-[0.12em] text-[#FFD34D]">
                          You
                        </span>
                      )}
                    </span>
                    <span className="block sm:hidden text-[10px] font-mono text-[#9A89C2] tabular-nums">
                      Best {formatCoins(row.best)} · Won {formatCoins(row.won)}
                    </span>
                  </span>
                </span>
                <span className="hidden sm:block text-right font-mono text-sm font-bold text-[#C4B5FD] tabular-nums">
                  {formatCoins(row.best)}
                </span>
                <span className="text-right font-mono text-sm font-bold text-[#FFD34D] tabular-nums">
                  {formatCoins(row.won)}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      <p className="text-[11px] text-[#8E7DB6] leading-relaxed">
        Other players shown here are simulated house profiles for atmosphere — only your own row
        reflects real play in this browser.
      </p>
    </div>
  );
}

export function SettingsView({ onNavigate, onEnterSite, onOpenWallet }: ViewProps) {
  const { balance, resetWallet } = useCasinoWallet();
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="casino-display text-3xl sm:text-4xl text-white">Settings</h1>
        <p className="mt-1 text-sm text-[#B9ADDC] max-w-2xl">
          Your local player profile, wallet controls and play-money information.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <section className="glass-surface rounded-3xl p-5 flex flex-wrap items-center gap-4">
            <span className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#7C3AED] via-[#9333EA] to-[#C026D3] text-white flex items-center justify-center shadow-[0_0_30px_-8px_rgba(168,85,247,0.9)]">
              <User className="w-8 h-8" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#8E7DB6]">
                Player profile
              </p>
              <h2 className="font-display text-2xl font-extrabold text-[#F7F3FF]">Guest Player</h2>
              <p className="mt-0.5 text-xs text-[#9A89C2]">
                Local profile · wallet and history are saved in this browser only
              </p>
            </div>
            <div className="rounded-2xl border border-[#FFD34D]/25 bg-[#FFD34D]/[0.06] px-4 py-2.5 text-right">
              <p className="text-[9px] font-mono uppercase tracking-[0.16em] text-[#C4B5FD]">
                Coin balance
              </p>
              <p className="font-display text-xl font-extrabold text-[#FFD34D] tabular-nums">
                {formatCoins(balance)}
              </p>
            </div>
          </section>

          <section className="glass-surface rounded-3xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#C084FC]" />
              <h2 className="font-display text-base font-bold text-[#F7F3FF]">Wallet</h2>
            </div>
            <p className="text-xs text-[#9A89C2] leading-relaxed">
              Grab your daily bonus, a free top-up when you are low, or review your latest plays in
              the wallet.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenWallet}
                className="glass-cobalt inline-flex items-center gap-2 rounded-full h-10 px-4 text-xs font-bold text-white cursor-pointer"
              >
                <Coins className="w-4 h-4" />
                Open wallet
              </button>
              <button
                type="button"
                onClick={() => onNavigate('rewards')}
                className="glass-control inline-flex items-center gap-2 rounded-full h-10 px-4 text-xs font-bold text-[#E9D5FF] hover:text-white cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                Rewards
              </button>
            </div>
          </section>

          <section className="glass-surface rounded-3xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-[#FF8DA6]" />
              <h2 className="font-display text-base font-bold text-[#F7F3FF]">Reset wallet</h2>
            </div>
            <p className="text-xs text-[#9A89C2] leading-relaxed">
              Clears your coin balance, stats, play history and jackpot progress, then restores
              the starting balance of 1,000 coins.
            </p>
            {confirming ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetWallet();
                    setConfirming(false);
                  }}
                  className="inline-flex items-center gap-2 rounded-full h-10 px-4 text-xs font-bold border border-[#FF6B8A]/50 bg-[#FF6B8A]/15 text-[#FFA6B8] hover:bg-[#FF6B8A]/25 transition-colors cursor-pointer"
                >
                  Yes, reset everything
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="glass-control inline-flex items-center rounded-full h-10 px-4 text-xs font-bold text-[#E9D5FF] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="inline-flex items-center gap-2 rounded-full h-10 px-4 text-xs font-bold border border-[#FF6B8A]/35 bg-[#FF6B8A]/10 text-[#FFA6B8] hover:bg-[#FF6B8A]/20 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset wallet
              </button>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className="glass-surface rounded-3xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#FFD34D]" />
              <h2 className="font-display text-base font-bold text-[#F7F3FF]">
                Play-money notice
              </h2>
            </div>
            <p className="text-xs text-[#9A89C2] leading-relaxed">
              LIDLFLIX Casino is entertainment only. Coins are virtual, have no cash value, and
              can never be bought, sold, withdrawn or exchanged for anything of value. Outcomes
              come from local random seeds — there is no real-money wagering.
            </p>
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#8E7DB6]">
              <Clock className="w-3.5 h-3.5" />
              No deposits · no withdrawals · no purchases
            </div>
          </section>

          <section className="glass-surface rounded-3xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#FFD34D]" />
              <h2 className="font-display text-base font-bold text-[#F7F3FF]">
                LIDLFLIX access
              </h2>
            </div>
            <p className="text-xs text-[#9A89C2] leading-relaxed">
              The movies, TV shows and watch parties live behind the LIDLFLIX gate. Head back to
              the lobby any time to keep playing.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onEnterSite}
                className="glass-control inline-flex items-center justify-center gap-2 rounded-full h-11 px-4 text-sm font-bold text-[#F7F3FF] hover:text-[#FFD34D] cursor-pointer"
              >
                <Lock className="w-4 h-4 text-[#FFD34D]" />
                Enter LIDLFLIX
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="inline-flex items-center justify-center gap-1 rounded-full h-10 px-4 text-xs font-bold text-[#C084FC] hover:text-white cursor-pointer"
              >
                <Timer className="w-3.5 h-3.5" />
                Back to the lobby
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
