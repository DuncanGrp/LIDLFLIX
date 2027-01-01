import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bell,
  ChevronRight,
  Coins,
  Crown,
  Play,
  Plus,
  Rocket,
  Search,
  Star,
  Trophy,
} from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import type { CasinoGameId, CasinoPageId } from '../../types/casino';
import { formatCoins } from '../../utils/casinoFair';
import {
  CASINO_GAME_MAP,
  CASINO_GAMES,
  CASINO_PROFILES,
  GAME_CATEGORY_TABS,
  POPULAR_GAME_IDS,
  type GameCategory,
} from '../../utils/casinoGames';
import { GameCard } from './CasinoUi';

interface CasinoHomeProps {
  onNavigate: (page: CasinoPageId) => void;
  onOpenWallet: () => void;
}

const DEMO_BETS = [
  { name: 'Player123', bet: 5, mult: '2.12×', win: 10.6, avatar: 'from-[#F59E0B] to-[#B45309]' },
  { name: 'GamerKing', bet: 10, mult: '1.95×', win: 19.5, avatar: 'from-[#7C3AED] to-[#4C1D95]' },
  { name: 'LuckyDude', bet: 20, mult: '3.42×', win: 68.4, avatar: 'from-[#10B981] to-[#065F46]' },
];

const DEMO_WINS: { name: string; amount: number; game: CasinoGameId; time: string }[] = [
  { name: 'Player123', amount: 45.2, game: 'crash', time: '2m ago' },
  { name: 'LuckyChick', amount: 32.1, game: 'chicken', time: '3m ago' },
  { name: 'GamerKing', amount: 120.5, game: 'slots', time: '5m ago' },
  { name: 'BetMaster', amount: 75, game: 'roulette', time: '7m ago' },
  { name: 'Dreamer', amount: 52.3, game: 'blackjack', time: '9m ago' },
];

function formatWinAmount(amount: number): string {
  return amount.toLocaleString('en-US', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function CasinoHome({ onNavigate, onOpenWallet }: CasinoHomeProps) {
  const { balance, bestWin, wagered, jackpotPool, history } = useCasinoWallet();
  const [tab, setTab] = useState<'all' | GameCategory>('all');
  const [query, setQuery] = useState('');

  const normalizedQuery = query.trim().toLowerCase();
  const filteredGames = CASINO_GAMES.filter((game) => {
    const inTab = tab === 'all' || game.categories.includes(tab);
    const inSearch =
      normalizedQuery === '' ||
      `${game.label} ${game.artTitle} ${game.tagline}`.toLowerCase().includes(normalizedQuery);
    return inTab && inSearch;
  });

  const userWins = history
    .filter((play) => play.won)
    .slice(0, 3)
    .map((play) => ({
      name: 'You',
      amount: play.payout,
      game: play.game,
      time: 'just now',
    }));
  const recentWins = [...userWins, ...DEMO_WINS].slice(0, 5);
  const profiles = CASINO_PROFILES.slice(0, 6);

  function viewAll() {
    setTab('all');
    setQuery('');
    document.getElementById('casino-library')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_336px]">
      <div className="min-w-0 space-y-4">
        <section className="relative overflow-hidden rounded-3xl border border-[#A855F7]/30 casino-panel-glow bg-[linear-gradient(110deg,#150A30_0%,#23104B_45%,#3B1477_100%)]">
          <img
            src="/casino/hero.png"
            alt=""
            fetchPriority="high"
            className="pointer-events-none absolute right-0 top-0 h-full w-auto max-w-none aspect-square object-cover opacity-80 sm:opacity-100"
            style={{
              WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 22%)',
              maskImage: 'linear-gradient(to right, transparent 0%, black 22%)',
            }}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#150A30] via-[#150A30]/80 to-[#150A30]/25 sm:via-[#1E0B45]/55 sm:to-transparent" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#150A30]/70 to-transparent sm:hidden" />
          <div className="relative z-10 flex min-h-[250px] sm:min-h-[300px] flex-col justify-center px-5 py-7 sm:px-8 max-w-[88%] sm:max-w-[60%]">
            <h1 className="casino-display text-[30px] leading-[0.95] sm:text-[42px] lg:text-[50px] text-white">
              Welcome to
              <br />
              <span className="casino-gradient-text">The Casino!</span>
            </h1>
            <p className="mt-3 text-sm sm:text-base font-semibold text-[#E9D5FF]/90">
              Play, Win, and Climb the Leaderboard!
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('crash')}
                className="glass-cobalt inline-flex items-center gap-2 rounded-full h-12 px-6 font-display font-bold text-base text-white cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Playing
              </button>
              <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-[0.16em] text-[#C4B5FD]/80">
                Free virtual coins · play money only
              </span>
            </div>
          </div>
        </section>

        <section aria-label="Popular games">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h2 className="flex items-center gap-2 font-display text-lg sm:text-xl font-bold text-[#F7F3FF]">
              <Star className="w-5 h-5 text-[#FFD34D] fill-[#FFD34D]" />
              Popular Games
            </h2>
            <button
              type="button"
              onClick={viewAll}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#C084FC] hover:text-[#FFD34D] transition-colors cursor-pointer"
            >
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {POPULAR_GAME_IDS.map((id) => (
              <GameCard
                key={id}
                game={CASINO_GAME_MAP[id]}
                onSelect={onNavigate}
                eager
              />
            ))}
          </div>
        </section>

        <section id="casino-library" className="glass-surface casino-panel-glow rounded-3xl p-4 sm:p-5 scroll-mt-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 mr-1">
              <Crown className="w-6 h-6 text-[#FFD34D] fill-[#FFD34D]/30" />
              <span className="casino-display text-lg text-white tracking-wide">Casino</span>
            </div>
            <div
              className="flex items-center gap-1 rounded-full border border-[#A855F7]/20 bg-[#0B0520]/70 p-1 overflow-x-auto no-scrollbar max-w-full"
              role="tablist"
              aria-label="Game categories"
            >
              {GAME_CATEGORY_TABS.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(item.id)}
                    className={`shrink-0 rounded-full px-3.5 h-8 text-[11px] sm:text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'glass-cobalt text-white'
                        : 'text-[#B9ADDC] hover:text-white hover:bg-[#7C3AED]/15'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <div className="relative ml-auto w-full sm:w-52">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#9B7ED6]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search games…"
                aria-label="Search games"
                className="w-full h-9 rounded-full bg-[#090418]/85 border border-[#A855F7]/25 pl-9 pr-3 text-xs text-[#F7F3FF] placeholder:text-[#7E6EA6] focus:border-[#C084FC]/80"
              />
            </div>
          </div>

          {filteredGames.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-display text-base font-bold text-[#E9D5FF]">No games match that search</p>
              <p className="mt-1 text-xs text-[#9A89C2]">
                Try another title, or switch back to All Games.
              </p>
              <button
                type="button"
                onClick={() => {
                  setTab('all');
                  setQuery('');
                }}
                className="mt-4 glass-control rounded-full h-9 px-4 text-xs font-bold text-[#E9D5FF] hover:text-white cursor-pointer"
              >
                Show all games
              </button>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
              {filteredGames.map((game) => (
                <GameCard key={game.id} game={game} onSelect={onNavigate} />
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="min-w-0 space-y-4">
        <CrashPreview onNavigate={onNavigate} />

        <section className="glass-surface casino-panel-glow rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-center gap-2">
            <Crown className="w-6 h-6 text-[#FFD34D] fill-[#FFD34D]/30" />
            <span className="casino-display text-xl text-white tracking-wide">Casino</span>
          </div>
          <div className="rounded-2xl border border-[#A855F7]/20 bg-[#0B0520]/60 p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-[#C084FC]">
                <Activity className="w-4 h-4" />
                <h2 className="font-display text-sm font-bold text-[#F7F3FF]">Live Stats</h2>
              </div>
              <button
                type="button"
                onClick={onOpenWallet}
                className="inline-flex items-center gap-1 rounded-full border border-[#A855F7]/30 bg-[#7C3AED]/15 px-2 py-1 text-[10px] font-bold text-[#E9D5FF] hover:border-[#C084FC]/60 hover:text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Get Coins
              </button>
            </div>
            <dl className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs text-[#A797CE]">Balance</dt>
                <dd className="font-display text-sm font-bold text-[#F7F3FF] tabular-nums">
                  {formatCoins(balance)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs text-[#A797CE]">Biggest Win</dt>
                <dd className="font-display text-sm font-bold text-[#FFD34D] tabular-nums">
                  {formatCoins(bestWin)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs text-[#A797CE]">Total Bets</dt>
                <dd className="font-display text-sm font-bold text-[#F7F3FF] tabular-nums">
                  {formatCoins(wagered)}
                </dd>
              </div>
            </dl>
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-[#FFD34D]/25 bg-gradient-to-br from-[#2A1849] via-[#170B30] to-[#0C051B] p-4">
            <div className="pointer-events-none absolute -right-6 -bottom-7 text-[#FFD34D]/15">
              <Coins className="w-28 h-28" />
            </div>
            <div className="relative">
              <div className="flex items-center gap-2 text-[#FFD34D]">
                <Trophy className="w-4 h-4" />
                <h2 className="font-display text-sm font-bold">Jackpot</h2>
              </div>
              <p className="mt-1.5 casino-display casino-gold-text text-3xl tabular-nums">
                {formatCoins(jackpotPool)}
              </p>
              <p className="mt-1 text-[10px] font-mono uppercase tracking-[0.14em] text-[#A797CE]">
                Coins · grows with every bet
              </p>
              <button
                type="button"
                onClick={() => onNavigate('jackpot')}
                className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#FFD34D] hover:text-[#FFF0A6] cursor-pointer"
              >
                How to win it
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        <section className="glass-surface casino-panel-glow rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#F7F3FF]">
              <Bell className="w-4 h-4 text-[#C084FC]" />
              Recent Wins
            </h2>
          </div>
          <ul className="space-y-2">
            {recentWins.map((win, index) => {
              const meta = CASINO_GAME_MAP[win.game];
              return (
                <li
                  key={`${win.name}-${win.game}-${index}`}
                  className="flex items-center gap-2.5 rounded-xl border border-transparent px-1.5 py-1.5 hover:border-[#A855F7]/20 hover:bg-[#7C3AED]/10 transition-colors"
                >
                  <img
                    src={meta.art}
                    alt=""
                    loading="lazy"
                    className="w-9 h-9 rounded-lg object-cover border border-[#A855F7]/30 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#E9D5FF] truncate">
                      <span className="text-white">{win.name}</span> won{' '}
                      <span className="text-[#FFD34D] font-bold tabular-nums">
                        {formatWinAmount(win.amount)}
                      </span>{' '}
                      on <span className="text-[#C084FC]">{meta.label}</span>
                    </p>
                    <p className="text-[10px] font-mono text-[#8E7DB6]">{win.time}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            onClick={() => onNavigate('slots')}
            className="glass-cobalt mt-4 w-full h-12 rounded-full inline-flex items-center justify-center gap-2 font-display font-bold text-base text-white cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Play Now
          </button>
        </section>

        <section className="glass-surface rounded-3xl p-4 hidden xl:block">
          <h2 className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#8E7DB6] mb-2.5">
            Players online
          </h2>
          <ul className="space-y-2">
            {profiles.map((name, index) => (
              <li key={name} className="flex items-center gap-2.5 text-xs">
                <span
                  className={`w-6 h-6 rounded-full bg-gradient-to-br flex items-center justify-center text-[10px] font-extrabold text-white shrink-0 ${
                    [
                      'from-[#7C3AED] to-[#4C1D95]',
                      'from-[#EC4899] to-[#9D174D]',
                      'from-[#F59E0B] to-[#B45309]',
                      'from-[#10B981] to-[#065F46]',
                      'from-[#3B82F6] to-[#1E3A8A]',
                      'from-[#C026D3] to-[#701A75]',
                    ][index % 6]
                  }`}
                >
                  {name.charAt(0)}
                </span>
                <span className="text-[#CBBDEB] truncate flex-1">{name}</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80] casino-pulse-dot" />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function CrashPreview({ onNavigate }: { onNavigate: (page: CasinoPageId) => void }) {
  const [multiplier, setMultiplier] = useState(1);
  const [ticks, setTicks] = useState<number[]>([1, 1]);
  const [crashed, setCrashed] = useState(false);
  const intervalRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    const clear = () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };

    const startRound = () => {
      if (cancelled) return;
      const roll = Math.random();
      const crashAt = roll < 0.14 ? 4 + Math.random() * 3.5 : 1.08 + Math.random() * 2.3;
      let current = 1;
      setCrashed(false);
      setMultiplier(1);
      setTicks([1, 1]);
      intervalRef.current = window.setInterval(() => {
        current = Math.round(current * 1.052 * 100) / 100;
        if (current >= crashAt) {
          const final = Math.round(crashAt * 100) / 100;
          clear();
          setMultiplier(final);
          setTicks((prev) => [...prev, final].slice(-48));
          setCrashed(true);
          timeoutRef.current = window.setTimeout(startRound, 1900);
          return;
        }
        setMultiplier(current);
        setTicks((prev) => [...prev, current].slice(-48));
      }, 130);
    };

    startRound();
    return () => {
      cancelled = true;
      clear();
    };
  }, []);

  const width = 276;
  const height = 112;
  const padX = 6;
  const padY = 10;
  const maxMult = Math.max(2.2, multiplier * 1.12);
  const lastIndex = Math.max(ticks.length - 1, 1);
  const coords = ticks.map((value, index) => {
    const x = padX + (index / lastIndex) * (width - padX * 2);
    const y = height - padY - ((value - 1) / (maxMult - 1)) * (height - padY * 2);
    return { x, y };
  });
  const linePath = coords
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(
    1
  )} ${height} Z`;
  const tip = coords[coords.length - 1];
  const tipLeft = (tip.x / width) * 100;
  const tipTop = (tip.y / height) * 100;

  return (
    <section className="glass-surface casino-panel-glow rounded-3xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="casino-display text-xl text-white leading-none">Crash</h2>
          <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8E7DB6] mt-1">
            Auto preview
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.12em] ${
            crashed
              ? 'border-[#FF6B8A]/40 bg-[#FF6B8A]/10 text-[#FFA6B8]'
              : 'border-[#4ADE80]/30 bg-[#4ADE80]/10 text-[#86EFAC]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              crashed ? 'bg-[#FF6B8A]' : 'bg-[#4ADE80] casino-pulse-dot'
            }`}
          />
          {crashed ? 'Crashed' : 'Flying'}
        </span>
      </div>

      <div className="relative rounded-2xl border border-[#A855F7]/20 bg-[#070313]/90 overflow-hidden">
        <div className="relative h-[156px] sm:h-[172px] px-2 pt-2">
          <div className="pointer-events-none absolute inset-0 opacity-70">
            <div className="absolute inset-x-3 top-[22%] h-px bg-[#A855F7]/15" />
            <div className="absolute inset-x-3 top-[47%] h-px bg-[#A855F7]/15" />
            <div className="absolute inset-x-3 top-[72%] h-px bg-[#A855F7]/15" />
            <div className="absolute inset-y-2 left-[30%] w-px bg-[#A855F7]/10" />
            <div className="absolute inset-y-2 left-[60%] w-px bg-[#A855F7]/10" />
          </div>
          <div className="absolute left-2.5 top-2 bottom-2 flex flex-col justify-between text-[9px] font-mono font-bold text-[#C4B5FD]/80 pointer-events-none">
            <span>10.0×</span>
            <span>5.0×</span>
            <span>2.0×</span>
            <span>1.0×</span>
          </div>
          <div className="absolute inset-y-0 left-10 right-2">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
              className="w-full h-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="crashLine" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#A855F7" />
                  <stop offset="55%" stopColor="#E879F9" />
                  <stop offset="100%" stopColor={crashed ? '#FF6B8A' : '#FFD34D'} />
                </linearGradient>
                <linearGradient id="crashArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#C084FC" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#C084FC" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={areaPath} fill="url(#crashArea)" />
              <path
                d={linePath}
                fill="none"
                stroke="url(#crashLine)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {!crashed && ticks.length > 1 && (
              <span
                aria-hidden="true"
                className="absolute text-[#FFD34D] drop-shadow-[0_0_10px_rgba(255,211,77,0.8)]"
                style={{
                  left: `${tipLeft}%`,
                  top: `${tipTop}%`,
                  transform: 'translate(-55%, -115%) rotate(38deg)',
                }}
              >
                <Rocket className="w-5 h-5" />
              </span>
            )}
          </div>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center pl-8">
            <span
              className={`font-display text-4xl font-extrabold tabular-nums tracking-tight drop-shadow-[0_4px_18px_rgba(0,0,0,0.7)] ${
                crashed ? 'text-[#FF6B8A]' : 'text-white'
              }`}
            >
              {multiplier.toFixed(2)}×
            </span>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
        <div className="rounded-xl border border-[#A855F7]/25 bg-[#0B0520]/70 px-3 py-2 flex flex-col justify-center">
          <span className="text-[9px] font-mono uppercase tracking-[0.16em] text-[#8E7DB6]">
            Bet Amount
          </span>
          <span className="font-mono text-sm font-bold text-[#F7F3FF] tabular-nums">10.00</span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('crash')}
          className="glass-cobalt rounded-xl px-5 min-h-[52px] inline-flex items-center gap-1.5 font-display font-bold text-sm text-white cursor-pointer"
        >
          Play Crash
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#F7F3FF]">
            <Trophy className="w-3.5 h-3.5 text-[#FFD34D]" />
            Recent Bets
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('leaderboard')}
            className="text-[10px] font-bold text-[#C084FC] hover:text-[#FFD34D] cursor-pointer"
          >
            See All →
          </button>
        </div>
        <ul className="space-y-1.5">
          {DEMO_BETS.map((bet) => (
            <li
              key={bet.name}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] items-center gap-2 rounded-lg px-1 py-1 text-[11px]"
            >
              <span
                className={`w-6 h-6 rounded-full bg-gradient-to-br ${bet.avatar} flex items-center justify-center text-[10px] font-extrabold text-white`}
              >
                {bet.name.charAt(0)}
              </span>
              <span className="text-[#E4DAF7] font-semibold truncate">{bet.name}</span>
              <span className="font-mono text-[#B9ADDC] tabular-nums">bet {bet.bet}</span>
              <span className="font-mono text-[#C4B5FD] tabular-nums">{bet.mult}</span>
              <span className="font-mono font-bold text-[#4ADE80] tabular-nums w-14 text-right">
                +{bet.win.toFixed(2)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

