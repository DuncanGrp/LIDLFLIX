import { useEffect, useRef, useState } from 'react';
import { Disc3 } from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import { MIN_BET, createOutcomes, createSeed, formatCoins } from '../../utils/casinoFair';
import { BetField, GameHistory, SeedChip } from './CasinoUi';

type WheelPhase = 'idle' | 'spinning' | 'result';

interface WheelSegment {
  mult: number;
  color: string;
}

const SEGMENTS: WheelSegment[] = [
  { mult: 0.5, color: '#5B21B6' },
  { mult: 1.5, color: '#7C3AED' },
  { mult: 0, color: '#2E1065' },
  { mult: 0.8, color: '#9333EA' },
  { mult: 0, color: '#1E0B45' },
  { mult: 2, color: '#C026D3' },
  { mult: 0.3, color: '#3B1477' },
  { mult: 1.2, color: '#8B5CF6' },
  { mult: 0, color: '#1E0B45' },
  { mult: 3, color: '#F59E0B' },
  { mult: 0, color: '#2E1065' },
  { mult: 2.4, color: '#D946EF' },
];

const SEG_ANGLE = 360 / SEGMENTS.length;
const WHEEL_GRADIENT = `conic-gradient(${SEGMENTS.map(
  (segment, index) => `${segment.color} ${index * SEG_ANGLE}deg ${(index + 1) * SEG_ANGLE}deg`
).join(', ')})`;

interface LastRound {
  index: number;
  multiplier: number;
  won: boolean;
  profit: number;
}

export function WheelGame() {
  const { balance, placeBet, settleBet } = useCasinoWallet();
  const [bet, setBet] = useState(50);
  const [phase, setPhase] = useState<WheelPhase>('idle');
  const [rotation, setRotation] = useState(0);
  const [landing, setLanding] = useState<number | null>(null);
  const [seed, setSeed] = useState('');
  const [lastRound, setLastRound] = useState<LastRound | null>(null);
  const activeRef = useRef<{ bet: number; settled: boolean } | null>(null);
  const timersRef = useRef<number[]>([]);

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
        settleBet('wheel', active.bet, 0, 0);
      }
    };
  }, [settleBet]);

  const canBet = balance >= MIN_BET;
  const hasValidBet = bet >= MIN_BET && bet <= balance;

  function spinWheel() {
    const amount = Math.floor(bet);
    if (phase === 'spinning' || amount < MIN_BET || amount > balance) return;
    if (!placeBet(amount)) return;
    const nextSeed = createSeed();
    const outcome = createOutcomes(`${nextSeed}:wheel`, 1)[0];
    const index = Math.min(SEGMENTS.length - 1, Math.floor(outcome * SEGMENTS.length));
    const segment = SEGMENTS[index];
    const center = index * SEG_ANGLE + SEG_ANGLE / 2;
    const currentMod = ((rotation % 360) + 360) % 360;
    const desiredMod = (360 - center) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const nextRotation = rotation + 6 * 360 + delta;
    activeRef.current = { bet: amount, settled: false };
    setSeed(nextSeed);
    setLastRound(null);
    setLanding(null);
    setPhase('spinning');
    setRotation(nextRotation);
    const id = window.setTimeout(() => {
      const multiplier = segment.mult;
      const payout = Math.floor(amount * multiplier);
      activeRef.current = { bet: amount, settled: true };
      settleBet('wheel', amount, multiplier, payout);
      setLanding(index);
      setLastRound({
        index,
        multiplier,
        won: multiplier >= 1,
        profit: payout - amount,
      });
      setPhase('result');
    }, 3700);
    timersRef.current.push(id);
  }

  let bannerTitle: string;
  let bannerText: string;
  let bannerTone = 'border-[#A855F7]/20 bg-[#090418]/60 text-[#B9ADDC]';
  if (phase === 'spinning') {
    bannerTitle = 'Spinning…';
    bannerText = 'Hold your breath — the wheel is slowing down.';
  } else if (phase === 'result' && lastRound) {
    if (lastRound.multiplier === 0) {
      bannerTitle = 'Landed on 0×';
      bannerText = `Lost ${formatCoins(-lastRound.profit)} coins. Spin again to win it back.`;
      bannerTone = 'border-[#FF6B8A]/25 bg-[#FF6B8A]/10 text-[#FFA6B8]';
    } else {
      const profitText =
        lastRound.profit >= 0
          ? `+${formatCoins(lastRound.profit)} coins`
          : `−${formatCoins(-lastRound.profit)} coins (partial return)`;
      bannerTitle = `Landed on ${lastRound.multiplier}×`;
      bannerText = profitText;
      bannerTone =
        lastRound.profit >= 0
          ? 'border-[#FFD34D]/35 bg-[#FFD34D]/[0.07] text-[#FFE27A]'
          : 'border-[#A855F7]/25 bg-[#A855F7]/10 text-[#D8B4FE]';
    }
  } else {
    bannerTitle = 'Spin the wheel';
    bannerText = 'Twelve segments — up to 3× on the golden pocket.';
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="glass-surface rounded-3xl overflow-hidden relative">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#D946EF] to-[#7C3AED] text-white flex items-center justify-center shrink-0">
              <Disc3 className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#F7F3FF] leading-tight">Wheel</p>
              <p className="text-[11px] text-[#9A89C2] truncate">12 segments · up to 3× gold</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="block text-[9px] font-mono uppercase tracking-[0.16em] text-[#8E7DB6]">
              Top prize
            </span>
            <span className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums leading-none text-[#FFD34D]">
              3.00×
            </span>
          </div>
        </div>

        <div className="px-3 sm:px-5 py-5">
          <div className="relative mx-auto w-[270px] h-[270px] sm:w-[330px] sm:h-[330px]">
            <div
              aria-hidden="true"
              className="absolute -left-2 -top-2 -right-2 -bottom-2 rounded-full bg-[radial-gradient(circle,rgba(168,85,247,0.28),transparent_68%)] blur-2xl"
            />
            <span
              aria-hidden="true"
              className="absolute left-1/2 -top-1 -translate-x-1/2 z-20 w-0 h-0 border-x-[10px] border-x-transparent border-t-[20px] border-t-[#FFD34D] drop-shadow-[0_3px_6px_rgba(0,0,0,0.7)]"
            />
            <div className="absolute inset-0 rounded-full p-2 bg-gradient-to-br from-[#E9D5FF] via-[#A855F7] to-[#4C1D95] shadow-[0_0_60px_-12px_rgba(168,85,247,0.9)]">
              <div
                className="relative w-full h-full rounded-full overflow-hidden border-[3px] border-[#1A0B2E]/70"
                style={{
                  background: WHEEL_GRADIENT,
                  transform: `rotate(${rotation}deg)`,
                  transition:
                    phase === 'spinning'
                      ? 'transform 3.6s cubic-bezier(0.12, 0.72, 0.12, 1)'
                      : undefined,
                }}
              >
                {SEGMENTS.map((segment, index) => {
                  const mid = index * SEG_ANGLE + SEG_ANGLE / 2;
                  const isLanding = landing === index && phase === 'result';
                  return (
                    <div
                      key={index}
                      className="absolute inset-0"
                      style={{ transform: `rotate(${mid}deg)` }}
                    >
                      <span
                        className={`absolute left-1/2 top-[4.5%] -translate-x-1/2 font-display text-[11px] sm:text-[13px] font-extrabold tabular-nums leading-none ${
                          segment.mult === 0 ? 'text-white/60' : 'text-white'
                        } ${isLanding ? 'text-[#FFF7D6]' : ''}`}
                        style={{ textShadow: '0 2px 3px rgba(10,3,22,0.85)' }}
                      >
                        {segment.mult === 0 ? '0×' : `${segment.mult}×`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[22%] h-[22%] rounded-full bg-gradient-to-br from-[#2B1258] to-[#120726] border-2 border-[#FFD34D]/70 shadow-[0_0_24px_-4px_rgba(255,211,77,0.75)] flex items-center justify-center">
              <Disc3 className="w-6 h-6 sm:w-7 sm:h-7 text-[#FFD34D]" />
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
              0× losses · 0.3×–3× returns · local seed
            </span>
            <SeedChip seed={seed} />
          </div>
        </div>
      </section>

      <aside className="glass-surface rounded-3xl p-4 sm:p-5 space-y-4 h-fit">
        <div>
          <h2 className="font-display font-bold text-lg text-[#F7F3FF]">Place your bet</h2>
          <p className="text-xs text-[#9A89C2]">
            Spin the wheel and bank whatever multiplier the pointer lands on.
          </p>
        </div>
        <BetField value={bet} onChange={setBet} balance={balance} disabled={phase === 'spinning'} />
        <button
          type="button"
          onClick={spinWheel}
          disabled={phase === 'spinning' || !hasValidBet || !canBet}
          className="glass-cobalt w-full min-h-[52px] rounded-full px-5 font-display font-bold text-base text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {phase === 'spinning' ? 'Spinning…' : phase === 'result' ? 'Spin Again' : 'Spin Wheel'}
        </button>
        {!hasValidBet && (
          <p className="text-[11px] text-[#FF9BB0]">
            {balance < MIN_BET
              ? 'Not enough coins — open your wallet for a free top-up.'
              : `Bet must be between ${MIN_BET} and ${formatCoins(balance)} coins.`}
          </p>
        )}
        <div className="grid grid-cols-4 gap-1.5">
          {[0, 0.3, 0.5, 0.8, 1.2, 1.5, 2, 2.4, 3].map((mult) => (
            <span
              key={mult}
              className={`rounded-lg border px-2 py-1 text-center font-mono text-[10px] font-bold tabular-nums ${
                mult === 0
                  ? 'border-[#A855F7]/15 bg-[#090418]/60 text-[#8E7DB6]'
                  : mult === 3
                    ? 'border-[#FFD34D]/40 bg-[#FFD34D]/10 text-[#FFD34D]'
                    : 'border-[#A855F7]/25 bg-[#7C3AED]/10 text-[#D8CDF2]'
              }`}
            >
              {mult === 0 ? '0×' : `${mult}×`}
            </span>
          ))}
        </div>
        <GameHistory game="wheel" />
      </aside>
    </div>
  );
}
