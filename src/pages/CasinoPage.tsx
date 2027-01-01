import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  Clover,
  Coins,
  Crown,
  Gift,
  Home,
  Lock,
  Plus,
  Rocket,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  Tv,
  User,
  type LucideIcon,
} from 'lucide-react';
import { CasinoWalletModal } from '../components/casino/CasinoWalletModal';
import { BlackjackGame } from '../components/casino/BlackjackGame';
import { CasinoHome } from '../components/casino/CasinoHome';
import {
  JackpotView,
  LeaderboardView,
  LiveCasinoView,
  RewardsView,
  SettingsView,
} from '../components/casino/CasinoViews';
import { ChickenRunGame } from '../components/casino/ChickenRunGame';
import { CrashGame } from '../components/casino/CrashGame';
import { DiceGame } from '../components/casino/DiceGame';
import { KenoGame } from '../components/casino/KenoGame';
import { MinesGame } from '../components/casino/MinesGame';
import { PlinkoGame } from '../components/casino/PlinkoGame';
import { RouletteGame } from '../components/casino/RouletteGame';
import { SlotsGame } from '../components/casino/SlotsGame';
import { WheelGame } from '../components/casino/WheelGame';
import { CasinoWalletProvider, useCasinoWallet } from '../context/CasinoWalletContext';
import {
  isCasinoGameId,
  type CasinoGameId,
  type CasinoPageId,
} from '../types/casino';
import { FAUCET_THRESHOLD, formatCoins } from '../utils/casinoFair';
import { CASINO_GAME_MAP, CASINO_PAGE_TITLES } from '../utils/casinoGames';

interface CasinoPageProps {
  page?: CasinoPageId;
  onNavigate: (page: CasinoPageId) => void;
  onEnterSite: () => void;
}

const NAV_ITEMS: { id: CasinoPageId; label: string; icon: LucideIcon }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'slots', label: 'Slots', icon: Clover },
  { id: 'crash', label: 'Crash', icon: Rocket },
  { id: 'live', label: 'Live Casino', icon: Tv },
  { id: 'jackpot', label: 'Jackpot', icon: Trophy },
  { id: 'rewards', label: 'Rewards', icon: Gift },
  { id: 'leaderboard', label: 'Leaderboard', icon: TrendingUp },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function CasinoPage({ page = 'home', onNavigate, onEnterSite }: CasinoPageProps) {
  useEffect(() => {
    document.title =
      page === 'home'
        ? 'LIDLFLIX Casino — Free Play-Money Games'
        : `LIDLFLIX Casino — ${CASINO_PAGE_TITLES[page]}`;
  }, [page]);

  return (
    <CasinoWalletProvider>
      <CasinoShell page={page} onNavigate={onNavigate} onEnterSite={onEnterSite} />
    </CasinoWalletProvider>
  );
}

interface CasinoShellProps {
  page: CasinoPageId;
  onNavigate: (page: CasinoPageId) => void;
  onEnterSite: () => void;
}

function CasinoShell({ page, onNavigate, onEnterSite }: CasinoShellProps) {
  const [walletOpen, setWalletOpen] = useState(false);
  const openWallet = () => setWalletOpen(true);

  let content: ReactNode;
  if (page === 'home') {
    content = <CasinoHome onNavigate={onNavigate} onOpenWallet={openWallet} />;
  } else if (isCasinoGameId(page)) {
    content = <GameView game={page} onNavigate={onNavigate} />;
  } else if (page === 'live') {
    content = (
      <LiveCasinoView onNavigate={onNavigate} onEnterSite={onEnterSite} onOpenWallet={openWallet} />
    );
  } else if (page === 'jackpot') {
    content = (
      <JackpotView onNavigate={onNavigate} onEnterSite={onEnterSite} onOpenWallet={openWallet} />
    );
  } else if (page === 'rewards') {
    content = (
      <RewardsView onNavigate={onNavigate} onEnterSite={onEnterSite} onOpenWallet={openWallet} />
    );
  } else if (page === 'leaderboard') {
    content = (
      <LeaderboardView
        onNavigate={onNavigate}
        onEnterSite={onEnterSite}
        onOpenWallet={openWallet}
      />
    );
  } else {
    content = (
      <SettingsView onNavigate={onNavigate} onEnterSite={onEnterSite} onOpenWallet={openWallet} />
    );
  }

  return (
    <div className="casino-root relative min-h-screen text-[#F7F3FF] antialiased selection:bg-[#7C3AED] selection:text-white">
      <div className="casino-bg" aria-hidden="true" />
      <div className="relative z-10 mx-auto flex w-full max-w-[1560px] gap-4 p-3 sm:p-4 lg:gap-5 lg:p-5">
        <CasinoSidebar
          page={page}
          onNavigate={onNavigate}
          onOpenWallet={openWallet}
          onEnterSite={onEnterSite}
        />
        <div className="min-w-0 flex-1 space-y-3 sm:space-y-4">
          <CasinoTopbar
            onNavigate={onNavigate}
            onOpenWallet={openWallet}
            onOpenSettings={() => onNavigate('settings')}
          />
          <MobileNav page={page} onNavigate={onNavigate} />
          <main className="min-w-0">{content}</main>
          <CasinoFooter onEnterSite={onEnterSite} />
        </div>
      </div>
      <CasinoWalletModal open={walletOpen} onClose={() => setWalletOpen(false)} />
    </div>
  );
}

function CasinoLogo({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <span className="flex items-center gap-2">
        <Crown className="w-6 h-6 text-[#FFD34D] fill-[#FFD34D]/25" />
        <span className="flex flex-col leading-none">
          <span className="font-display text-[8px] font-bold tracking-[0.26em] text-[#FFD34D] uppercase">
            LIDLFLIX
          </span>
          <span className="casino-display text-base text-white">Casino</span>
        </span>
      </span>
    );
  }
  return (
    <span className="flex flex-col items-center gap-1.5">
      <Crown className="w-10 h-10 text-[#FFD34D] fill-[#FFD34D]/25 drop-shadow-[0_0_16px_rgba(255,211,77,0.45)]" />
      <span className="font-display text-[9px] font-bold tracking-[0.3em] text-[#FFD34D] uppercase">
        LIDLFLIX
      </span>
      <span className="casino-display text-[22px] leading-none text-white tracking-wide">
        Casino
      </span>
    </span>
  );
}

function CasinoSidebar({
  page,
  onNavigate,
  onOpenWallet,
  onEnterSite,
}: {
  page: CasinoPageId;
  onNavigate: (page: CasinoPageId) => void;
  onOpenWallet: () => void;
  onEnterSite: () => void;
}) {
  const { balance } = useCasinoWallet();
  const lowBalance = balance < FAUCET_THRESHOLD;

  return (
    <aside className="casino-sidebar-glow hidden lg:flex lg:flex-col lg:w-[228px] shrink-0 sticky lg:top-5 lg:h-[calc(100vh-2.5rem)] rounded-3xl border border-[#A855F7]/25 bg-[linear-gradient(180deg,#170B33_0%,#0C0520_100%)] p-4">
      <button
        type="button"
        onClick={() => onNavigate('home')}
        aria-label="LIDLFLIX Casino home"
        className="py-2 flex justify-center cursor-pointer"
      >
        <CasinoLogo />
      </button>

      <nav className="mt-4 flex-1 space-y-1 overflow-y-auto no-scrollbar" aria-label="Casino navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center gap-3 rounded-xl px-3.5 h-11 text-sm font-bold transition-all cursor-pointer ${
                active
                  ? 'glass-cobalt text-white'
                  : 'text-[#B9ADDC] hover:bg-[#7C3AED]/15 hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#C084FC]'}`}
              />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="mt-4 space-y-2">
        <button
          type="button"
          onClick={onOpenWallet}
          className="glass-cobalt relative w-full h-12 rounded-2xl inline-flex items-center justify-center gap-2 font-display font-bold text-sm text-white cursor-pointer"
        >
          <Coins className="w-4 h-4" />
          Get Coins
          {lowBalance && (
            <span
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#FF6B8A] motion-safe:animate-pulse"
              aria-hidden="true"
            />
          )}
        </button>
        <button
          type="button"
          onClick={onEnterSite}
          className="glass-control w-full h-10 rounded-xl inline-flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#E9D5FF] hover:text-[#FFD34D] cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5 text-[#FFD34D]" />
          Enter LIDLFLIX
        </button>
        <p className="text-center text-[9px] font-mono uppercase tracking-[0.14em] text-[#8E7DB6]">
          Play money only
        </p>
      </div>
    </aside>
  );
}

function CasinoTopbar({
  onNavigate,
  onOpenWallet,
  onOpenSettings,
}: {
  onNavigate: (page: CasinoPageId) => void;
  onOpenWallet: () => void;
  onOpenSettings: () => void;
}) {
  const { balance } = useCasinoWallet();
  const lowBalance = balance < FAUCET_THRESHOLD;

  return (
    <header className="flex items-center justify-between gap-3 min-h-[48px]">
      <button
        type="button"
        onClick={() => onNavigate('home')}
        aria-label="LIDLFLIX Casino home"
        className="lg:hidden cursor-pointer"
      >
        <CasinoLogo compact />
      </button>
      <div className="hidden lg:flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.18em] text-[#8E7DB6]">
        <Sparkles className="w-3.5 h-3.5 text-[#C084FC]" />
        Free play-money arcade · virtual coins
      </div>

      <div className="flex items-center gap-2 ml-auto">
        <div className="glass-control rounded-full h-10 flex items-center gap-1 pl-1 pr-1">
          <button
            type="button"
            onClick={onOpenWallet}
            aria-label={`Open wallet, balance ${formatCoins(balance)} coins`}
            className="flex items-center gap-2 h-8 rounded-full pl-0.5 pr-2 cursor-pointer"
          >
            <span className="relative w-7 h-7 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#C026D3] text-white flex items-center justify-center shrink-0">
              <Coins className="w-3.5 h-3.5" />
              {lowBalance && (
                <span
                  className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#FF6B8A] border border-[#120726]"
                  aria-hidden="true"
                />
              )}
            </span>
            <span className="font-display text-sm font-bold tabular-nums text-[#F7F3FF]">
              {formatCoins(balance)}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenWallet}
            aria-label="Get coins"
            className="glass-cobalt w-8 h-8 rounded-full flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="w-10 h-10 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#4C1D95] border border-[#C084FC]/40 text-white flex items-center justify-center hover:brightness-110 transition cursor-pointer shrink-0"
        >
          <User className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}

function MobileNav({
  page,
  onNavigate,
}: {
  page: CasinoPageId;
  onNavigate: (page: CasinoPageId) => void;
}) {
  return (
    <nav
      className="-mx-1 px-1 lg:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
      aria-label="Casino navigation"
    >
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = page === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            aria-current={active ? 'page' : undefined}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-full h-9 px-3.5 text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
              active
                ? 'glass-cobalt text-white'
                : 'glass-control text-[#C9BCE8] hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}

function GameView({
  game,
  onNavigate,
}: {
  game: CasinoGameId;
  onNavigate: (page: CasinoPageId) => void;
}) {
  const meta = CASINO_GAME_MAP[game];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="mb-1 inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-[0.16em] text-[#9B7ED6] hover:text-[#FFD34D] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3 h-3" />
            Lobby
          </button>
          <h1 className="casino-display text-2xl sm:text-3xl text-white leading-none">
            {meta.label}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-[#B9ADDC]">{meta.tagline}</p>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#A855F7]/25 bg-[#7C3AED]/10 px-3 py-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-[#C4B5FD]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#FFD34D]" />
          Play money · local seed
        </span>
      </div>

      {game === 'crash' && <CrashGame key="crash" />}
      {game === 'chicken' && <ChickenRunGame key="chicken" />}
      {game === 'slots' && <SlotsGame key="slots" />}
      {game === 'roulette' && <RouletteGame key="roulette" />}
      {game === 'blackjack' && <BlackjackGame key="blackjack" />}
      {game === 'mines' && <MinesGame key="mines" />}
      {game === 'dice' && <DiceGame key="dice" />}
      {game === 'plinko' && <PlinkoGame key="plinko" />}
      {game === 'keno' && <KenoGame key="keno" />}
      {game === 'wheel' && <WheelGame key="wheel" />}
    </div>
  );
}

function CasinoFooter({ onEnterSite }: { onEnterSite: () => void }) {
  return (
    <footer className="relative z-10 rounded-3xl border border-[#A855F7]/20 bg-[#0A0418]/80 px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center gap-4 sm:justify-between">
      <div className="space-y-1.5 max-w-2xl">
        <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.18em] text-[#FFD34D]">
          <ShieldCheck className="w-3.5 h-3.5" />
          Play-money entertainment only
        </div>
        <p className="text-xs text-[#8E7DB6] leading-relaxed">
          LIDLFLIX Casino uses virtual coins and never handles real money. Coins cannot be
          purchased, sold, withdrawn or exchanged for anything of value. Your balance and history
          stay in this browser.
        </p>
      </div>
      <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onEnterSite}
          className="glass-control rounded-full h-11 px-5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-[#F7F3FF] hover:text-[#FFD34D] cursor-pointer"
        >
          <Lock className="w-4 h-4 text-[#FFD34D]" />
          Enter LIDLFLIX
          <ArrowRight className="w-4 h-4" />
        </button>
        <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#6A5B93]">
          Private access · key required
        </span>
      </div>
    </footer>
  );
}
