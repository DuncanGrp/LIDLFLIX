import { useEffect, useRef, useState } from 'react';
import { Bell, Cherry, Citrus, Gem, Sparkles, Star } from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import { MIN_BET, createOutcomes, createSeed, formatCoins } from '../../utils/casinoFair';
import { BetField, GameHistory, SeedChip } from './CasinoUi';

type SlotSymbolId = 'cherry' | 'lemon' | 'bell' | 'star' | 'gem' | 'seven';
type SlotsPhase = 'idle' | 'spinning' | 'result';

const SYMBOLS: {
  id: SlotSymbolId;
  label: string;
  weight: number;
  triple: number;
  color: string;
  tile: string;
  icon: typeof Cherry | null;
}[] = [
  { id: 'cherry', label: 'Cherry', weight: 30, triple: 8, color: 'text-[#FF6B8A]', tile: 'from-[#4A1026] to-[#26091A]', icon: Cherry },
  { id: 'lemon', label: 'Lemon', weight: 25, triple: 12, color: 'text-[#FFD34D]', tile: 'from-[#4A3A10] to-[#2A1F07]', icon: Citrus },
  { id: 'bell', label: 'Bell', weight: 20, triple: 20, color: 'text-[#FFB020]', tile: 'from-[#4A2A10] to-[#2A1607]', icon: Bell },
  { id: 'star', label: 'Star', weight: 12, triple: 30, color: 'text-[#FF9F1C]', tile: 'from-[#4A2508] to-[#2A1304]', icon: Star },
  { id: 'gem', label: 'Gem', weight: 8, triple: 50, color: 'text-[#60A5FA]', tile: 'from-[#122A4A] to-[#081626]', icon: Gem },
  { id: 'seven', label: 'Lucky 7', weight: 5, triple: 100, color: 'text-[#D8B4FE]', tile: 'from-[#3B1477] to-[#1C0938]', icon: null },
];

const SYMBOL_MAP = SYMBOLS.reduce((acc, symbol) => {
  acc[symbol.id] = symbol;
  return acc;
}, {} as Record<SlotSymbolId, (typeof SYMBOLS)[number]>);

function pickSymbol(outcome: number): SlotSymbolId {
  let cursor = outcome * 100;
  for (const symbol of SYMBOLS) {
    if (cursor < symbol.weight) return symbol.id;
    cursor -= symbol.weight;
  }
  return 'seven';
}

function randomSymbol(): SlotSymbolId {
  return SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)].id;
}

function evaluate(ids: SlotSymbolId[]): { multiplier: number; label: string } {
  if (ids[0] === ids[1] && ids[1] === ids[2]) {
    const symbol = SYMBOL_MAP[ids[0]];
    return {
      multiplier: symbol.triple,
      label: `Three ${symbol.label}${symbol.id === 'seven' ? 's — JACKPOT!' : 's'}`,
    };
  }
  const cherries = ids.filter((id) => id === 'cherry').length;
  if (cherries >= 2) return { multiplier: 1.5, label: 'Two cherries' };
  return { multiplier: 0, label: 'No win' };
}

interface LastRound {
  multiplier: number;
  profit: number;
  label: string;
  jackpot: boolean;
}

export function SlotsGame() {
  const { balance, jackpotPool, placeBet, settleBet } = useCasinoWallet();
  const [bet, setBet] = useState(50);
  const [phase, setPhase] = useState<SlotsPhase>('idle');
  const [display, setDisplay] = useState<SlotSymbolId[]>(['seven', 'cherry', 'gem']);
  const [seed, setSeed] = useState('');
  const [lastRound, setLastRound] = useState<LastRound | null>(null);
  const [winLine, setWinLine] = useState<boolean[]>([false, false, false]);
  const activeRef = useRef<{ bet: number; settled: boolean } | null>(null);
  const timersRef = useRef<number[]>([]);
  const stoppedRef = useRef<boolean[]>([false, false, false]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearTimers();
      const active = activeRef.current;
      if (active && !active.settled) {
        active.settled = true;
        settleBet('slots', active.bet, 0, 0);
      }
    };
  }, [settleBet]);

  const canBet = balance >= MIN_BET;
  const hasValidBet = bet >= MIN_BET && bet <= balance;

  function finishSpin(finalIds: SlotSymbolId[], activeBet: number, poolBefore: number, roundSeed: string) {
    const result = evaluate(finalIds);
    const basePayout = Math.floor(activeBet * result.multiplier);
    const jackpot = result.multiplier >= 100;
    settleBet('slots', activeBet, result.multiplier, basePayout);
    const totalPayout = jackpot ? basePayout + poolBefore : basePayout;
    const active = activeRef.current;
    if (active) active.settled = true;
    setDisplay(finalIds);
    setWinLine([
      finalIds[0] === finalIds[1] && finalIds[1] === finalIds[2],
      finalIds.filter((id) => id === 'cherry').length >= 2,
      finalIds[0] === finalIds[1] && finalIds[1] === finalIds[2],
    ]);
    setLastRound({
      multiplier: result.multiplier,
      profit: totalPayout - activeBet,
      label: result.label,
      jackpot,
    });
    setSeed(roundSeed);
    setPhase('result');
  }

  function spin() {
    const amount = Math.floor(bet);
    if (phase === 'spinning' || amount < MIN_BET || amount > balance) return;
    if (!placeBet(amount)) return;
    const nextSeed = createSeed();
    const outcomes = createOutcomes(`${nextSeed}:slots`, 3);
    const finalIds: SlotSymbolId[] = outcomes.map(pickSymbol);
    const poolBefore = jackpotPool;
    activeRef.current = { bet: amount, settled: false };
    stoppedRef.current = [false, false, false];
    setSeed(nextSeed);
    setLastRound(null);
    setWinLine([false, false, false]);
    setPhase('spinning');

    const cycle = window.setInterval(() => {
      setDisplay((prev) =>
        prev.map((value, index) => (stoppedRef.current[index] ? value : randomSymbol()))
      );
    }, 85);

    const stopReel = (index: number, delay: number) => {
      const id = window.setTimeout(() => {
        stoppedRef.current[index] = true;
        setDisplay((prev) => prev.map((value, i) => (i === index ? finalIds[i] : value)));
      }, delay);
      timersRef.current.push(id);
    };
    stopReel(0, 650);
    stopReel(1, 950);
    stopReel(2, 1250);

    const doneId = window.setTimeout(() => {
      window.clearInterval(cycle);
      finishSpin(finalIds, amount, poolBefore, nextSeed);
    }, 1500);
    timersRef.current.push(doneId);
  }

  let bannerTitle: string;
  let bannerText: string;
  let bannerTone = 'border-[#A855F7]/20 bg-[#090418]/60 text-[#B9ADDC]';
  if (phase === 'spinning') {
    bannerTitle = 'Spinning…';
    bannerText = 'Good luck — reels are rolling.';
  } else if (phase === 'result' && lastRound) {
    if (lastRound.jackpot) {
      bannerTitle = 'JACKPOT!';
      bannerText = `Three sevens — +${formatCoins(lastRound.profit)} coins including the whole jackpot!`;
      bannerTone = 'border-[#FFD34D]/50 bg-[#FFD34D]/10 text-[#FFE27A]';
    } else if (lastRound.multiplier > 0) {
      bannerTitle = lastRound.label;
      bannerText = `×${lastRound.multiplier.toFixed(2)} · +${formatCoins(lastRound.profit)} coins`;
      bannerTone = 'border-[#FFD34D]/35 bg-[#FFD34D]/[0.07] text-[#FFE27A]';
    } else {
      bannerTitle = 'No win';
      bannerText = 'Three matching symbols pays — give it another spin.';
      bannerTone = 'border-[#FF6B8A]/25 bg-[#FF6B8A]/10 text-[#FFA6B8]';
    }
  } else {
    bannerTitle = 'Ready to spin';
    bannerText = 'Match three symbols on the line. Three 7s wins the progressive jackpot.';
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="glass-surface rounded-3xl overflow-hidden relative">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#F59E0B] to-[#DC2626] text-[#FFF7E6] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#F7F3FF] leading-tight">Slots</p>
              <p className="text-[11px] text-[#9A89C2] truncate">Three reels · 100× jackpot on three sevens</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="block text-[9px] font-mono uppercase tracking-[0.16em] text-[#8E7DB6]">
              Jackpot pool
            </span>
            <span className="casino-gold-text font-display text-lg sm:text-xl font-extrabold tabular-nums leading-none">
              {formatCoins(jackpotPool)}
            </span>
          </div>
        </div>

        <div className="px-3 sm:px-5 py-4">
          <div className="relative rounded-2xl bg-[#070313]/85 border border-[#A855F7]/20 p-3 sm:p-5 overflow-hidden">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_0%,rgba(192,38,211,0.18),transparent_70%)]" />
            <div className="relative grid grid-cols-3 gap-2 sm:gap-4 max-w-xl mx-auto">
              {display.map((id, index) => {
                const symbol = SYMBOL_MAP[id];
                const Icon = symbol.icon;
                const spinning = phase === 'spinning' && !stoppedRef.current[index];
                const highlight = winLine[index] && phase === 'result';
                return (
                  <div
                    key={index}
                    className={`relative aspect-[4/5] rounded-2xl bg-gradient-to-b ${symbol.tile} border flex items-center justify-center overflow-hidden transition-all duration-200 ${
                      highlight
                        ? 'border-[#FFD34D] shadow-[0_0_36px_-6px_rgba(255,211,77,0.8)]'
                        : 'border-[#A855F7]/25 shadow-[inset_0_0_30px_rgba(0,0,0,0.55)]'
                    } ${spinning ? 'casino-reel-spin' : phase === 'result' ? 'casino-pop' : ''}`}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 top-1/2 h-px bg-[#FFD34D]/20"
                    />
                    {Icon ? (
                      <Icon
                        className={`w-12 h-12 sm:w-16 sm:h-16 ${symbol.color} drop-shadow-[0_6px_14px_rgba(0,0,0,0.5)]`}
                        strokeWidth={1.8}
                      />
                    ) : (
                      <span className="casino-display casino-gold-text text-5xl sm:text-6xl leading-none">
                        7
                      </span>
                    )}
                    <span className="absolute bottom-1.5 inset-x-0 text-center text-[8px] font-mono uppercase tracking-[0.14em] text-white/45">
                      {symbol.label}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="relative mt-4 flex flex-wrap items-center justify-center gap-1.5">
              {SYMBOLS.map((symbol) => (
                <span
                  key={symbol.id}
                  className="rounded-full border border-[#A855F7]/20 bg-[#120826]/70 px-2.5 py-1 font-mono text-[10px] text-[#CBBDEB]"
                >
                  {symbol.id === 'seven' ? '777' : `3× ${symbol.label.toLowerCase()}`} ×{symbol.triple}
                </span>
              ))}
              <span className="rounded-full border border-[#FFD34D]/25 bg-[#FFD34D]/10 px-2.5 py-1 font-mono text-[10px] text-[#FFD34D]">
                two cherries ×1.5
              </span>
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-5 pb-4 space-y-3">
          <div className={`rounded-2xl border px-4 py-3 ${bannerTone}`}>
            <p className="font-display text-sm font-bold">{bannerTitle}</p>
            <p className="text-xs sm:text-sm opacity-85 mt-0.5">{bannerText}</p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8E7DB6]">
              Center payline · local seed
            </span>
            <SeedChip seed={seed} />
          </div>
        </div>
      </section>

      <aside className="glass-surface rounded-3xl p-4 sm:p-5 space-y-4 h-fit">
        <div>
          <h2 className="font-display font-bold text-lg text-[#F7F3FF]">Place your bet</h2>
          <p className="text-xs text-[#9A89C2]">
            Spin the reels and match symbols. Three lucky sevens takes the whole jackpot.
          </p>
        </div>
        <BetField value={bet} onChange={setBet} balance={balance} disabled={phase === 'spinning'} />
        <button
          type="button"
          onClick={spin}
          disabled={phase === 'spinning' || !hasValidBet || !canBet}
          className="glass-cobalt w-full min-h-[52px] rounded-full px-5 font-display font-bold text-base text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {phase === 'spinning' ? 'Spinning…' : phase === 'result' ? 'Spin Again' : 'Spin Reels'}
        </button>
        {!hasValidBet && (
          <p className="text-[11px] text-[#FF9BB0]">
            {balance < MIN_BET
              ? 'Not enough coins — open your wallet for a free top-up.'
              : `Bet must be between ${MIN_BET} and ${formatCoins(balance)} coins.`}
          </p>
        )}
        <GameHistory game="slots" />
      </aside>
    </div>
  );
}
