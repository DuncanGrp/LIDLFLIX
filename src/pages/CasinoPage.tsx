import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bird,
  Bomb,
  ChevronRight,
  Coins,
  Lock,
  Rocket,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { CasinoWalletModal } from '../components/casino/CasinoWalletModal';
import { ChickenRunGame } from '../components/casino/ChickenRunGame';
import { CrashGame } from '../components/casino/CrashGame';
import { MinesGame } from '../components/casino/MinesGame';
import {
  CasinoWalletProvider,
  useCasinoWallet,
  type CasinoGameId,
} from '../context/CasinoWalletContext';
import { FAUCET_THRESHOLD, formatCoins } from '../utils/casinoFair';

interface CasinoPageProps {
  game?: CasinoGameId;
  onSelectGame: (game: CasinoGameId) => void;
  onEnterSite: () => void;
}

interface GameMeta {
  label: string;
  blurb: string;
  icon: LucideIcon;
  iconTile: string;
}

const GAME_ORDER: CasinoGameId[] = ['crash', 'chicken', 'mines'];

const GAME_META: Record<CasinoGameId, GameMeta> = {
  crash: {
    label: 'Crash',
    blurb: 'Watch the multiplier climb in real time. Bank it before the rocket bursts.',
    icon: Rocket,
    iconTile: 'from-[#FF3B4E] to-[#FF8A3D] text-[#FFFDF8]',
  },
  chicken: {
    label: 'Chicken Run',
    blurb: 'Hop lane by lane for rising multipliers — stop any time you like.',
    icon: Bird,
    iconTile: 'from-[#FFC857] to-[#FF9A3D] text-[#1A1206]',
  },
  mines: {
    label: 'Mines',
    blurb: 'Pick your mine count, reveal safe tiles and cash out on a streak.',
    icon: Bomb,
    iconTile: 'from-[#2E9E7D] to-[#1F4D3C] text-[#F8F7F3]',
  },
};

export function CasinoPage({ game = 'crash', onSelectGame, onEnterSite }: CasinoPageProps) {
  useEffect(() => {
    document.title = `LIDLFLIX Play — ${GAME_META[game].label}`;
  }, [game]);

  return (
    <CasinoWalletProvider>
      <CasinoShell game={game} onSelectGame={onSelectGame} onEnterSite={onEnterSite} />
    </CasinoWalletProvider>
  );
}

interface CasinoShellProps {
  game: CasinoGameId;
  onSelectGame: (game: CasinoGameId) => void;
  onEnterSite: () => void;
}

function CasinoShell({ game, onSelectGame, onEnterSite }: CasinoShellProps) {
  const [walletOpen, setWalletOpen] = useState(false);

  return (
    <div className="relative min-h-screen flex flex-col text-[#F8F7F3] antialiased selection:bg-[#FF3B4E] selection:text-[#FFFDF8]">
      <div className="apple-glass-backdrop" aria-hidden="true" />
      <CasinoHeader
        game={game}
        onSelectGame={onSelectGame}
        onEnterSite={onEnterSite}
        onOpenWallet={() => setWalletOpen(true)}
      />

      <main className="relative z-10 flex-1">
        <CasinoHero game={game} onSelectGame={onSelectGame} />
        <section className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-10 sm:pb-14">
          {game === 'crash' && <CrashGame key="crash" />}
          {game === 'chicken' && <ChickenRunGame key="chicken" />}
          {game === 'mines' && <MinesGame key="mines" />}
        </section>
      </main>

      <CasinoFooter onEnterSite={onEnterSite} />
      <CasinoWalletModal open={walletOpen} onClose={() => setWalletOpen(false)} />
    </div>
  );
}

function GameTab({
  id,
  active,
  onSelect,
}: {
  id: CasinoGameId;
  active: boolean;
  onSelect: (game: CasinoGameId) => void;
}) {
  const meta = GAME_META[id];
  const Icon = meta.icon;
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      aria-current={active ? 'page' : undefined}
      className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
        active
          ? 'glass-cobalt text-[#FFFDF8]'
          : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      {meta.label}
    </button>
  );
}

function CasinoHeader({
  game,
  onSelectGame,
  onEnterSite,
  onOpenWallet,
}: {
  game: CasinoGameId;
  onSelectGame: (game: CasinoGameId) => void;
  onEnterSite: () => void;
  onOpenWallet: () => void;
}) {
  const { balance } = useCasinoWallet();
  const lowBalance = balance < FAUCET_THRESHOLD;

  return (
    <header className="sticky top-0 z-40 glass-bar border-b border-[#F8F7F3]/[0.08] shadow-[0_12px_34px_-24px_rgba(0,0,0,0.9)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-3">
        <div className="shrink-0">
          <BrandMark size="md" />
        </div>
        <nav className="hidden md:flex items-center gap-1.5 lg:gap-2 ml-4" aria-label="Casino games">
          {GAME_ORDER.map((id) => (
            <GameTab key={id} id={id} active={id === game} onSelect={onSelectGame} />
          ))}
        </nav>
        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={onOpenWallet}
            aria-label="Open wallet"
            className="glass-control rounded-full h-10 pl-2 pr-3 inline-flex items-center gap-2 cursor-pointer"
          >
            <span className="w-7 h-7 rounded-full bg-[#FFC857]/15 text-[#FFC857] flex items-center justify-center shrink-0">
              <Coins className="w-3.5 h-3.5" />
            </span>
            <span className="font-display text-sm font-bold tabular-nums text-[#F8F7F3]">
              {formatCoins(balance)}
            </span>
            {lowBalance && (
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#FF3B4E] motion-safe:animate-pulse"
                aria-hidden="true"
              />
            )}
          </button>
          <button
            type="button"
            onClick={onEnterSite}
            aria-label="Enter LIDLFLIX"
            className="glass-control rounded-full h-10 px-3 sm:px-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#F8F7F3] hover:text-[#FFC857] cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-[#FFC857]" />
            <span className="hidden sm:inline">Enter LIDLFLIX</span>
          </button>
        </div>
      </div>
      <div
        className="md:hidden border-t border-[#F8F7F3]/[0.06] px-4 py-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        aria-label="Casino games"
      >
        {GAME_ORDER.map((id) => (
          <GameTab key={id} id={id} active={id === game} onSelect={onSelectGame} />
        ))}
      </div>
    </header>
  );
}

function CasinoHero({
  game,
  onSelectGame,
}: {
  game: CasinoGameId;
  onSelectGame: (game: CasinoGameId) => void;
}) {
  return (
    <section className="relative overflow-hidden border-b border-[#F8F7F3]/[0.06]">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute -top-28 left-[6%] w-[420px] h-[420px] rounded-full bg-[#FF3B4E]/10 blur-3xl" />
        <div className="absolute -top-20 right-[4%] w-[380px] h-[380px] rounded-full bg-[#FFC857]/[0.08] blur-3xl" />
      </div>
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-5 sm:pb-6">
        <div className="max-w-4xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FFC857]/25 bg-[#FFC857]/[0.07] px-3 py-1 text-[10px] sm:text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-[#FFC857]">
            <Sparkles className="w-3 h-3" />
            LIDLFLIX Play · Free coin arcade
          </span>
          <h1 className="mt-3 font-display text-[28px] sm:text-4xl lg:text-[42px] font-extrabold leading-[1.04] tracking-[-0.04em] text-[#F8F7F3]">
            Pick a game.{' '}
            <span className="brand-flix block sm:inline">Chase the multiplier.</span>
          </h1>
          <p className="mt-3 max-w-2xl text-xs sm:text-sm text-[#A9B0C4] leading-relaxed">
            Three fast play-money games with free virtual coins — no deposits, no withdrawals,
            just the rush and a daily top-up.
          </p>
        </div>

        <div className="mt-5 hidden sm:grid gap-2.5 sm:grid-cols-3">
          {GAME_ORDER.map((id) => {
            const meta = GAME_META[id];
            const Icon = meta.icon;
            const active = id === game;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectGame(id)}
                aria-current={active ? 'page' : undefined}
                className={`group text-left rounded-2xl p-3.5 flex items-start gap-3 transition-all cursor-pointer ${
                  active ? 'glass-surface ring-1 ring-[#FFC857]/55' : 'glass-surface-interactive'
                }`}
              >
                <span
                  className={`w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center shrink-0 ${meta.iconTile}`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-[#F8F7F3]">
                      {meta.label}
                    </span>
                    {active ? (
                      <span className="rounded-full border border-[#FFC857]/40 bg-[#FFC857]/15 px-2 py-0.5 text-[9px] font-mono font-bold uppercase tracking-[0.14em] text-[#FFC857]">
                        Playing
                      </span>
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#6F768A] group-hover:text-[#FFC857] transition-colors" />
                    )}
                  </span>
                  <span className="mt-1 block text-[11px] text-[#A9B0C4] leading-relaxed">
                    {meta.blurb}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function CasinoFooter({ onEnterSite }: { onEnterSite: () => void }) {
  return (
    <footer className="relative z-10 border-t border-[#F8F7F3]/[0.08] bg-[#04050B]/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col sm:flex-row sm:items-center gap-5 sm:justify-between">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.18em] text-[#FFC857]">
            <ShieldCheck className="w-3.5 h-3.5" />
            Play-money entertainment only
          </div>
          <p className="text-xs text-[#878EA3] leading-relaxed">
            LIDLFLIX Play uses virtual coins and never handles real money. Coins cannot be
            purchased, sold, withdrawn or exchanged for anything of value. Your balance and history
            stay in this browser.
          </p>
        </div>
        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onEnterSite}
            className="glass-control rounded-full h-11 px-5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-[#F8F7F3] hover:text-[#FFC857] cursor-pointer"
          >
            <Lock className="w-4 h-4 text-[#FFC857]" />
            Enter LIDLFLIX
            <ArrowRight className="w-4 h-4" />
          </button>
          <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#565C6E]">
            Private access · key required
          </span>
        </div>
      </div>
    </footer>
  );
}
