import { useEffect, useState } from 'react';
import { Coins, Gift, ShieldCheck, X, Zap } from 'lucide-react';
import { useCasinoWallet } from '../../context/CasinoWalletContext';
import type { CasinoGameId } from '../../types/casino';
import {
  DAILY_BONUS,
  FAUCET_AMOUNT,
  FAUCET_THRESHOLD,
  formatCoins,
} from '../../utils/casinoFair';

interface CasinoWalletModalProps {
  open: boolean;
  onClose: () => void;
}

const GAME_LABELS: Record<CasinoGameId, string> = {
  crash: 'Crash',
  chicken: 'Chicken Run',
  mines: 'Mines',
};

function formatCountdown(ms: number): string {
  const totalMinutes = Math.max(0, Math.ceil(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

export function CasinoWalletModal({ open, onClose }: CasinoWalletModalProps) {
  const {
    balance,
    wagered,
    won,
    bestWin,
    history,
    claimDaily,
    claimFaucet,
    nextDailyAt,
  } = useCasinoWallet();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const dailyReady = nextDailyAt === 0 || now >= nextDailyAt;
  const faucetReady = balance < FAUCET_THRESHOLD;
  const recent = history.slice(0, 7);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Your wallet"
        className="w-full max-w-md glass-elevated rounded-3xl p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-[#FFC857]/15 text-[#FFC857] flex items-center justify-center">
              <Coins className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-xl font-bold text-[#F8F7F3] leading-tight">
                Your wallet
              </h2>
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#878EA3]">
                Virtual coins · no cash value
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet"
            className="w-9 h-9 rounded-xl glass-control text-[#A9B0C4] hover:text-[#F8F7F3] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl border border-[#FFC857]/25 bg-gradient-to-br from-[#FFC857]/15 via-[#111320]/80 to-[#0C0F1D] p-5">
          <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C3C9D8]">
            Coin balance
          </p>
          <p className="mt-1 font-display text-4xl font-extrabold text-[#FFC857] tabular-nums leading-none">
            {formatCoins(balance)}
          </p>
          <p className="mt-2 text-xs text-[#A9B0C4]">
            Free play coins — they can&apos;t be bought, sold or withdrawn.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Wagered', value: wagered },
            { label: 'Total won', value: won },
            { label: 'Best win', value: bestWin },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-[#F8F7F3]/[0.07] bg-[#07080F]/55 px-3 py-2.5"
            >
              <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#6F768A]">
                {stat.label}
              </p>
              <p className="mt-1 font-display text-base font-bold text-[#F8F7F3] tabular-nums">
                {formatCoins(stat.value)}
              </p>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <button
            type="button"
            disabled={!dailyReady}
            onClick={() => claimDaily()}
            className={`w-full rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left transition-all ${
              dailyReady
                ? 'glass-gold cursor-pointer'
                : 'border border-[#F8F7F3]/10 bg-[#F8F7F3]/[0.03] text-[#6F768A] cursor-not-allowed'
            }`}
          >
            <span className="flex items-center gap-3">
              <Gift className={`w-5 h-5 ${dailyReady ? '' : 'opacity-50'}`} />
              <span>
                <span className="block text-sm font-bold">Daily bonus</span>
                <span className={`block text-[11px] ${dailyReady ? 'opacity-75' : ''}`}>
                  {dailyReady
                    ? 'Free coins, once every 24 hours'
                    : `Next bonus in ${formatCountdown(nextDailyAt - now)}`}
                </span>
              </span>
            </span>
            <span className="font-mono text-sm font-bold shrink-0">+{DAILY_BONUS}</span>
          </button>

          <button
            type="button"
            disabled={!faucetReady}
            onClick={() => claimFaucet()}
            className={`w-full rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left transition-all ${
              faucetReady
                ? 'glass-cobalt text-[#FFFDF8] cursor-pointer'
                : 'border border-[#F8F7F3]/10 bg-[#F8F7F3]/[0.03] text-[#6F768A] cursor-not-allowed'
            }`}
          >
            <span className="flex items-center gap-3">
              <Zap className="w-5 h-5" />
              <span>
                <span className="block text-sm font-bold">Free top-up</span>
                <span className="block text-[11px] opacity-75">
                  {faucetReady
                    ? 'Balance is low — grab a refill'
                    : `Unlocks below ${FAUCET_THRESHOLD} coins`}
                </span>
              </span>
            </span>
            <span className="font-mono text-sm font-bold shrink-0">+{FAUCET_AMOUNT}</span>
          </button>
        </div>

        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#6F768A] mb-2">
            Latest plays
          </p>
          {recent.length === 0 ? (
            <p className="text-xs text-[#6F768A]">Nothing yet — pick a game and place a bet.</p>
          ) : (
            <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {recent.map((play) => {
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
                      <span className="text-[#CDD2E1] truncate">{GAME_LABELS[play.game]}</span>
                      <span className="font-mono text-[#6F768A] tabular-nums">
                        {play.won ? `×${play.multiplier.toFixed(2)}` : 'loss'}
                      </span>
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

        <div className="flex items-start gap-2.5 rounded-2xl border border-[#F8F7F3]/[0.07] bg-[#07080F]/45 px-3.5 py-3">
          <ShieldCheck className="w-4 h-4 text-[#FFC857] shrink-0 mt-0.5" />
          <p className="text-[11px] text-[#878EA3] leading-relaxed">
            LIDLFLIX Play is entertainment only. Outcomes come from a local random seed and your
            balance is saved in this browser. No real money is involved.
          </p>
        </div>
      </div>
    </div>
  );
}
