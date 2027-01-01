import { Coins } from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import type { CasinoGameId } from '../../types/casino';
import { MIN_BET, formatCoins, shortSeed } from '../../utils/casinoFair';

interface BetFieldProps {
  value: number;
  onChange: (next: number) => void;
  balance: number;
  disabled?: boolean;
}

export function BetField({ value, onChange, balance, disabled = false }: BetFieldProps) {
  const max = Math.max(0, balance);
  const clamp = (n: number) => Math.max(0, Math.min(max, Math.floor(n)));
  const setSafe = (n: number) => onChange(clamp(n));
  const controlsDisabled = disabled || max < MIN_BET;

  const quickActions: { label: string; run: () => void }[] = [
    { label: '½', run: () => setSafe(Math.max(MIN_BET, Math.floor(value / 2))) },
    { label: '2×', run: () => setSafe(value * 2) },
    { label: '+100', run: () => setSafe(value + 100) },
    { label: 'Max', run: () => setSafe(max) },
  ];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="casino-bet" className="text-xs font-medium text-[#A9B0C4]">
          Bet amount
        </label>
        <span className="text-[11px] font-mono text-[#878EA3]">
          Balance {formatCoins(balance)}
        </span>
      </div>
      <div className="relative">
        <span
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#FFC857]"
          aria-hidden="true"
        >
          <Coins className="w-4 h-4" />
        </span>
        <input
          id="casino-bet"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={value === 0 ? '' : String(value)}
          placeholder="0"
          disabled={disabled}
          onChange={(e) => {
            const raw = e.target.value.replace(/[^0-9]/g, '');
            onChange(raw === '' ? 0 : clamp(Number(raw)));
          }}
          onBlur={() => {
            if (value < MIN_BET && max >= MIN_BET) setSafe(MIN_BET);
          }}
          className="w-full h-12 rounded-xl bg-[#07080F]/70 border border-[#F8F7F3]/12 pl-10 pr-3 font-mono text-base font-semibold text-[#F8F7F3] tabular-nums placeholder:text-[#565C6E] transition-colors focus:border-[#FFC857]/70 focus:bg-[#0B0D18] disabled:opacity-50 disabled:cursor-not-allowed"
        />
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {quickActions.map((action) => (
          <button
            key={action.label}
            type="button"
            disabled={controlsDisabled}
            onClick={action.run}
            className="h-8 rounded-full glass-control text-[11px] font-bold text-[#CDD2E1] hover:text-[#F8F7F3] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            {action.label}
          </button>
        ))}
      </div>
      {value > 0 && value < MIN_BET && (
        <p className="text-[11px] text-[#FF9AA6]">Minimum bet is {MIN_BET} coins.</p>
      )}
    </div>
  );
}

export function SeedChip({ seed }: { seed: string }) {
  if (!seed) return null;
  return (
    <span
      title={`Round seed ${seed}`}
      className="inline-flex items-center gap-1.5 rounded-full border border-[#F8F7F3]/10 bg-[#F8F7F3]/[0.03] px-2.5 py-1 font-mono text-[10px] text-[#878EA3]"
    >
      seed {shortSeed(seed)}
    </span>
  );
}

export function GameHistory({ game }: { game: CasinoGameId }) {
  const { history } = useCasinoWallet();
  const plays = history.filter((play) => play.game === game).slice(0, 6);

  return (
    <div className="pt-1">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#6F768A]">
          Recent plays
        </span>
        <span className="text-[10px] font-mono text-[#565C6E]">local only</span>
      </div>
      {plays.length === 0 ? (
        <p className="text-xs text-[#6F768A]">No plays yet — your results will show up here.</p>
      ) : (
        <ul className="space-y-1.5">
          {plays.map((play) => {
            const profit = play.payout - play.bet;
            return (
              <li
                key={play.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#07080F]/50 border border-[#F8F7F3]/[0.05] px-3 py-1.5 text-xs"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      play.won ? 'bg-[#FFC857]' : 'bg-[#FF5566]'
                    }`}
                  />
                  <span className="font-mono text-[#CDD2E1] tabular-nums">
                    {play.won ? `×${play.multiplier.toFixed(2)}` : 'No win'}
                  </span>
                  <span className="text-[#6F768A] truncate">bet {formatCoins(play.bet)}</span>
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums shrink-0 ${
                    play.won ? 'text-[#FFC857]' : 'text-[#FF9AA6]'
                  }`}
                >
                  {play.won ? '+' : '−'}
                  {formatCoins(Math.abs(profit))}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
