import { useEffect, useRef, useState } from 'react';
import { Disc3 } from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import { MIN_BET, createOutcomes, createSeed, formatCoins } from '../../utils/casinoFair';
import { BetField, GameHistory, SeedChip } from './CasinoUi';

type RoulettePhase = 'idle' | 'spinning' | 'result';
type OutsideKind = 'red' | 'black' | 'odd' | 'even' | 'low' | 'high';
type BetKind = OutsideKind | 'number';

interface BetChoice {
  kind: BetKind;
  number?: number;
}

interface LastRound {
  winning: number;
  won: boolean;
  multiplier: number;
  profit: number;
}

const RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1,
  20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

const SEG = 360 / 37;

const OUTSIDE_BETS: { kind: OutsideKind; label: string }[] = [
  { kind: 'red', label: 'Red' },
  { kind: 'black', label: 'Black' },
  { kind: 'odd', label: 'Odd' },
  { kind: 'even', label: 'Even' },
  { kind: 'low', label: '1–18' },
  { kind: 'high', label: '19–36' },
];

function numberColor(num: number): 'green' | 'red' | 'black' {
  if (num === 0) return 'green';
  return RED_NUMBERS.has(num) ? 'red' : 'black';
}

function polar(cx: number, cy: number, radius: number, angleDeg: number): [number, number] {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + radius * Math.cos(rad), cy + radius * Math.sin(rad)];
}

function describeChoice(choice: BetChoice): string {
  if (choice.kind === 'number') return `Straight ${choice.number}`;
  if (choice.kind === 'low') return '1–18';
  if (choice.kind === 'high') return '19–36';
  return choice.kind.charAt(0).toUpperCase() + choice.kind.slice(1);
}

function choiceMultiplier(choice: BetChoice): number {
  return choice.kind === 'number' ? 36 : 2;
}

function choiceWins(choice: BetChoice, num: number): boolean {
  if (choice.kind === 'number') return choice.number === num;
  if (num === 0) return false;
  switch (choice.kind) {
    case 'red':
      return RED_NUMBERS.has(num);
    case 'black':
      return !RED_NUMBERS.has(num);
    case 'odd':
      return num % 2 === 1;
    case 'even':
      return num % 2 === 0;
    case 'low':
      return num >= 1 && num <= 18;
    case 'high':
      return num >= 19 && num <= 36;
  }
}

export function RouletteGame() {
  const { balance, placeBet, settleBet } = useCasinoWallet();
  const [bet, setBet] = useState(50);
  const [choice, setChoice] = useState<BetChoice>({ kind: 'red' });
  const [phase, setPhase] = useState<RoulettePhase>('idle');
  const [rotation, setRotation] = useState(0);
  const [winning, setWinning] = useState<number | null>(null);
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
        settleBet('roulette', active.bet, 0, 0);
      }
    };
  }, [settleBet]);

  const canBet = balance >= MIN_BET;
  const hasValidBet = bet >= MIN_BET && bet <= balance;

  function selectChoice(next: BetChoice) {
    if (phase === 'spinning') return;
    setChoice(next);
  }

  function spinWheel() {
    const amount = Math.floor(bet);
    if (phase === 'spinning' || amount < MIN_BET || amount > balance) return;
    if (!placeBet(amount)) return;
    const nextSeed = createSeed();
    const outcome = createOutcomes(`${nextSeed}:roulette`, 1)[0];
    const winningNumber = Math.min(36, Math.floor(outcome * 37));
    const position = WHEEL_ORDER.indexOf(winningNumber);
    const center = position * SEG + SEG / 2;
    const currentMod = ((rotation % 360) + 360) % 360;
    const desiredMod = (360 - center) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const nextRotation = rotation + 6 * 360 + delta;
    const placedChoice = choice;
    activeRef.current = { bet: amount, settled: false };
    setSeed(nextSeed);
    setLastRound(null);
    setWinning(null);
    setPhase('spinning');
    setRotation(nextRotation);
    const id = window.setTimeout(() => {
      const won = choiceWins(placedChoice, winningNumber);
      const multiplier = won ? choiceMultiplier(placedChoice) : 0;
      const payout = Math.floor(amount * multiplier);
      activeRef.current = { bet: amount, settled: true };
      settleBet('roulette', amount, multiplier, payout);
      setWinning(winningNumber);
      setLastRound({ winning: winningNumber, won, multiplier, profit: payout - amount });
      setPhase('result');
    }, 3700);
    timersRef.current.push(id);
  }

  const winningColor = winning === null ? null : numberColor(winning);
  const currentPayout = Math.floor(bet * choiceMultiplier(choice));

  let bannerTitle: string;
  let bannerText: string;
  let bannerTone = 'border-[#A855F7]/20 bg-[#090418]/60 text-[#B9ADDC]';
  if (phase === 'spinning') {
    bannerTitle = 'No more bets…';
    bannerText = 'The wheel is spinning — good luck.';
  } else if (phase === 'result' && lastRound && winning !== null) {
    const colorLabel = winningColor ? `${winningColor} ${winningColor === 'red' || winningColor === 'black' ? '' : 'pocket'}`.trim() : '';
    if (lastRound.won) {
      bannerTitle = `${lastRound.winning} ${colorLabel} — you win!`;
      bannerText = `×${lastRound.multiplier} · +${formatCoins(lastRound.profit)} coins`;
      bannerTone = 'border-[#FFD34D]/35 bg-[#FFD34D]/[0.07] text-[#FFE27A]';
    } else {
      bannerTitle = `${lastRound.winning} ${colorLabel}`;
      bannerText = `Lost ${formatCoins(-lastRound.profit)} coins. Try another bet.`;
      bannerTone = 'border-[#FF6B8A]/25 bg-[#FF6B8A]/10 text-[#FFA6B8]';
    }
  } else {
    bannerTitle = 'Place your bet';
    bannerText = `Betting on ${describeChoice(choice)} · pays ×${choiceMultiplier(choice)} (${formatCoins(
      currentPayout
    )} coins).`;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="glass-surface rounded-3xl overflow-hidden relative">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#10B981] to-[#065F46] text-white flex items-center justify-center shrink-0">
              <Disc3 className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#F7F3FF] leading-tight">Roulette</p>
              <p className="text-[11px] text-[#9A89C2] truncate">European single-zero wheel</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="block text-[9px] font-mono uppercase tracking-[0.16em] text-[#8E7DB6]">
              Last number
            </span>
            <span
              className={`font-display text-2xl sm:text-3xl font-extrabold tabular-nums leading-none ${
                winning === null
                  ? 'text-[#F7F3FF]'
                  : winningColor === 'red'
                    ? 'text-[#FF6B8A]'
                    : winningColor === 'green'
                      ? 'text-[#34D399]'
                      : 'text-[#C4B5FD]'
              }`}
            >
              {winning === null ? '—' : winning}
            </span>
          </div>
        </div>

        <div className="px-3 sm:px-5 py-5">
          <div className="relative mx-auto w-[260px] h-[260px] sm:w-[310px] sm:h-[310px]">
            <div
              aria-hidden="true"
              className="absolute -inset-2 rounded-full bg-[radial-gradient(circle,rgba(16,185,129,0.2),rgba(168,85,247,0.22)_55%,transparent_72%)] blur-2xl"
            />
            <span
              aria-hidden="true"
              className="absolute left-1/2 -top-1 -translate-x-1/2 z-20 w-0 h-0 border-x-[10px] border-x-transparent border-t-[20px] border-t-[#FFD34D] drop-shadow-[0_3px_6px_rgba(0,0,0,0.75)]"
            />
            <div className="absolute inset-0 rounded-full p-2 bg-gradient-to-br from-[#8B5CF6] via-[#3B1D6E] to-[#C084FC] shadow-[0_0_55px_-12px_rgba(168,85,247,0.9)]">
              <div
                className="relative w-full h-full rounded-full overflow-hidden border-[3px] border-[#1A0B2E]/80"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition:
                    phase === 'spinning'
                      ? 'transform 3.6s cubic-bezier(0.12, 0.72, 0.12, 1)'
                      : undefined,
                }}
              >
                <svg viewBox="0 0 300 300" className="absolute inset-0 w-full h-full" aria-hidden="true">
                  <circle cx="150" cy="150" r="150" fill="#2E1065" />
                  {WHEEL_ORDER.map((num, index) => {
                    const start = index * SEG;
                    const end = (index + 1) * SEG;
                    const [x0, y0] = polar(150, 150, 140, start);
                    const [x1, y1] = polar(150, 150, 140, end);
                    const color = numberColor(num);
                    const fill = color === 'red' ? '#B91C1C' : color === 'black' ? '#140A2B' : '#047857';
                    const mid = (start + end) / 2;
                    const [lx, ly] = polar(150, 150, 112, mid);
                    const isWin = winning === num && phase === 'result';
                    return (
                      <g key={num}>
                        <path
                          d={`M150 150 L ${x0.toFixed(2)} ${y0.toFixed(2)} A 140 140 0 0 1 ${x1.toFixed(
                            2
                          )} ${y1.toFixed(2)} Z`}
                          fill={fill}
                          stroke={isWin ? '#FFD34D' : 'rgba(233,213,255,0.28)'}
                          strokeWidth={isWin ? 2.5 : 0.7}
                        />
                        <text
                          x={lx}
                          y={ly}
                          fill={isWin ? '#FFD34D' : '#F7F3FF'}
                          fontSize="8.5"
                          fontWeight="700"
                          textAnchor="middle"
                          dominantBaseline="central"
                          transform={`rotate(${mid} ${lx} ${ly})`}
                        >
                          {num}
                        </text>
                      </g>
                    );
                  })}
                  <circle cx="150" cy="150" r="140" fill="none" stroke="rgba(255,211,77,0.4)" strokeWidth="1.5" />
                </svg>
              </div>
            </div>
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[24%] h-[24%] rounded-full bg-gradient-to-br from-[#3B1477] to-[#120726] border-2 border-[#FFD34D]/70 shadow-[0_0_22px_-4px_rgba(255,211,77,0.8)] flex items-center justify-center">
              <span className="casino-display casino-gold-text text-base sm:text-lg leading-none">37</span>
            </div>
          </div>
        </div>

        <div className="px-3 sm:px-5 pb-4">
          <div className="rounded-2xl bg-[#070313]/80 border border-[#A855F7]/20 p-2.5 sm:p-3 space-y-2.5">
            <div className="grid grid-cols-9 gap-1">
              {Array.from({ length: 37 }, (_, num) => {
                const color = numberColor(num);
                const selected = choice.kind === 'number' && choice.number === num;
                const isWinning = winning === num && phase === 'result';
                const base =
                  color === 'red'
                    ? 'from-[#EF4444] to-[#991B1B] text-white'
                    : color === 'green'
                      ? 'from-[#10B981] to-[#065F46] text-white'
                      : 'from-[#241343] to-[#12081F] text-[#E9D5FF]';
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={phase === 'spinning'}
                    onClick={() => selectChoice({ kind: 'number', number: num })}
                    aria-pressed={selected}
                    className={`h-8 sm:h-9 rounded-lg bg-gradient-to-b ${base} border font-mono text-[11px] sm:text-xs font-bold tabular-nums transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                      selected
                        ? 'border-[#FFD34D] ring-2 ring-[#FFD34D]/80 scale-[1.04] shadow-[0_0_18px_-4px_rgba(255,211,77,0.9)]'
                        : 'border-white/10 hover:border-[#FFD34D]/60'
                    } ${isWinning && !selected ? 'border-[#FFD34D] ring-2 ring-[#FFD34D]/70' : ''}`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {OUTSIDE_BETS.map((outside) => {
                const selected = choice.kind === outside.kind;
                return (
                  <button
                    key={outside.kind}
                    type="button"
                    disabled={phase === 'spinning'}
                    onClick={() => selectChoice({ kind: outside.kind })}
                    aria-pressed={selected}
                    className={`h-9 rounded-xl border text-[11px] sm:text-xs font-bold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                      selected
                        ? 'border-[#FFD34D]/70 bg-gradient-to-b from-[#FFE27A] to-[#FFB320] text-[#1A0B2E] shadow-[0_0_18px_-6px_rgba(255,211,77,0.9)]'
                        : 'glass-control text-[#D8CDF2] hover:text-white'
                    }`}
                  >
                    {outside.label}
                  </button>
                );
              })}
            </div>
            <p className="text-center text-[10px] font-mono uppercase tracking-[0.14em] text-[#8E7DB6]">
              Click a number for 36:1 — or pick an outside bet at 2:1
            </p>
          </div>
        </div>

        <div className="px-4 sm:px-5 pb-4 space-y-3">
          <div className={`rounded-2xl border px-4 py-3 ${bannerTone}`}>
            <p className="font-display text-sm font-bold">{bannerTitle}</p>
            <p className="text-xs sm:text-sm opacity-85 mt-0.5">{bannerText}</p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8E7DB6]">
              Single zero · 0–36 · local seed
            </span>
            <SeedChip seed={seed} />
          </div>
        </div>
      </section>

      <aside className="glass-surface rounded-3xl p-4 sm:p-5 space-y-4 h-fit">
        <div>
          <h2 className="font-display font-bold text-lg text-[#F7F3FF]">Place your bet</h2>
          <p className="text-xs text-[#9A89C2]">
            Pick a color, parity, range or straight number on the table.
          </p>
        </div>
        <BetField value={bet} onChange={setBet} balance={balance} disabled={phase === 'spinning'} />
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#A855F7]/25 bg-[#0B0520]/70 px-3.5 py-2.5">
          <span className="flex items-center gap-2 text-xs font-semibold text-[#E9D5FF]">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                choice.kind === 'red'
                  ? 'bg-[#EF4444]'
                  : choice.kind === 'black'
                    ? 'bg-[#4C1D95]'
                    : 'bg-[#A855F7]'
              }`}
            />
            {describeChoice(choice)}
          </span>
          <span className="font-mono text-[11px] font-bold text-[#FFD34D] tabular-nums">
            pays ×{choiceMultiplier(choice)}
          </span>
        </div>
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
        <GameHistory game="roulette" />
      </aside>
    </div>
  );
}
