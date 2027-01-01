import { useEffect, useRef, useState } from 'react';
import { CircleDot } from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import { MIN_BET, createOutcomes, createSeed, formatCoins } from '../../utils/casinoFair';
import { BetField, GameHistory, SeedChip } from './CasinoUi';

type PlinkoPhase = 'idle' | 'dropping' | 'result';

const ROWS = 8;
const MULTIPLIERS = [12, 3, 1.4, 0.6, 0.3, 0.6, 1.4, 3, 12];

const BUCKET_STYLES = [
  'from-[#F59E0B] to-[#B45309] text-[#FFF7E6]',
  'from-[#EF4444] to-[#991B1B] text-white',
  'from-[#EC4899] to-[#9D174D] text-white',
  'from-[#8B5CF6] to-[#5B21B6] text-white',
  'from-[#3B82F6] to-[#1E3A8A] text-white',
  'from-[#8B5CF6] to-[#5B21B6] text-white',
  'from-[#EC4899] to-[#9D174D] text-white',
  'from-[#EF4444] to-[#991B1B] text-white',
  'from-[#F59E0B] to-[#B45309] text-[#FFF7E6]',
];

interface LastRound {
  bucket: number;
  multiplier: number;
  won: boolean;
  profit: number;
}

export function PlinkoGame() {
  const { balance, placeBet, settleBet } = useCasinoWallet();
  const [bet, setBet] = useState(50);
  const [phase, setPhase] = useState<PlinkoPhase>('idle');
  const [ball, setBall] = useState<{ x: number; y: number } | null>(null);
  const [landing, setLanding] = useState<number | null>(null);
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
        settleBet('plinko', active.bet, 0, 0);
      }
    };
  }, [settleBet]);

  const canBet = balance >= MIN_BET;
  const hasValidBet = bet >= MIN_BET && bet <= balance;

  function dropBall() {
    const amount = Math.floor(bet);
    if (phase === 'dropping' || amount < MIN_BET || amount > balance) return;
    if (!placeBet(amount)) return;
    const nextSeed = createSeed();
    const outcomes = createOutcomes(`${nextSeed}:plinko`, ROWS);
    const rights: number[] = outcomes.map((u) => (u < 0.5 ? 0 : 1));
    const finalBucket = rights.reduce((sum, step) => sum + step, 0);
    activeRef.current = { bet: amount, settled: false };
    setSeed(nextSeed);
    setLastRound(null);
    setLanding(null);
    setPhase('dropping');
    setBall({ x: 50, y: 4 });

    let step = 0;
    let rightsSoFar = 0;
    intervalRef.current = window.setInterval(() => {
      step += 1;
      rightsSoFar += rights[step - 1];
      const x = 50 + (2 * rightsSoFar - step) * (50 / (ROWS + 1));
      const y = step >= ROWS ? 87 : 6 + (step - 1) * 9.4;
      setBall({ x, y });
      if (step >= ROWS) {
        if (intervalRef.current !== null) {
          window.clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        const id = window.setTimeout(() => {
          const multiplier = MULTIPLIERS[finalBucket];
          const payout = Math.floor(amount * multiplier);
          activeRef.current = { bet: amount, settled: true };
          settleBet('plinko', amount, multiplier, payout);
          setLanding(finalBucket);
          setLastRound({
            bucket: finalBucket,
            multiplier,
            won: multiplier >= 1,
            profit: payout - amount,
          });
          setPhase('result');
        }, 180);
        timersRef.current.push(id);
      }
    }, 95);
  }

  const displayMult = phase === 'dropping' ? '…' : landMult(phase, lastRound);

  let bannerTitle: string;
  let bannerText: string;
  let bannerTone = 'border-[#A855F7]/20 bg-[#090418]/60 text-[#B9ADDC]';
  if (phase === 'dropping') {
    bannerTitle = 'Dropping…';
    bannerText = 'Watch the ball bounce down the pegs.';
  } else if (phase === 'result' && lastRound) {
    bannerTitle = `Landed on ×${lastRound.multiplier.toFixed(2)}`;
    bannerText =
      lastRound.profit >= 0
        ? `+${formatCoins(lastRound.profit)} coins`
        : `−${formatCoins(-lastRound.profit)} coins`;
    bannerTone =
      lastRound.profit >= 0
        ? 'border-[#FFD34D]/35 bg-[#FFD34D]/[0.07] text-[#FFE27A]'
        : 'border-[#FF6B8A]/25 bg-[#FF6B8A]/10 text-[#FFA6B8]';
  } else {
    bannerTitle = 'Ready to drop';
    bannerText = 'Edge buckets pay up to ×12 — the center pays ×0.3.';
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="glass-surface rounded-3xl overflow-hidden relative">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#C026D3] to-[#7C3AED] text-white flex items-center justify-center shrink-0">
              <CircleDot className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#F7F3FF] leading-tight">Plinko</p>
              <p className="text-[11px] text-[#9A89C2] truncate">8 rows · bounce into a multiplier</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="block text-[9px] font-mono uppercase tracking-[0.16em] text-[#8E7DB6]">
              Last drop
            </span>
            <span className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums leading-none text-[#FFD34D]">
              {displayMult}
            </span>
          </div>
        </div>

        <div className="px-3 sm:px-5 py-4">
          <div className="relative mx-auto max-w-[560px] rounded-2xl bg-[#070313]/85 border border-[#A855F7]/20 px-3 sm:px-5 pt-2 pb-4 overflow-hidden">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_0%,rgba(124,58,237,0.2),transparent_70%)]" />
            <div className="relative h-[330px] sm:h-[380px]">
              {Array.from({ length: ROWS }, (_, rowIndex) => {
                const row = rowIndex + 1;
                const top = 6 + rowIndex * 9.4;
                return Array.from({ length: row }, (_, pegIndex) => {
                  const left = ((pegIndex + 1) / (row + 1)) * 100;
                  return (
                    <span
                      key={`${row}-${pegIndex}`}
                      aria-hidden="true"
                      className="absolute w-1.5 h-1.5 rounded-full bg-[#C4B5FD] shadow-[0_0_8px_rgba(192,132,252,0.9)]"
                      style={{ left: `${left}%`, top: `${top}%`, transform: 'translate(-50%, -50%)' }}
                    />
                  );
                });
              })}
              {ball && (
                <span
                  aria-hidden="true"
                  className="absolute w-3.5 h-3.5 rounded-full bg-gradient-to-br from-[#FFE27A] to-[#F59E0B] shadow-[0_0_16px_rgba(255,211,77,0.95)] border border-white/60 z-10"
                  style={{
                    left: `${ball.x}%`,
                    top: `${ball.y}%`,
                    transform: 'translate(-50%, -50%)',
                    transition: 'left 95ms linear, top 95ms linear',
                  }}
                />
              )}
            </div>
            <div className="relative grid grid-cols-9 gap-1 sm:gap-1.5 mt-1">
              {MULTIPLIERS.map((multiplier, index) => {
                const activeBucket = landing === index;
                return (
                  <div
                    key={index}
                    className={`rounded-lg sm:rounded-xl bg-gradient-to-b ${BUCKET_STYLES[index]} border border-white/15 text-center py-1.5 sm:py-2 font-mono text-[9px] sm:text-[11px] font-extrabold tabular-nums transition-all duration-200 ${
                      activeBucket
                        ? 'ring-2 ring-[#FFD34D] -translate-y-1 shadow-[0_0_24px_-4px_rgba(255,211,77,0.9)] scale-105'
                        : phase === 'result'
                          ? 'opacity-60'
                          : ''
                    }`}
                  >
                    {multiplier}×
                  </div>
                );
              })}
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
              8 rows · 9 buckets · local seed
            </span>
            <SeedChip seed={seed} />
          </div>
        </div>
      </section>

      <aside className="glass-surface rounded-3xl p-4 sm:p-5 space-y-4 h-fit">
        <div>
          <h2 className="font-display font-bold text-lg text-[#F7F3FF]">Place your bet</h2>
          <p className="text-xs text-[#9A89C2]">
            Drop the ball from the top and let the pegs decide where it lands.
          </p>
        </div>
        <BetField value={bet} onChange={setBet} balance={balance} disabled={phase === 'dropping'} />
        <button
          type="button"
          onClick={dropBall}
          disabled={phase === 'dropping' || !hasValidBet || !canBet}
          className="glass-cobalt w-full min-h-[52px] rounded-full px-5 font-display font-bold text-base text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {phase === 'dropping' ? 'Dropping…' : phase === 'result' ? 'Drop Again' : 'Drop Ball'}
        </button>
        {!hasValidBet && (
          <p className="text-[11px] text-[#FF9BB0]">
            {balance < MIN_BET
              ? 'Not enough coins — open your wallet for a free top-up.'
              : `Bet must be between ${MIN_BET} and ${formatCoins(balance)} coins.`}
          </p>
        )}
        <GameHistory game="plinko" />
      </aside>
    </div>
  );
}

function landMult(phase: PlinkoPhase, lastRound: LastRound | null): string {
  if (phase === 'result' && lastRound) return `${lastRound.multiplier.toFixed(2)}×`;
  return '—';
}
