import { ChevronRight, Coins } from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import type { CasinoGameId } from '../../types/casino';
import { MIN_BET, formatCoins, shortSeed } from '../../utils/casinoFair';
import type { CasinoGameMeta } from '../../utils/casinoGames';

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
        <label htmlFor="casino-bet" className="text-xs font-semibold text-[#CBBDEB]">
          Bet amount
        </label>
        <span className="text-[11px] font-mono text-[#9A89C2]">
          Balance {formatCoins(balance)}
        </span>
      </div>
      <div className="relative">
        <span
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#FFD34D]"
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
          className="w-full h-12 rounded-xl bg-[#090418]/85 border border-[#A855F7]/25 pl-10 pr-3 font-mono text-base font-semibold text-[#F7F3FF] tabular-nums placeholder:text-[#6A5B93] transition-colors focus:border-[#C084FC]/80 focus:bg-[#0E0622] disabled:opacity-50 disabled:cursor-not-allowed"
        />
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {quickActions.map((action) => (
          <button
            key={action.label}
            type="button"
            disabled={controlsDisabled}
            onClick={action.run}
            className="h-8 rounded-full glass-control text-[11px] font-bold text-[#D8CDF2] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            {action.label}
          </button>
        ))}
      </div>
      {value > 0 && value < MIN_BET && (
        <p className="text-[11px] text-[#FF9BB0]">Minimum bet is {MIN_BET} coins.</p>
      )}
    </div>
  );
}

export function SeedChip({ seed }: { seed: string }) {
  if (!seed) return null;
  return (
    <span
      title={`Round seed ${seed}`}
      className="inline-flex items-center gap-1.5 rounded-full border border-[#A855F7]/20 bg-[#7C3AED]/10 px-2.5 py-1 font-mono text-[10px] text-[#A797CE]"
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
        <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#8E7DB6]">
          Recent plays
        </span>
        <span className="text-[10px] font-mono text-[#6A5B93]">local only</span>
      </div>
      {plays.length === 0 ? (
        <p className="text-xs text-[#7E6EA6]">No plays yet — your results will show up here.</p>
      ) : (
        <ul className="space-y-1.5">
          {plays.map((play) => {
            const profit = play.payout - play.bet;
            return (
              <li
                key={play.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#090418]/65 border border-[#A855F7]/15 px-3 py-1.5 text-xs"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      play.won ? 'bg-[#FFD34D]' : 'bg-[#FF6B8A]'
                    }`}
                  />
                  <span className="font-mono text-[#E4DAF7] font-semibold tabular-nums">
                    {play.won ? `×${play.multiplier.toFixed(2)}` : 'No win'}
                  </span>
                  <span className="text-[#8E7DB6] truncate">bet {formatCoins(play.bet)}</span>
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums shrink-0 ${
                    play.won ? 'text-[#FFD34D]' : 'text-[#FF8DA6]'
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

interface GameCardProps {
  game: CasinoGameMeta;
  onSelect: (game: CasinoGameId) => void;
  eager?: boolean;
  className?: string;
}

export function GameCard({ game, onSelect, eager = false, className = '' }: GameCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(game.id)}
      aria-label={`Play ${game.label}`}
      className={`casino-card group w-full text-left cursor-pointer ${className}`}
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <img
          src={game.art}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.08]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#0A0318]/90 via-[#0A0318]/20 to-transparent"
        />
        <span
          className="casino-card-art-title absolute inset-x-1 bottom-1.5 text-center leading-none text-[clamp(15px,1.45vw,22px)]"
          style={{ color: game.titleColor }}
        >
          {game.artTitle}
        </span>
      </div>
      <div className="px-3 py-2 bg-[#0E061F]/95 border-t border-[#A855F7]/20 flex items-center justify-between gap-2">
        <span className="font-display text-xs sm:text-sm font-bold text-[#F7F3FF] truncate">
          {game.label}
        </span>
        <ChevronRight className="w-3.5 h-3.5 text-[#9B7ED6] group-hover:text-[#FFD34D] transition-colors shrink-0" />
      </div>
    </button>
  );
}
