import { useEffect, useRef, useState } from 'react';
import { Rocket } from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import {
  CRASH_GROWTH_PER_SECOND,
  MIN_BET,
  crashMultiplierAt,
  crashPointFromOutcome,
  createOutcomes,
  createSeed,
  formatCoins,
} from '../../utils/casinoFair';
import { BetField, GameHistory, SeedChip } from './CasinoUi';

type CrashPhase = 'idle' | 'running' | 'cashed' | 'crashed';

interface ActiveRun {
  start: number;
  crashAt: number;
  bet: number;
  seed: string;
  autoTarget: number | null;
  settled: boolean;
}

interface LastRound {
  outcome: 'cashed' | 'crashed';
  bet: number;
  multiplier: number;
  profit: number;
}

const CHART_W = 640;
const CHART_H = 320;
const PAD_X = 34;
const PAD_Y = 26;
const GROWTH_LOG = Math.log(CRASH_GROWTH_PER_SECOND);

function msForMultiplier(multiplier: number): number {
  if (multiplier <= 1) return 0;
  return (Math.log(multiplier) / GROWTH_LOG) * 1000;
}

export function CrashGame() {
  const { balance, placeBet, settleBet } = useCasinoWallet();
  const [bet, setBet] = useState(50);
  const [phase, setPhase] = useState<CrashPhase>('idle');
  const [multiplier, setMultiplier] = useState(1);
  const [elapsed, setElapsed] = useState(0);
  const [autoCashout, setAutoCashout] = useState('');
  const [seed, setSeed] = useState('');
  const [lastRound, setLastRound] = useState<LastRound | null>(null);
  const [crashHistory, setCrashHistory] = useState<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const runRef = useRef<ActiveRun | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      const run = runRef.current;
      if (run && !run.settled) {
        run.settled = true;
        settleBet('crash', run.bet, 0, 0);
      }
    };
  }, [settleBet]);

  function finishRound(outcome: 'cashed' | 'crashed', value: number, elapsedMs: number) {
    const run = runRef.current;
    if (!run || run.settled) return;
    run.settled = true;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (outcome === 'crashed') {
      settleBet('crash', run.bet, 0, 0);
      setLastRound({ outcome, bet: run.bet, multiplier: value, profit: -run.bet });
      setPhase('crashed');
    } else {
      const payout = Math.floor(run.bet * value);
      settleBet('crash', run.bet, value, payout);
      setLastRound({ outcome, bet: run.bet, multiplier: value, profit: payout - run.bet });
      setPhase('cashed');
    }
    setCrashHistory((prev) => [run.crashAt, ...prev].slice(0, 12));
    setElapsed(elapsedMs);
    setMultiplier(value);
  }

  function tick() {
    const run = runRef.current;
    if (!run || run.settled) return;
    const ms = performance.now() - run.start;
    const current = crashMultiplierAt(ms);
    if (current >= run.crashAt) {
      finishRound('crashed', run.crashAt, msForMultiplier(run.crashAt));
      return;
    }
    if (run.autoTarget !== null && current >= run.autoTarget) {
      finishRound('cashed', run.autoTarget, msForMultiplier(run.autoTarget));
      return;
    }
    setElapsed(ms);
    setMultiplier(current);
    rafRef.current = requestAnimationFrame(tick);
  }

  function startRound() {
    const amount = Math.floor(bet);
    if (amount < MIN_BET || amount > balance) return;
    const parsedAuto = Number.parseFloat(autoCashout);
    const autoTarget =
      Number.isFinite(parsedAuto) && parsedAuto > 1.01 ? Math.min(parsedAuto, 5000) : null;
    if (!placeBet(amount)) return;
    const nextSeed = createSeed();
    const outcomes = createOutcomes(`${nextSeed}:crash`, 1);
    const crashValue = crashPointFromOutcome(outcomes[0]);
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    runRef.current = {
      start: performance.now(),
      crashAt: crashValue,
      bet: amount,
      seed: nextSeed,
      autoTarget,
      settled: false,
    };
    setSeed(nextSeed);
    setLastRound(null);
    setPhase('running');
    setMultiplier(1);
    setElapsed(0);
    rafRef.current = requestAnimationFrame(tick);
  }

  function handleCashOut() {
    const run = runRef.current;
    if (!run || run.settled) return;
    const ms = performance.now() - run.start;
    const current = crashMultiplierAt(ms);
    if (current >= run.crashAt) {
      finishRound('crashed', run.crashAt, msForMultiplier(run.crashAt));
      return;
    }
    finishRound('cashed', Math.max(1, current), ms);
  }

  const displayMult = phase === 'idle' ? 1 : multiplier;
  const canBet = balance >= MIN_BET;
  const hasValidBet = bet >= MIN_BET && bet <= balance;
  const livePayout = Math.floor(bet * multiplier);
  const autoTarget =
    Number.isFinite(Number.parseFloat(autoCashout)) && Number.parseFloat(autoCashout) > 1.01
      ? Math.min(Number.parseFloat(autoCashout), 5000)
      : null;

  const windowMs = Math.max(9000, elapsed * 1.06);
  const yMax = Math.max(2, displayMult * 1.18);
  const toX = (ms: number) => PAD_X + (Math.min(ms, windowMs) / windowMs) * (CHART_W - PAD_X * 2);
  const toY = (m: number) =>
    CHART_H -
    PAD_Y -
    (Math.log(Math.max(1, m)) / Math.log(yMax)) * (CHART_H - PAD_Y * 2);
  const samples = 40;
  const points: [number, number][] = [];
  for (let i = 0; i <= samples; i++) {
    const ms = elapsed > 0 ? (elapsed * i) / samples : 0;
    const m = i === samples ? displayMult : Math.min(displayMult, crashMultiplierAt(ms));
    points.push([toX(ms), toY(m)]);
  }
  const linePath = points
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(' ');
  const lastPoint = points[points.length - 1];
  const baselineY = (CHART_H - PAD_Y).toFixed(1);
  const areaPath = `${linePath} L ${lastPoint[0].toFixed(1)} ${baselineY} L ${points[0][0].toFixed(
    1
  )} ${baselineY} Z`;
  const rocketLeft = `${(lastPoint[0] / CHART_W) * 100}%`;
  const rocketTop = `${(lastPoint[1] / CHART_H) * 100}%`;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="glass-surface rounded-3xl overflow-hidden relative">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 pt-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#FF3B4E] to-[#FF8A3D] text-[#FFFDF8] flex items-center justify-center shrink-0">
              <Rocket className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#F8F7F3] leading-tight">Crash</p>
              <p className="text-[11px] text-[#878EA3] truncate">
                Cash out before the rocket vanishes
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 overflow-hidden max-w-full">
            {crashHistory.length === 0 ? (
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#565C6E]">
                no rounds yet
              </span>
            ) : (
              crashHistory.slice(0, 7).map((value, index) => (
                <span
                  key={`${value}-${index}`}
                  className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                    value >= 10
                      ? 'border-[#FFC857]/60 bg-[#FFC857]/15 text-[#FFC857]'
                      : value >= 2
                        ? 'border-[#FF3B4E]/35 bg-[#FF3B4E]/10 text-[#FFD7DC]'
                        : 'border-[#F8F7F3]/10 bg-[#F8F7F3]/[0.04] text-[#A9B0C4]'
                  }`}
                >
                  {value.toFixed(2)}×
                </span>
              ))
            )}
          </div>
        </div>

        <div className="relative h-[270px] sm:h-[340px] mx-2 sm:mx-3 my-3 rounded-2xl bg-[#05060C]/75 border border-[#F8F7F3]/[0.06] overflow-hidden">
          <svg
            viewBox={`0 0 ${CHART_W} ${CHART_H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="crashStrokeUp" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#FF3B4E" />
                <stop offset="100%" stopColor="#FFC857" />
              </linearGradient>
              <linearGradient id="crashStrokeDown" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#A32432" />
                <stop offset="100%" stopColor="#FF5566" />
              </linearGradient>
              <linearGradient id="crashFillUp" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FF5B3A" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#FF5B3A" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="crashFillDown" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FF3B4E" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#FF3B4E" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0.2, 0.4, 0.6, 0.8].map((f) => (
              <line
                key={`h-${f}`}
                x1={PAD_X}
                x2={CHART_W - PAD_X}
                y1={PAD_Y + f * (CHART_H - PAD_Y * 2)}
                y2={PAD_Y + f * (CHART_H - PAD_Y * 2)}
                stroke="rgba(248,247,243,0.055)"
                strokeWidth="1"
              />
            ))}
            {[0.25, 0.5, 0.75].map((f) => (
              <line
                key={`v-${f}`}
                x1={PAD_X + f * (CHART_W - PAD_X * 2)}
                x2={PAD_X + f * (CHART_W - PAD_X * 2)}
                y1={PAD_Y}
                y2={CHART_H - PAD_Y}
                stroke="rgba(248,247,243,0.045)"
                strokeWidth="1"
              />
            ))}
            <line
              x1={PAD_X}
              x2={CHART_W - PAD_X}
              y1={CHART_H - PAD_Y}
              y2={CHART_H - PAD_Y}
              stroke="rgba(248,247,243,0.12)"
              strokeWidth="1"
            />
            {phase !== 'idle' && (
              <>
                <path
                  d={areaPath}
                  fill={phase === 'crashed' ? 'url(#crashFillDown)' : 'url(#crashFillUp)'}
                />
                <path
                  d={linePath}
                  fill="none"
                  stroke={phase === 'crashed' ? 'url(#crashStrokeDown)' : 'url(#crashStrokeUp)'}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={lastPoint[0]}
                  cy={lastPoint[1]}
                  r="11"
                  fill={phase === 'crashed' ? 'rgba(255,59,78,0.22)' : 'rgba(255,200,87,0.2)'}
                />
                <circle
                  cx={lastPoint[0]}
                  cy={lastPoint[1]}
                  r="3.5"
                  fill={phase === 'crashed' ? '#FF5566' : '#FFC857'}
                />
              </>
            )}
          </svg>

          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            style={{ left: rocketLeft, top: rocketTop }}
          >
            <span
              className={`relative flex w-9 h-9 sm:w-10 sm:h-10 items-center justify-center rounded-full transition-colors ${
                phase === 'crashed'
                  ? 'bg-[#FF3B4E] text-white shadow-[0_0_26px_-6px_rgba(255,59,78,0.85)]'
                  : phase === 'cashed'
                    ? 'bg-[#FFC857] text-[#07080F] shadow-[0_0_26px_-6px_rgba(255,200,87,0.85)]'
                    : 'bg-[#FFC857]/15 text-[#FFC857] ring-1 ring-[#FFC857]/45'
              }`}
            >
              {phase === 'running' && (
                <span className="absolute inset-0 rounded-full bg-[#FFC857]/25 animate-ping" />
              )}
              <Rocket
                className={`w-4 h-4 sm:w-5 sm:h-5 relative ${
                  phase === 'crashed' ? 'rotate-[135deg]' : '-rotate-12'
                }`}
              />
            </span>
          </div>

          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
            <span className="text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.24em] text-[#878EA3]">
              {phase === 'idle' && 'Ready for launch'}
              {phase === 'running' && 'Current multiplier'}
              {phase === 'cashed' && 'Cashed out'}
              {phase === 'crashed' && 'Flew away'}
            </span>
            <span
              className={`mt-1 font-display text-5xl sm:text-6xl font-extrabold tabular-nums leading-none drop-shadow-[0_8px_24px_rgba(0,0,0,0.65)] ${
                phase === 'crashed'
                  ? 'text-[#FF5566]'
                  : phase === 'cashed'
                    ? 'text-[#FFC857]'
                    : 'text-[#F8F7F3]'
              }`}
            >
              {(phase === 'idle' ? 1 : multiplier).toFixed(2)}×
            </span>
            {phase === 'cashed' && lastRound && (
              <span className="mt-2 rounded-full border border-[#FFC857]/35 bg-[#FFC857]/15 px-3 py-1 text-xs font-semibold text-[#FFC857]">
                +{formatCoins(lastRound.profit)} coins
              </span>
            )}
            {phase === 'crashed' && lastRound && (
              <span className="mt-2 rounded-full border border-[#FF3B4E]/35 bg-[#FF3B4E]/12 px-3 py-1 text-xs font-semibold text-[#FF9AA6]">
                −{formatCoins(lastRound.bet)} coins
              </span>
            )}
          </div>
        </div>

        <div className="px-4 sm:px-5 pb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[#A9B0C4]">
            {phase === 'idle' && 'Set your bet and launch the rocket.'}
            {phase === 'running' &&
              (autoTarget
                ? `Auto cash out armed at ×${autoTarget.toFixed(2)}.`
                : 'Cash out any time — or let it ride.')}
            {phase === 'cashed' &&
              lastRound &&
              `Cashed out at ×${lastRound.multiplier.toFixed(2)}. Nicely timed.`}
            {phase === 'crashed' &&
              lastRound &&
              `Crashed at ×${lastRound.multiplier.toFixed(2)}. The house got that one.`}
          </p>
          <SeedChip seed={seed} />
        </div>
      </section>

      <aside className="glass-surface rounded-3xl p-4 sm:p-5 space-y-4 h-fit">
        <div>
          <h2 className="font-display font-bold text-lg text-[#F8F7F3]">Place your bet</h2>
          <p className="text-xs text-[#878EA3]">
            Multiplier climbs 9% per second until the rocket crashes.
          </p>
        </div>
        <BetField
          value={bet}
          onChange={setBet}
          balance={balance}
          disabled={phase === 'running'}
        />
        <div className="space-y-1.5">
          <label
            htmlFor="crash-auto-cashout"
            className="block text-xs font-medium text-[#A9B0C4]"
          >
            Auto cash out <span className="text-[#6F768A]">(optional)</span>
          </label>
          <div className="relative">
            <input
              id="crash-auto-cashout"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={autoCashout}
              disabled={phase === 'running'}
              placeholder="e.g. 2.00"
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9.]/g, '');
                const parts = raw.split('.');
                const next = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : raw;
                setAutoCashout(next.slice(0, 8));
              }}
              className="w-full h-11 rounded-xl bg-[#07080F]/70 border border-[#F8F7F3]/12 pl-4 pr-9 font-mono text-sm font-semibold text-[#F8F7F3] tabular-nums placeholder:text-[#565C6E] transition-colors focus:border-[#FFC857]/70 disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-[#878EA3]">
              ×
            </span>
          </div>
        </div>

        {phase === 'running' ? (
          <button
            type="button"
            onClick={handleCashOut}
            className="glass-gold w-full min-h-[52px] rounded-full px-5 py-2.5 font-display font-bold text-[#07080F] flex flex-col items-center justify-center leading-tight cursor-pointer"
          >
            <span className="text-base">Cash Out</span>
            <span className="font-mono text-xs font-semibold opacity-80 tabular-nums">
              ×{multiplier.toFixed(2)} · +{formatCoins(Math.max(0, livePayout - bet))} coins
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={startRound}
            disabled={!hasValidBet || !canBet}
            className="glass-cobalt w-full min-h-[52px] rounded-full px-5 font-display font-bold text-base text-[#FFFDF8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {phase === 'idle' ? 'Launch Rocket' : 'Play Again'}
          </button>
        )}
        {!hasValidBet && (
          <p className="text-[11px] text-[#FF9AA6]">
            {balance < MIN_BET
              ? 'Not enough coins — open your wallet for a free top-up.'
              : `Bet must be between ${MIN_BET} and ${formatCoins(balance)} coins.`}
          </p>
        )}
        <GameHistory game="crash" />
      </aside>
    </div>
  );
}
