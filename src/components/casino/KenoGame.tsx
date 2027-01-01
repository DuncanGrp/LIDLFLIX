import { useEffect, useRef, useState } from 'react';
import { Clover } from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import {
  MIN_BET,
  createSeed,
  formatCoins,
  pickUnique,
} from '../../utils/casinoFair';
import { BetField, GameHistory, SeedChip } from './CasinoUi';

type KenoPhase = 'idle' | 'drawing' | 'result';

const PICK_COUNT = 5;
const DRAW_COUNT = 20;
const KENO_PAYOUTS: Record<number, number> = { 0: 0, 1: 0, 2: 1, 3: 3, 4: 25, 5: 250 };
const PAYOUT_HINTS = [
  { matches: 2, mult: '1×' },
  { matches: 3, mult: '3×' },
  { matches: 4, mult: '25×' },
  { matches: 5, mult: '250×' },
];

interface LastRound {
  matches: number;
  multiplier: number;
  profit: number;
}

export function KenoGame() {
  const { balance, placeBet, settleBet } = useCasinoWallet();
  const [bet, setBet] = useState(50);
  const [picked, setPicked] = useState<number[]>([]);
  const [phase, setPhase] = useState<KenoPhase>('idle');
  const [drawn, setDrawn] = useState<number[]>([]);
  const [seed, setSeed] = useState('');
  const [lastRound, setLastRound] = useState<LastRound | null>(null);
  const activeRef = useRef<{ bet: number; settled: boolean } | null>(null);
  const timersRef = useRef<number[]>([]);
  const intervalRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearTimers();
      const active = activeRef.current;
      if (active && !active.settled) {
        active.settled = true;
        settleBet('keno', active.bet, 0, 0);
      }
    };
  }, [settleBet]);

  const canBet = balance >= MIN_BET;
  const hasValidBet = bet >= MIN_BET && bet <= balance;
  const drawnSet = new Set(drawn);

  function toggleNumber(num: number) {
    if (phase === 'drawing') return;
    if (phase === 'result') {
      setPhase('idle');
      setDrawn([]);
      setLastRound(null);
      setSeed('');
      setPicked([num]);
      return;
    }
    setPicked((prev) => {
      if (prev.includes(num)) return prev.filter((n) => n !== num);
      if (prev.length >= PICK_COUNT) return prev;
      return [...prev, num].sort((a, b) => a - b);
    });
  }

  function quickPick() {
    if (phase === 'drawing') return;
    if (phase === 'result') {
      setPhase('idle');
      setDrawn([]);
      setLastRound(null);
      setSeed('');
    }
    const picks = pickUnique(createSeed(), 80, PICK_COUNT).map((n) => n + 1);
    setPicked(picks.sort((a, b) => a - b));
  }

  function clearPicks() {
    if (phase === 'drawing') return;
    if (phase === 'result') {
      setPhase('idle');
      setDrawn([]);
      setLastRound(null);
      setSeed('');
    }
    setPicked([]);
  }

  function drawNumbers() {
    const amount = Math.floor(bet);
    if (phase === 'drawing' || picked.length !== PICK_COUNT) return;
    if (amount < MIN_BET || amount > balance) return;
    if (!placeBet(amount)) return;
    const nextSeed = createSeed();
    const draw = pickUnique(`${nextSeed}:keno`, 80, DRAW_COUNT).map((n) => n + 1);
    activeRef.current = { bet: amount, settled: false };
    setSeed(nextSeed);
    setLastRound(null);
    setDrawn([]);
    setPhase('drawing');

    let cursor = 0;
    intervalRef.current = window.setInterval(() => {
      cursor += 1;
      setDrawn([...draw.slice(0, Math.min(cursor, DRAW_COUNT))].sort((a, b) => a - b));
      if (cursor >= DRAW_COUNT - 2) {
        if (intervalRef.current !== null) {
          window.clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
      }
    }, 45);

    const id = window.setTimeout(() => {
      clearTimers();
      const matches = picked.filter((n) => draw.includes(n)).length;
      const multiplier = KENO_PAYOUTS[matches] ?? 0;
      const payout = Math.floor(amount * multiplier);
      activeRef.current = { bet: amount, settled: true };
      settleBet('keno', amount, multiplier, payout);
      setDrawn([...draw].sort((a, b) => a - b));
      setLastRound({ matches, multiplier, profit: payout - amount });
      setPhase('result');
    }, 850);
    timersRef.current.push(id);
  }

  let bannerTitle: string;
  let bannerText: string;
  let bannerTone = 'border-[#A855F7]/20 bg-[#090418]/60 text-[#B9ADDC]';
  if (phase === 'drawing') {
    bannerTitle = 'Drawing numbers…';
    bannerText = '20 of 80 balls are on their way.';
  } else if (phase === 'result' && lastRound) {
    if (lastRound.multiplier > 0) {
      bannerTitle = `${lastRound.matches} match${lastRound.matches === 1 ? '' : 'es'} — ×${lastRound.multiplier.toFixed(0)}`;
      bannerText = `+${formatCoins(lastRound.profit)} coins`;
      bannerTone = 'border-[#FFD34D]/35 bg-[#FFD34D]/[0.07] text-[#FFE27A]';
    } else {
      bannerTitle = `${lastRound.matches} match${lastRound.matches === 1 ? '' : 'es'} — no win`;
      bannerText = `Lost ${formatCoins(-lastRound.profit)} coins. Two or more matches pays.`;
      bannerTone = 'border-[#FF6B8A]/25 bg-[#FF6B8A]/10 text-[#FFA6B8]';
    }
  } else if (picked.length === PICK_COUNT) {
    bannerTitle = 'Lucky numbers locked';
    bannerText = 'Hit Draw Numbers to run the draw.';
  } else {
    bannerTitle = 'Pick your numbers';
    bannerText = `Choose ${PICK_COUNT} numbers from 1 to 80, then run the draw.`;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="glass-surface rounded-3xl overflow-hidden relative">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#22D3EE] to-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Clover className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#F7F3FF] leading-tight">Keno</p>
              <p className="text-[11px] text-[#9A89C2] truncate">Pick 5 numbers · 20 balls drawn</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="block text-[9px] font-mono uppercase tracking-[0.16em] text-[#8E7DB6]">
              Picked
            </span>
            <span className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums leading-none text-[#F7F3FF]">
              {picked.length}/{PICK_COUNT}
            </span>
          </div>
        </div>

        <div className="px-3 sm:px-5 py-4">
          <div className="relative rounded-2xl bg-[#070313]/85 border border-[#A855F7]/20 p-2.5 sm:p-4">
            <div className="grid grid-cols-8 sm:grid-cols-10 gap-1 sm:gap-1.5">
              {Array.from({ length: 80 }, (_, index) => {
                const num = index + 1;
                const isPicked = picked.includes(num);
                const isDrawn = drawnSet.has(num);
                const isMatch = isPicked && isDrawn;
                const isPickedMiss = isPicked && phase === 'result' && !isDrawn;
                let cls =
                  'border-[#A855F7]/15 bg-[#120826]/70 text-[#B9ADDC] hover:border-[#C084FC]/60 hover:text-white';
                if (isMatch) {
                  cls =
                    'border-[#FFD34D] bg-gradient-to-br from-[#FFE27A] to-[#FFA51F] text-[#1A0B2E] shadow-[0_0_18px_-4px_rgba(255,211,77,0.9)] casino-pop';
                } else if (isDrawn) {
                  cls = 'border-[#C026D3]/60 bg-[#C026D3]/30 text-white';
                } else if (isPickedMiss) {
                  cls = 'border-[#FF6B8A]/50 bg-[#FF6B8A]/15 text-[#FFC2CE]';
                } else if (isPicked) {
                  cls = 'border-[#C084FC] bg-gradient-to-br from-[#7C3AED] to-[#C026D3] text-white shadow-[0_0_16px_-5px_rgba(192,132,252,0.9)]';
                }
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => toggleNumber(num)}
                    disabled={phase === 'drawing'}
                    aria-pressed={isPicked}
                    className={`aspect-square sm:aspect-auto sm:h-9 rounded-lg border font-mono text-[11px] sm:text-xs font-bold tabular-nums transition-all cursor-pointer disabled:cursor-default ${cls}`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <span className="text-[9px] font-mono uppercase tracking-[0.14em] text-[#8E7DB6] mr-1">
                Payouts
              </span>
              {PAYOUT_HINTS.map((hint) => (
                <span
                  key={hint.matches}
                  className="rounded-full border border-[#A855F7]/20 bg-[#120826]/70 px-2 py-0.5 font-mono text-[10px] text-[#CBBDEB]"
                >
                  {hint.matches} matches ×{hint.mult.replace('×', '')}
                </span>
              ))}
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
              80 numbers · 20 drawn · local seed
            </span>
            <SeedChip seed={seed} />
          </div>
        </div>
      </section>

      <aside className="glass-surface rounded-3xl p-4 sm:p-5 space-y-4 h-fit">
        <div>
          <h2 className="font-display font-bold text-lg text-[#F7F3FF]">Place your bet</h2>
          <p className="text-xs text-[#9A89C2]">
            Pick five lucky numbers. Match two or more of the twenty drawn to win.
          </p>
        </div>
        <BetField value={bet} onChange={setBet} balance={balance} disabled={phase === 'drawing'} />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={quickPick}
            disabled={phase === 'drawing'}
            className="h-10 rounded-full glass-control text-xs font-bold text-[#D8CDF2] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Quick Pick
          </button>
          <button
            type="button"
            onClick={clearPicks}
            disabled={phase === 'drawing' || picked.length === 0}
            className="h-10 rounded-full glass-control text-xs font-bold text-[#D8CDF2] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Clear
          </button>
        </div>
        <button
          type="button"
          onClick={drawNumbers}
          disabled={
            phase === 'drawing' || picked.length !== PICK_COUNT || !hasValidBet || !canBet
          }
          className="glass-cobalt w-full min-h-[52px] rounded-full px-5 font-display font-bold text-base text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {phase === 'drawing'
            ? 'Drawing…'
            : phase === 'result'
              ? 'Play Again'
              : picked.length === PICK_COUNT
                ? 'Draw Numbers'
                : `Pick ${PICK_COUNT - picked.length} more`}
        </button>
        {phase === 'result' && (
          <button
            type="button"
            onClick={() => {
              setPhase('idle');
              setDrawn([]);
              setLastRound(null);
              setSeed('');
              setPicked([]);
            }}
            className="w-full text-[11px] font-semibold text-[#B9ADDC] hover:text-white cursor-pointer"
          >
            Clear board for a fresh ticket
          </button>
        )}
        {!hasValidBet && (
          <p className="text-[11px] text-[#FF9BB0]">
            {balance < MIN_BET
              ? 'Not enough coins — open your wallet for a free top-up.'
              : `Bet must be between ${MIN_BET} and ${formatCoins(balance)} coins.`}
          </p>
        )}
        <GameHistory game="keno" />
      </aside>
    </div>
  );
}
