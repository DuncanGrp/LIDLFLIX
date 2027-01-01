import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { CASINO_GAME_IDS, type CasinoGameId, type CasinoPlay } from '../types/casino';
import {
  DAILY_BONUS,
  DAY_MS,
  FAUCET_AMOUNT,
  FAUCET_THRESHOLD,
  JACKPOT_RATE,
  JACKPOT_SEED,
  MIN_BET,
  STARTING_BALANCE,
} from '../utils/casinoFair';

export type { CasinoGameId, CasinoPlay };

interface WalletState {
  balance: number;
  wagered: number;
  won: number;
  bestWin: number;
  lastDailyAt: number;
  jackpotPool: number;
  history: CasinoPlay[];
}

interface CasinoWalletValue extends WalletState {
  placeBet: (bet: number) => boolean;
  settleBet: (game: CasinoGameId, bet: number, multiplier: number, payout: number) => void;
  claimDaily: () => boolean;
  claimFaucet: () => boolean;
  resetWallet: () => void;
  nextDailyAt: number;
}

const STORAGE_KEY = 'lidlflix_casino_wallet_v1';

const DEFAULT_STATE: WalletState = {
  balance: STARTING_BALANCE,
  wagered: 0,
  won: 0,
  bestWin: 0,
  lastDailyAt: 0,
  jackpotPool: JACKPOT_SEED,
  history: [],
};

function sanitizeNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
}

function isValidGame(value: unknown): value is CasinoGameId {
  return typeof value === 'string' && (CASINO_GAME_IDS as readonly string[]).includes(value);
}

function loadState(): WalletState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<WalletState>;
    const history = Array.isArray(parsed.history)
      ? parsed.history
          .filter(
            (item): item is CasinoPlay =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              isValidGame(item.game) &&
              typeof item.bet === 'number' &&
              typeof item.multiplier === 'number' &&
              typeof item.payout === 'number' &&
              typeof item.won === 'boolean' &&
              typeof item.at === 'number'
          )
          .slice(0, 40)
      : [];
    return {
      balance: sanitizeNumber(parsed.balance, STARTING_BALANCE),
      wagered: sanitizeNumber(parsed.wagered, 0),
      won: sanitizeNumber(parsed.won, 0),
      bestWin: sanitizeNumber(parsed.bestWin, 0),
      lastDailyAt: sanitizeNumber(parsed.lastDailyAt, 0),
      jackpotPool: Math.max(JACKPOT_SEED, sanitizeNumber(parsed.jackpotPool, JACKPOT_SEED)),
      history,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

const CasinoWalletContext = createContext<CasinoWalletValue | null>(null);

export function CasinoWalletProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WalletState>(loadState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota / privacy mode errors — wallet still works for the session
    }
  }, [state]);

  const placeBet = useCallback(
    (bet: number): boolean => {
      const amount = Math.floor(bet);
      if (!Number.isFinite(amount) || amount < MIN_BET) return false;
      if (amount > state.balance) return false;
      setState((prev) => {
        if (prev.balance < amount) return prev;
        return {
          ...prev,
          balance: prev.balance - amount,
          wagered: prev.wagered + amount,
          jackpotPool: prev.jackpotPool + Math.max(1, Math.floor(amount * JACKPOT_RATE)),
        };
      });
      return true;
    },
    [state.balance]
  );

  const settleBet = useCallback(
    (game: CasinoGameId, bet: number, multiplier: number, payout: number) => {
      const safeBet = Math.max(0, Math.floor(bet));
      const safePayout = Math.max(0, Math.floor(payout));
      const safeMultiplier = Math.max(0, multiplier);
      setState((prev) => {
        let finalPayout = safePayout;
        let nextJackpot = prev.jackpotPool;
        // Triple sevens (100x) on Slots wins the whole progressive coin jackpot.
        if (game === 'slots' && safeMultiplier >= 100) {
          finalPayout = safePayout + prev.jackpotPool;
          nextJackpot = JACKPOT_SEED;
        }
        const at = Date.now();
        const play: CasinoPlay = {
          id: `${at}-${Math.random().toString(36).slice(2, 8)}`,
          game,
          bet: safeBet,
          multiplier: safeMultiplier,
          payout: finalPayout,
          won: finalPayout > 0,
          at,
        };
        return {
          ...prev,
          balance: prev.balance + finalPayout,
          won: prev.won + finalPayout,
          bestWin: Math.max(prev.bestWin, finalPayout),
          jackpotPool: nextJackpot,
          history: [play, ...prev.history].slice(0, 40),
        };
      });
    },
    []
  );

  const claimDaily = useCallback((): boolean => {
    const now = Date.now();
    if (state.lastDailyAt > 0 && now - state.lastDailyAt < DAY_MS) return false;
    setState((prev) => {
      if (prev.lastDailyAt > 0 && now - prev.lastDailyAt < DAY_MS) return prev;
      return { ...prev, balance: prev.balance + DAILY_BONUS, lastDailyAt: now };
    });
    return true;
  }, [state.lastDailyAt]);

  const claimFaucet = useCallback((): boolean => {
    if (state.balance >= FAUCET_THRESHOLD) return false;
    setState((prev) => {
      if (prev.balance >= FAUCET_THRESHOLD) return prev;
      return { ...prev, balance: prev.balance + FAUCET_AMOUNT };
    });
    return true;
  }, [state.balance]);

  const resetWallet = useCallback(() => {
    setState({ ...DEFAULT_STATE, history: [] });
  }, []);

  const value = useMemo<CasinoWalletValue>(
    () => ({
      ...state,
      placeBet,
      settleBet,
      claimDaily,
      claimFaucet,
      resetWallet,
      nextDailyAt: state.lastDailyAt > 0 ? state.lastDailyAt + DAY_MS : 0,
    }),
    [state, placeBet, settleBet, claimDaily, claimFaucet, resetWallet]
  );

  return <CasinoWalletContext.Provider value={value}>{children}</CasinoWalletContext.Provider>;
}

export function useCasinoWallet(): CasinoWalletValue {
  const ctx = useContext(CasinoWalletContext);
  if (!ctx) throw new Error('useCasinoWallet must be used within CasinoWalletProvider');
  return ctx;
}
