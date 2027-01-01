import { useEffect, useRef, useState } from 'react';
import { Bomb, Diamond, Gem } from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import {
  MIN_BET,
  createSeed,
  formatCoins,
  minesMultiplier,
  pickMinePositions,
} from '../../utils/casinoFair';
import { BetField, GameHistory, SeedChip } from './CasinoUi';

type MinesPhase = 'idle' | 'active' | 'lost' | 'cashed';

const MINE_PRESETS = [1, 3, 5, 10, 15, 24] as const;

interface ActiveRun {
  bet: number;
  mineCount: number;
  settled: boolean;
}

interface LastRound {
  outcome: 'cashed' | 'lost';
  bet: number;
  multiplier: number;
  profit: number;
}

export function MinesGame() {
  const { balance, placeBet, settleBet } = useCasinoWallet();
  const [bet, setBet] = useState(50);
  const [mineCount, setMineCount] = useState(3);
  const [phase, setPhase] = useState<MinesPhase>('idle');
  const [revealed, setRevealed] = useState<number[]>([]);
  const [mines, setMines] = useState<number[]>([]);
  const [hitIndex, setHitIndex] = useState<number | null>(null);
  const [seed, setSeed] = useState('');
  const [lastRound, setLastRound] = useState<LastRound | null>(null);
  const activeRef = useRef<ActiveRun | null>(null);

  useEffect(() => {
    return () => {
      const active = activeRef.current;
      if (active && !active.settled) {
        active.settled = true;
        settleBet('mines', active.bet, 0, 0);
      }
    };
  }, [settleBet]);

  const canBet = balance >= MIN_BET;
  const hasValidBet = bet >= MIN_BET && bet <= balance;
  const safeTotal = 25 - mineCount;
  const currentRaw = minesMultiplier(revealed.length, mineCount);
  const nextRaw = minesMultiplier(Math.min(safeTotal, revealed.length + 1), mineCount);
  const currentPayout = Math.floor(bet * currentRaw);
  const displayMult =
    phase === 'lost'
      ? 0
      : phase === 'cashed' && lastRound
        ? lastRound.multiplier
        : currentRaw;

  function startRound() {
    const amount = Math.floor(bet);
    if (amount < MIN_BET || amount > balance) return;
    if (!placeBet(amount)) return;
    const nextSeed = createSeed();
    const picked = pickMinePositions(nextSeed, mineCount);
    activeRef.current = { bet: amount, mineCount, settled: false };
    setSeed(nextSeed);
    setMines(picked);
    setRevealed([]);
    setHitIndex(null);
    setLastRound(null);
    setPhase('active');
  }

  function revealTile(index: number) {
    const active = activeRef.current;
    if (phase !== 'active' || !active || active.settled) return;
    if (revealed.includes(index)) return;
    if (mines.includes(index)) {
      active.settled = true;
      setHitIndex(index);
      setLastRound({ outcome: 'lost', bet: active.bet, multiplier: 0, profit: -active.bet });
      setPhase('lost');
      settleBet('mines', active.bet, 0, 0);
      return;
    }
    const nextRevealed = [...revealed, index];
    setRevealed(nextRevealed);
    if (nextRevealed.length >= safeTotal) {
      active.settled = true;
      const raw = minesMultiplier(nextRevealed.length, active.mineCount);
      const payout = Math.floor(active.bet * raw);
      settleBet('mines', active.bet, raw, payout);
      setLastRound({
        outcome: 'cashed',
        bet: active.bet,
        multiplier: raw,
        profit: payout - active.bet,
      });
      setPhase('cashed');
    }
  }

  function cashOut() {
    const active = activeRef.current;
    if (phase !== 'active' || revealed.length < 1 || !active || active.settled) return;
    active.settled = true;
    const raw = minesMultiplier(revealed.length, active.mineCount);
    const payout = Math.floor(active.bet * raw);
    settleBet('mines', active.bet, raw, payout);
    setLastRound({
      outcome: 'cashed',
      bet: active.bet,
      multiplier: raw,
      profit: payout - active.bet,
    });
    setPhase('cashed');
  }

  function selectMines(count: number) {
    if (phase === 'active' || count === mineCount) return;
    setMineCount(count);
    if (phase !== 'idle') {
      activeRef.current = null;
      setPhase('idle');
      setRevealed([]);
      setMines([]);
      setHitIndex(null);
      setLastRound(null);
      setSeed('');
    }
  }

  let statusMessage: string;
  let statusTone = 'border-[#F8F7F3]/[0.07] bg-[#07080F]/45 text-[#A9B0C4]';
  if (phase === 'idle') {
    statusMessage = `Choose your mine count, set a bet and start digging — more mines mean bigger multipliers.`;
  } else if (phase === 'active') {
    statusMessage =
      revealed.length === 0
        ? `Tap any tile to reveal your first gem — it pays ×${minesMultiplier(1, mineCount).toFixed(2)}.`
        : `Cash out ${formatCoins(currentPayout)} coins at ×${currentRaw.toFixed(
            2
          )}, or keep digging — next tile pays ×${nextRaw.toFixed(2)}.`;
  } else if (phase === 'lost' && lastRound) {
    statusMessage = `Boom — that tile was a mine. Lost ${formatCoins(lastRound.bet)} coins.`;
    statusTone = 'border-[#FF3B4E]/30 bg-[#FF3B4E]/10 text-[#FF9AA6]';
  } else if (phase === 'cashed' && lastRound) {
    statusMessage = `Cashed out at ×${lastRound.multiplier.toFixed(2)} · +${formatCoins(
      lastRound.profit
    )} coins`;
    statusTone = 'border-[#FFC857]/30 bg-[#FFC857]/10 text-[#FFC857]';
  } else {
    statusMessage = '';
  }

  const showAll = phase === 'lost' || phase === 'cashed';

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="glass-surface rounded-3xl overflow-hidden relative">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#2E9E7D] to-[#1F4D3C] text-[#F8F7F3] flex items-center justify-center shrink-0">
              <Bomb className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#F8F7F3] leading-tight">Mines</p>
              <p className="text-[11px] text-[#878EA3] truncate">
                Reveal gems, dodge the mines
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="block text-[9px] font-mono uppercase tracking-[0.16em] text-[#6F768A]">
              Multiplier
            </span>
            <span
              className={`font-display text-2xl sm:text-3xl font-extrabold tabular-nums leading-none ${
                phase === 'lost'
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

        <div className="px-3 sm:px-5 py-4">
          <div className="mx-auto max-w-[460px] rounded-2xl bg-[#05060C]/75 border border-[#F8F7F3]/[0.06] p-2 sm:p-3">
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
              {Array.from({ length: 25 }, (_, index) => {
                const isRevealed = revealed.includes(index);
                const isMine = mines.includes(index);
                const isHit = phase === 'lost' && hitIndex === index;
                const showMine = isMine && showAll;
                const interactive = phase === 'active';

                let tileClass =
                  'border-[#F8F7F3]/[0.08] bg-gradient-to-br from-[#121524] to-[#0B0E1A] text-[#6F768A]';
                let content = <Gem className="w-4 h-4 sm:w-6 sm:h-6 opacity-25" />;

                if (isRevealed) {
                  tileClass =
                    'border-[#3DBE8F]/50 bg-gradient-to-br from-[#2E9E7D]/40 to-[#123327]/40 text-[#8FF0C7] shadow-[0_0_24px_-10px_rgba(61,190,143,0.65)] casino-pop';
                  content = <Diamond className="w-4 h-4 sm:w-6 sm:h-6" />;
                } else if (isHit) {
                  tileClass =
                    'border-[#FF5566]/80 bg-gradient-to-br from-[#FF3B4E] to-[#A32432] text-white shadow-[0_0_28px_-8px_rgba(255,59,78,0.75)] casino-pop';
                  content = <Bomb className="w-4 h-4 sm:w-6 sm:h-6" />;
                } else if (showMine) {
                  tileClass =
                    'border-[#FF3B4E]/20 bg-[#FF3B4E]/[0.06] text-[#FF9AA6]/60';
                  content = <Bomb className="w-4 h-4 sm:w-6 sm:h-6" />;
                } else if (showAll) {
                  tileClass =
                    'border-[#F8F7F3]/[0.05] bg-[#F8F7F3]/[0.02] text-[#565C6E]';
                  content = <Diamond className="w-4 h-4 sm:w-6 sm:h-6 opacity-20" />;
                } else if (interactive) {
                  tileClass =
                    'border-[#F8F7F3]/10 bg-gradient-to-br from-[#151929] to-[#0E1120] text-[#878EA3] cursor-pointer hover:border-[#FFC857]/60 hover:text-[#FFC857] hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-14px_rgba(255,200,87,0.6)] active:scale-[0.97]';
                  content = (
                    <Gem className="w-4 h-4 sm:w-6 sm:h-6 opacity-25 group-hover:opacity-80 transition-opacity" />
                  );
                }

                return (
                  <button
                    key={index}
                    type="button"
                    onClick={() => revealTile(index)}
                    disabled={!interactive}
                    aria-label={
                      isRevealed
                        ? `Gem revealed at tile ${index + 1}`
                        : isHit
                          ? `Mine hit at tile ${index + 1}`
                          : `Tile ${index + 1}`
                    }
                    className={`group relative aspect-square rounded-xl sm:rounded-2xl border flex items-center justify-center transition-all duration-150 select-none disabled:cursor-default cursor-pointer ${tileClass}`}
                  >
                    {content}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-between text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.16em] text-[#6F768A]">
              <span>
                {mineCount} mine{mineCount === 1 ? '' : 's'}
              </span>
              <span className="tabular-nums">
                {revealed.length}/{safeTotal} gems found
              </span>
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
              5 × 5 grid · 3% house edge
            </span>
            <SeedChip seed={seed} />
          </div>
        </div>
      </section>

      <aside className="glass-surface rounded-3xl p-4 sm:p-5 space-y-4 h-fit">
        <div>
          <h2 className="font-display font-bold text-lg text-[#F8F7F3]">Place your bet</h2>
          <p className="text-xs text-[#878EA3]">
            Every safe tile boosts your multiplier. Cash out before you hit a mine.
          </p>
        </div>
        <BetField
          value={bet}
          onChange={setBet}
          balance={balance}
          disabled={phase === 'active'}
        />
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#A9B0C4]">Mines</span>
            <span className="font-mono text-[11px] text-[#878EA3] tabular-nums">
              next tile ×{nextRaw.toFixed(2)}
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {MINE_PRESETS.map((count) => {
              const selected = count === mineCount;
              return (
                <button
                  key={count}
                  type="button"
                  disabled={phase === 'active'}
                  onClick={() => selectMines(count)}
                  className={`h-9 rounded-full font-mono text-xs font-bold tabular-nums transition-all cursor-pointer disabled:cursor-not-allowed ${
                    selected
                      ? 'glass-cobalt text-[#FFFDF8]'
                      : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
                  } ${phase === 'active' && !selected ? 'opacity-40' : ''}`}
                >
                  {count}
                </button>
              );
            })}
          </div>
        </div>

        {phase === 'active' ? (
          <button
            type="button"
            onClick={cashOut}
            disabled={revealed.length < 1}
            className="glass-gold w-full min-h-[52px] rounded-full px-5 py-1.5 font-display font-bold text-[#07080F] flex flex-col items-center justify-center leading-tight disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <span className="text-base">Cash Out</span>
            <span className="font-mono text-[11px] font-semibold opacity-80 tabular-nums">
              {revealed.length < 1
                ? 'reveal a gem first'
                : `×${currentRaw.toFixed(2)} · ${formatCoins(currentPayout)} coins`}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={startRound}
            disabled={!hasValidBet || !canBet}
            className="glass-cobalt w-full min-h-[52px] rounded-full px-5 font-display font-bold text-base text-[#FFFDF8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {phase === 'idle' ? 'Start Round' : 'Play Again'}
          </button>
        )}
        {!hasValidBet && (
          <p className="text-[11px] text-[#FF9AA6]">
            {balance < MIN_BET
              ? 'Not enough coins — open your wallet for a free top-up.'
              : `Bet must be between ${MIN_BET} and ${formatCoins(balance)} coins.`}
          </p>
        )}
        <GameHistory game="mines" />
      </aside>
    </div>
  );
}
