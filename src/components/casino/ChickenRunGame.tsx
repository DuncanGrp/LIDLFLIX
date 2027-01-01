import { useEffect, useRef, useState } from 'react';
import { Bird, CarFront } from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import {
  MIN_BET,
  createOutcomes,
  createSeed,
  formatCoins,
} from '../../utils/casinoFair';
import { BetField, GameHistory, SeedChip } from './CasinoUi';

type ChickenPhase = 'idle' | 'running' | 'cashed' | 'crashed';

const LANES = 10;

const DIFFICULTIES = [
  { id: 'easy', label: 'Easy', safeChance: 0.9, stepMult: 1.08, blurb: '90% safe per lane' },
  { id: 'medium', label: 'Medium', safeChance: 0.8, stepMult: 1.21, blurb: '80% safe per lane' },
  { id: 'hard', label: 'Hard', safeChance: 0.65, stepMult: 1.49, blurb: '65% safe per lane' },
] as const;

type DifficultyId = (typeof DIFFICULTIES)[number]['id'];

const DIFFICULTY_MAP: Record<DifficultyId, (typeof DIFFICULTIES)[number]> = {
  easy: DIFFICULTIES[0],
  medium: DIFFICULTIES[1],
  hard: DIFFICULTIES[2],
};

interface ActiveRun {
  bet: number;
  difficultyId: DifficultyId;
  outcomes: number[];
  settled: boolean;
}

interface LastRound {
  outcome: 'cashed' | 'crashed';
  bet: number;
  multiplier: number;
  profit: number;
  lanesCrossed: number;
}

export function ChickenRunGame() {
  const { balance, placeBet, settleBet } = useCasinoWallet();
  const [bet, setBet] = useState(50);
  const [difficultyId, setDifficultyId] = useState<DifficultyId>('easy');
  const [phase, setPhase] = useState<ChickenPhase>('idle');
  const [lane, setLane] = useState(0);
  const [seed, setSeed] = useState('');
  const [crashLane, setCrashLane] = useState<number | null>(null);
  const [lastRound, setLastRound] = useState<LastRound | null>(null);
  const activeRef = useRef<ActiveRun | null>(null);

  useEffect(() => {
    return () => {
      const active = activeRef.current;
      if (active && !active.settled) {
        active.settled = true;
        settleBet('chicken', active.bet, 0, 0);
      }
    };
  }, [settleBet]);

  const cfg = DIFFICULTY_MAP[difficultyId];
  const canBet = balance >= MIN_BET;
  const hasValidBet = bet >= MIN_BET && bet <= balance;
  const currentMult = Math.pow(cfg.stepMult, lane);
  const nextMult = Math.pow(cfg.stepMult, Math.min(LANES, lane + 1));
  const currentPayout = Math.floor(bet * currentMult);
  const nextPayout = Math.floor(bet * nextMult);
  const displayMult = phase === 'crashed' ? 0 : Math.pow(cfg.stepMult, lane);

  function startRun() {
    const amount = Math.floor(bet);
    if (amount < MIN_BET || amount > balance) return;
    if (!placeBet(amount)) return;
    const nextSeed = createSeed();
    const nextOutcomes = createOutcomes(`${nextSeed}:chicken`, LANES);
    activeRef.current = {
      bet: amount,
      difficultyId,
      outcomes: nextOutcomes,
      settled: false,
    };
    setSeed(nextSeed);
    setLane(0);
    setCrashLane(null);
    setLastRound(null);
    setPhase('running');
  }

  function crossLane() {
    const active = activeRef.current;
    if (phase !== 'running' || !active || active.settled || lane >= LANES) return;
    const runCfg = DIFFICULTY_MAP[active.difficultyId];
    const safe = active.outcomes[lane] < runCfg.safeChance;
    if (!safe) {
      active.settled = true;
      setCrashLane(lane + 1);
      setLastRound({
        outcome: 'crashed',
        bet: active.bet,
        multiplier: 0,
        profit: -active.bet,
        lanesCrossed: lane,
      });
      setPhase('crashed');
      settleBet('chicken', active.bet, 0, 0);
      return;
    }
    const nextLane = lane + 1;
    setLane(nextLane);
    if (nextLane >= LANES) {
      active.settled = true;
      const raw = Math.pow(runCfg.stepMult, nextLane);
      const payout = Math.floor(active.bet * raw);
      settleBet('chicken', active.bet, raw, payout);
      setLastRound({
        outcome: 'cashed',
        bet: active.bet,
        multiplier: raw,
        profit: payout - active.bet,
        lanesCrossed: nextLane,
      });
      setPhase('cashed');
    }
  }

  function cashOut() {
    const active = activeRef.current;
    if (phase !== 'running' || lane < 1 || !active || active.settled) return;
    const runCfg = DIFFICULTY_MAP[active.difficultyId];
    const raw = Math.pow(runCfg.stepMult, lane);
    const payout = Math.floor(active.bet * raw);
    active.settled = true;
    settleBet('chicken', active.bet, raw, payout);
    setLastRound({
      outcome: 'cashed',
      bet: active.bet,
      multiplier: raw,
      profit: payout - active.bet,
      lanesCrossed: lane,
    });
    setPhase('cashed');
  }

  function selectDifficulty(nextId: DifficultyId) {
    if (phase === 'running' || nextId === difficultyId) return;
    setDifficultyId(nextId);
    if (phase !== 'idle') {
      activeRef.current = null;
      setPhase('idle');
      setLane(0);
      setCrashLane(null);
      setLastRound(null);
      setSeed('');
    }
  }

  let statusMessage: string;
  let statusTone = 'border-[#F8F7F3]/[0.07] bg-[#07080F]/45 text-[#A9B0C4]';
  if (phase === 'idle') {
    statusMessage = `Pick a difficulty and start the run — each cleared lane multiplies by ×${cfg.stepMult.toFixed(2)}.`;
  } else if (phase === 'running') {
    statusMessage =
      lane === 0
        ? 'Press Cross Lane to step onto the first lane.'
        : `On lane ${lane} of ${LANES}. Cash out for ${formatCoins(currentPayout)} coins or push for lane ${lane + 1}.`;
  } else if (phase === 'cashed' && lastRound) {
    statusMessage = `Crossed ${lastRound.lanesCrossed} lane${
      lastRound.lanesCrossed === 1 ? '' : 's'
    } · Cashed out at ×${lastRound.multiplier.toFixed(2)} · +${formatCoins(
      lastRound.profit
    )} coins`;
    statusTone = 'border-[#FFC857]/30 bg-[#FFC857]/10 text-[#FFC857]';
  } else if (phase === 'crashed' && lastRound) {
    statusMessage = `Caught on lane ${crashLane ?? '?'} · Lost ${formatCoins(lastRound.bet)} coins`;
    statusTone = 'border-[#FF3B4E]/30 bg-[#FF3B4E]/10 text-[#FF9AA6]';
  } else {
    statusMessage = '';
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="glass-surface rounded-3xl overflow-hidden relative">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#FFC857] to-[#FF9A3D] text-[#1A1206] flex items-center justify-center shrink-0">
              <Bird className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#F8F7F3] leading-tight">
                Chicken Run
              </p>
              <p className="text-[11px] text-[#878EA3] truncate">
                Cross lane by lane, cash out whenever
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="block text-[9px] font-mono uppercase tracking-[0.16em] text-[#6F768A]">
              Multiplier
            </span>
            <span
              className={`font-display text-2xl sm:text-3xl font-extrabold tabular-nums leading-none ${
                phase === 'crashed'
                  ? 'text-[#FF5566]'
                  : phase === 'cashed'
                    ? 'text-[#FFC857]'
                    : 'text-[#F8F7F3]'
              }`}
            >
              {displayMult.toFixed(2)}×
            </span>
          </div>
        </div>

        <div className="px-2.5 sm:px-4 py-4">
          <div className="rounded-2xl bg-[#05060C]/75 border border-[#F8F7F3]/[0.06] p-2 sm:p-3">
            <div className="grid grid-cols-10 gap-1 sm:gap-2">
              {Array.from({ length: LANES }, (_, i) => {
                const laneNumber = i + 1;
                const tileMult = Math.pow(cfg.stepMult, laneNumber);
                const cleared = i < lane;
                const fatal = phase === 'crashed' && crashLane === laneNumber;
                const isNext = phase === 'running' && i === lane;
                const dim =
                  (phase === 'crashed' && crashLane !== null && i >= crashLane) ||
                  (phase === 'cashed' && !cleared);
                let tileClass =
                  'bg-[#07080F]/55 border-[#F8F7F3]/[0.07] text-[#6F768A]';
                if (fatal) {
                  tileClass =
                    'bg-gradient-to-b from-[#FF3B4E]/40 to-[#7A1220]/25 border-[#FF5566]/70 text-[#FFD7DC] shadow-[0_0_26px_-8px_rgba(255,59,78,0.7)] casino-pop';
                } else if (cleared) {
                  tileClass =
                    'bg-gradient-to-b from-[#2E9E7D]/45 to-[#123327]/35 border-[#3DBE8F]/45 text-[#8FF0C7] shadow-[0_0_22px_-10px_rgba(61,190,143,0.6)]';
                } else if (isNext) {
                  tileClass =
                    'bg-[#FFC857]/[0.07] border-[#FFC857]/60 text-[#FFC857] shadow-[0_0_22px_-8px_rgba(255,200,87,0.55)]';
                }
                if (dim) tileClass += ' opacity-40';
                return (
                  <div
                    key={laneNumber}
                    className={`relative flex flex-col items-center justify-between rounded-xl border px-1 pt-2 pb-1.5 sm:px-2 sm:pt-2.5 sm:pb-2 h-[102px] sm:h-[148px] transition-all duration-200 select-none overflow-hidden ${tileClass}`}
                  >
                    <span className="font-mono text-[8px] sm:text-[10px] font-semibold tabular-nums leading-none">
                      {tileMult.toFixed(2)}×
                    </span>
                    <span
                      className="absolute inset-y-5 left-1/2 w-px -translate-x-1/2 border-l border-dashed border-[#F8F7F3]/10"
                      aria-hidden="true"
                    />
                    {fatal ? (
                      <CarFront className="w-4 h-4 sm:w-6 sm:h-6 relative casino-pop" />
                    ) : cleared ? (
                      <Bird
                        key={`bird-${laneNumber}`}
                        className="w-4 h-4 sm:w-6 sm:h-6 relative casino-pop"
                      />
                    ) : isNext ? (
                      <Bird className="w-4 h-4 sm:w-6 sm:h-6 relative opacity-80 motion-safe:animate-pulse" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F8F7F3]/15" />
                    )}
                    <span className="text-[7px] sm:text-[9px] font-mono uppercase tracking-[0.08em] leading-none">
                      {fatal ? 'HIT' : cleared ? 'SAFE' : isNext ? 'NEXT' : `L${laneNumber}`}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-between text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.16em] text-[#6F768A]">
              <span>Start curb</span>
              <span className="tabular-nums">
                {lane}/{LANES} lanes crossed
              </span>
              <span>Far side</span>
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-5 pb-4 space-y-3">
          <div
            className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm leading-relaxed ${statusTone}`}
          >
            {statusMessage}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#6F768A]">
              {DIFFICULTY_MAP[difficultyId].label} · {DIFFICULTY_MAP[difficultyId].blurb}
            </span>
            <SeedChip seed={seed} />
          </div>
        </div>
      </section>

      <aside className="glass-surface rounded-3xl p-4 sm:p-5 space-y-4 h-fit">
        <div>
          <h2 className="font-display font-bold text-lg text-[#F8F7F3]">Place your bet</h2>
          <p className="text-xs text-[#878EA3]">
            Get the chicken across the road and bank your multiplier before it gets squashed.
          </p>
        </div>
        <BetField
          value={bet}
          onChange={setBet}
          balance={balance}
          disabled={phase === 'running'}
        />
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[#A9B0C4]">Difficulty</span>
          <div className="grid grid-cols-3 gap-1.5">
            {DIFFICULTIES.map((difficulty) => {
              const selected = difficulty.id === difficultyId;
              return (
                <button
                  key={difficulty.id}
                  type="button"
                  disabled={phase === 'running'}
                  onClick={() => selectDifficulty(difficulty.id)}
                  className={`rounded-2xl px-2 py-2 text-center transition-all cursor-pointer disabled:cursor-not-allowed ${
                    selected
                      ? 'glass-gold text-[#07080F]'
                      : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
                  } ${phase === 'running' && !selected ? 'opacity-40' : ''}`}
                >
                  <span className="block text-xs font-bold">{difficulty.label}</span>
                  <span
                    className={`block font-mono text-[10px] tabular-nums ${
                      selected ? 'opacity-80' : 'text-[#878EA3]'
                    }`}
                  >
                    ×{difficulty.stepMult.toFixed(2)}/lane
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {phase === 'running' ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={crossLane}
              className="glass-cobalt w-full min-h-[52px] rounded-full px-5 py-1.5 font-display font-bold text-[#FFFDF8] flex flex-col items-center justify-center leading-tight cursor-pointer"
            >
              <span className="text-base">Cross Lane</span>
              <span className="font-mono text-[11px] font-semibold opacity-85 tabular-nums">
                next ×{nextMult.toFixed(2)} · win {formatCoins(nextPayout)}
              </span>
            </button>
            <button
              type="button"
              onClick={cashOut}
              disabled={lane < 1}
              className="glass-gold w-full min-h-[52px] rounded-full px-5 py-1.5 font-display font-bold text-[#07080F] flex flex-col items-center justify-center leading-tight disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <span className="text-base">Cash Out</span>
              <span className="font-mono text-[11px] font-semibold opacity-80 tabular-nums">
                {lane < 1
                  ? 'cross one lane first'
                  : `×${currentMult.toFixed(2)} · ${formatCoins(currentPayout)} coins`}
              </span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={startRun}
            disabled={!hasValidBet || !canBet}
            className="glass-cobalt w-full min-h-[52px] rounded-full px-5 font-display font-bold text-base text-[#FFFDF8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {phase === 'idle' ? 'Start Run' : 'Play Again'}
          </button>
        )}
        {!hasValidBet && (
          <p className="text-[11px] text-[#FF9AA6]">
            {balance < MIN_BET
              ? 'Not enough coins — open your wallet for a free top-up.'
              : `Bet must be between ${MIN_BET} and ${formatCoins(balance)} coins.`}
          </p>
        )}
        <GameHistory game="chicken" />
      </aside>
    </div>
  );
}
