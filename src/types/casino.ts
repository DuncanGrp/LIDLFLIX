export const CASINO_GAME_IDS = [
  'crash',
  'chicken',
  'slots',
  'roulette',
  'blackjack',
  'mines',
  'dice',
  'plinko',
  'keno',
  'wheel',
] as const;

export type CasinoGameId = (typeof CASINO_GAME_IDS)[number];

export const CASINO_PAGE_IDS = [
  'home',
  ...CASINO_GAME_IDS,
  'live',
  'jackpot',
  'rewards',
  'leaderboard',
  'settings',
] as const;

export type CasinoPageId = (typeof CASINO_PAGE_IDS)[number];

export function isCasinoGameId(value: string): value is CasinoGameId {
  return (CASINO_GAME_IDS as readonly string[]).includes(value);
}

export function isCasinoPageId(value: string): value is CasinoPageId {
  return (CASINO_PAGE_IDS as readonly string[]).includes(value);
}

export interface CasinoPlay {
  id: string;
  game: CasinoGameId;
  bet: number;
  multiplier: number;
  payout: number;
  won: boolean;
  at: number;
}
