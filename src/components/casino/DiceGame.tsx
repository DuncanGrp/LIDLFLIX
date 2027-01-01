import { useEffect, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import { MIN_BET, createOutcomes, createSeed, formatCoins } from '../../utils/casinoFair';
import { BetField, GameHistory, SeedChip } from './CasinoUi';

type DicePhase = 'idle' | 'rolling' | 'result';

interface LastRound {
  roll: number;
  won: boolean;
  multiplier: number;
  profit: number;
}

export function DiceGame() {
  const { balance, placeBet, settleBet } = useCasinoWallet();
  const [bet, setBet] = useState(50);
  const [chance, setChance] = useState(50);
  const [phase, setPhase] = useState<DicePhase>('idle');
  const [roll, setRoll] = useState<number | null>(null);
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
        settleBet('dice', active.bet, 0, 0);
      }
    };
  }, [settleBet]);

  const multiplier = Math.floor(((0.97 * 100) / chance) * 100) / 100;
  const canBet = balance >= MIN_BET;
  const hasValidBet = bet >= MIN_BET && bet <= balance;
  const potentialPayout = Math.floor(bet * multiplier);

  function rollDice() {
    const amount = Math.floor(bet);
    if (phase === 'rolling' || amount < MIN_BET || amount > balance) return;
    if (!placeBet(amount)) return;
    const nextSeed = createSeed();
    const outcome = createOutcomes(`${nextSeed}:dice`, 1)[0];
    const finalRoll = Math.min(100, Math.floor(outcome * 100) + 1);
    activeRef.current = { bet: amount, settled: false };
    setSeed(nextSeed);
    setLastRound(null);
    setPhase('rolling');
    intervalRef.current = window.setInterval(() => {
      setRoll(Math.floor(Math.random() * 100) + 1);
    }, 65);
    const id = window.setTimeout(() => {
      clearTimers();
      const won = finalRoll <= chance;
      const finalMult = won ? multiplier : 0;
      const payout = Math.floor(amount * finalMult);
      activeRef.current = { bet: amount, settled: true };
      settleBet('dice', amount, finalMult, payout);
      setRoll(finalRoll);
      setLastRound({ roll: finalRoll, won, multiplier: finalMult, profit: payout - amount });
      setPhase('result');
    }, 900);
    timersRef.current.push(id);
  }

  let bannerTitle: string;
  let bannerText: string;
  let bannerTone = 'border-[#A855F7]/20 bg-[#090418]/60 text-[#B9ADDC]';
  if (phase === 'rolling') {
    bannerTitle = 'Rolling…';
    bannerText = `Roll ${chance} or lower to win.`;
  } else if (phase === 'result' && lastRound) {
    if (lastRound.won) {
      bannerTitle = `Rolled ${lastRound.roll} — you win!`;
      bannerText = `×${lastRound.multiplier.toFixed(2)} · +${formatCoins(lastRound.profit)} coins`;
      bannerTone = 'border-[#FFD34D]/35 bg-[#FFD34D]/[0.07] text-[#FFE27A]';
    } else {
      bannerTitle = `Rolled ${lastRound.roll} — no win`;
      bannerText = `Lost ${formatCoins(-lastRound.profit)} coins. Roll ${chance} or lower next time.`;
      bannerTone = 'border-[#FF6B8A]/25 bg-[#FF6B8A]/10 text-[#FFA6B8]';
    }
  } else {
    bannerTitle = 'Set your odds';
    bannerText = `Roll ${chance} or lower to win ×${multiplier.toFixed(2)}.`;
  }

  const displayRoll = roll ?? chance;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="glass-surface rounded-3xl overflow-hidden relative">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#7C3AED] text-white flex items-center justify-center shrink-0">
              <Dices className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#F7F3FF] leading-tight">Dice</p>
              <p className="text-[11px] text-[#9A89C2] truncate">Roll under — higher risk, bigger payout</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="block text-[9px] font-mono uppercase tracking-[0.16em] text-[#8E7DB6]">
              Payout
            </span>
            <span className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums leading-none text-[#F7F3FF]">
              {multiplier.toFixed(2)}×
            </span>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-4">
          <div className="relative rounded-2xl bg-[#070313]/85 border border-[#A855F7]/20 p-5 sm:p-7 overflow-hidden">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_60%_at_50%_35%,rgba(124,58,237,0.22),transparent_70%)]" />
            <div className="relative flex flex-col items-center gap-4">
              <div
                className={`relative w-32 h-32 sm:w-40 sm:h-40 rounded-full flex flex-col items-center justify-center border-4 transition-all duration-200 ${
                  phase === 'result' && lastRound
                    ? lastRound.won
                      ? 'border-[#FFD34D] bg-gradient-to-br from-[#3B1477] to-[#1A0A36] shadow-[0_0_50px_-8px_rgba(255,211,77,0.7)] casino-pop'
                      : 'border-[#FF6B8A] bg-gradient-to-br from-[#3D0F28] to-[#1C0712] shadow-[0_0_44px_-10px_rgba(255,107,138,0.65)] casino-pop'
                    : 'border-[#A855F7]/60 bg-gradient-to-br from-[#2A1258] to-[#120726] shadow-[0_0_44px_-10px_rgba(168,85,247,0.7)]'
                }`}
              >
                <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[#B9ADDC]">
                  {phase === 'idle' ? 'Target' : 'Roll'}
                </span>
                <span
                  className={`font-display text-5xl sm:text-6xl font-extrabold tabular-nums leading-none ${
                    phase === 'rolling' ? 'text-[#E9D5FF]' : 'text-white'
                  }`}
                >
                  {displayRoll}
                </span>
                <span className="text-[10px] font-mono text-[#A797CE]">
                  {phase === 'idle' ? `win ≤ ${chance}` : phase === 'rolling' ? 'rolling…' : lastRound?.won ? 'WIN' : 'LOSE'}
                </span>
              </div>

              <div className="w-full max-w-lg space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-[#CBBDEB]">
                  <span>Win chance</span>
                  <span className="font-mono text-[#FFD34D] tabular-nums">{chance}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={95}
                  step={1}
                  value={chance}
                  disabled={phase === 'rolling'}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setChance(next);
                    if (phase === 'result') {
                      setPhase('idle');
                      setLastRound(null);
                      setRoll(null);
                    }
                  }}
                  aria-label="Win chance percentage"
                  className="casino-range cursor-pointer disabled:opacity-50"
                />
                <div className="flex items-center justify-between text-[10px] font-mono text-[#8E7DB6]">
                  <span>5% · big payout</span>
                  <span>95% · safe</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 w-full max-w-lg">
                <div className="rounded-xl border border-[#A855F7]/20 bg-[#0B0520]/70 px-3 py-2 text-center">
                  <p className="text-[9px] font-mono uppercase tracking-[0.14em] text-[#8E7DB6]">
                    Win chance
                  </p>
                  <p className="font-display text-base font-bold text-[#E9D5FF] tabular-nums">
                    {chance}%
                  </p>
                </div>
                <div className="rounded-xl border border-[#A855F7]/20 bg-[#0B0520]/70 px-3 py-2 text-center">
                  <p className="text-[9px] font-mono uppercase tracking-[0.14em] text-[#8E7DB6]">
                    Multiplier
                  </p>
                  <p className="font-display text-base font-bold text-[#FFD34D] tabular-nums">
                    ×{multiplier.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#A855F7]/20 bg-[#0B0520]/70 px-3 py-2 text-center">
                  <p className="text-[9px] font-mono uppercase tracking-[0.14em] text-[#8E7DB6]">
                    To win
                  </p>
                  <p className="font-display text-base font-bold text-[#F7F3FF] tabular-nums">
                    {formatCoins(potentialPayout)}
                  </p>
                </div>
              </div>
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
              Roll 1–100 · 3% house edge
            </span>
            <SeedChip seed={seed} />
          </div>
        </div>
      </section>

      <aside className="glass-surface rounded-3xl p-4 sm:p-5 space-y-4 h-fit">
        <div>
          <h2 className="font-display font-bold text-lg text-[#F7F3FF]">Place your bet</h2>
          <p className="text-xs text-[#9A89C2]">
            Pick a win chance, roll the number and land on or below it.
          </p>
        </div>
        <BetField value={bet} onChange={setBet} balance={balance} disabled={phase === 'rolling'} />
        <button
          type="button"
          onClick={rollDice}
          disabled={phase === 'rolling' || !hasValidBet || !canBet}
          className="glass-cobalt w-full min-h-[52px] rounded-full px-5 font-display font-bold text-base text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {phase === 'rolling' ? 'Rolling…' : phase === 'result' ? 'Roll Again' : 'Roll Dice'}
        </button>
        {!hasValidBet && (
          <p className="text-[11px] text-[#FF9BB0]">
            {balance < MIN_BET
              ? 'Not enough coins — open your wallet for a free top-up.'
              : `Bet must be between ${MIN_BET} and ${formatCoins(balance)} coins.`}
          </p>
        )}
        <GameHistory game="dice" />
      </aside>
    </div>
  );
}
