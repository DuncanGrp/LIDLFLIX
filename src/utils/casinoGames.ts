import type { CasinoGameId, CasinoPageId } from '../types/casino';

export type GameCategory = 'crash' | 'slots' | 'live' | 'jackpot';

export interface CasinoGameMeta {
  id: CasinoGameId;
  label: string;
  artTitle: string;
  tagline: string;
  art: string;
  titleColor: string;
  categories: GameCategory[];
  popular?: boolean;
}

export const GAME_CATEGORY_TABS: { id: 'all' | GameCategory; label: string }[] = [
  { id: 'all', label: 'All Games' },
  { id: 'slots', label: 'Slots' },
  { id: 'crash', label: 'Crash' },
  { id: 'live', label: 'Live Casino' },
  { id: 'jackpot', label: 'Jackpot' },
];

export const CASINO_GAMES: CasinoGameMeta[] = [
  {
    id: 'crash',
    label: 'Crash',
    artTitle: 'CRASH',
    tagline: 'Ride the rocket, cash out before it bursts.',
    art: '/casino/crash.png',
    titleColor: '#FFD23F',
    categories: ['crash'],
    popular: true,
  },
  {
    id: 'chicken',
    label: 'Chicken Run',
    artTitle: 'CHICKEN RUN',
    tagline: 'Hop lane by lane for rising multipliers.',
    art: '/casino/chicken.png',
    titleColor: '#FFD23F',
    categories: ['crash'],
    popular: true,
  },
  {
    id: 'slots',
    label: 'Slots',
    artTitle: 'SLOTS',
    tagline: 'Spin three reels — three sevens wins the jackpot.',
    art: '/casino/slots.png',
    titleColor: '#FFE066',
    categories: ['slots', 'jackpot'],
    popular: true,
  },
  {
    id: 'roulette',
    label: 'Roulette',
    artTitle: 'ROULETTE',
    tagline: 'European wheel with outside bets and straight numbers.',
    art: '/casino/roulette.png',
    titleColor: '#FFD23F',
    categories: ['live'],
    popular: true,
  },
  {
    id: 'blackjack',
    label: 'Blackjack',
    artTitle: 'BLACKJACK',
    tagline: 'Beat the dealer to 21. Blackjack pays 3:2.',
    art: '/casino/blackjack.png',
    titleColor: '#F3E8FF',
    categories: ['live'],
    popular: true,
  },
  {
    id: 'mines',
    label: 'Mines',
    artTitle: 'MINES',
    tagline: 'Reveal gems, dodge the mines and bank your streak.',
    art: '/casino/mines.png',
    titleColor: '#7DD3FC',
    categories: ['jackpot'],
  },
  {
    id: 'dice',
    label: 'Dice',
    artTitle: 'DICE',
    tagline: 'Pick your win chance and roll the lucky number.',
    art: '/casino/dice.png',
    titleColor: '#E0F2FE',
    categories: ['jackpot'],
  },
  {
    id: 'plinko',
    label: 'Plinko',
    artTitle: 'PLINKO',
    tagline: 'Drop a ball and bounce into a big multiplier.',
    art: '/casino/plinko.png',
    titleColor: '#F0ABFC',
    categories: ['jackpot'],
  },
  {
    id: 'keno',
    label: 'Keno',
    artTitle: 'KENO',
    tagline: 'Pick five numbers and match the draw.',
    art: '/casino/keno.png',
    titleColor: '#FDE047',
    categories: ['jackpot'],
  },
  {
    id: 'wheel',
    label: 'Wheel',
    artTitle: 'WHEEL',
    tagline: 'Spin the prize wheel for up to 3× your bet.',
    art: '/casino/wheel.png',
    titleColor: '#FFE066',
    categories: ['live', 'jackpot'],
  },
];

export const CASINO_GAME_MAP: Record<CasinoGameId, CasinoGameMeta> = CASINO_GAMES.reduce(
  (acc, game) => {
    acc[game.id] = game;
    return acc;
  },
  {} as Record<CasinoGameId, CasinoGameMeta>
);

export const POPULAR_GAME_IDS: CasinoGameId[] = [
  'crash',
  'chicken',
  'slots',
  'roulette',
  'blackjack',
];

export const CASINO_PAGE_TITLES: Record<CasinoPageId, string> = {
  home: 'Lobby',
  crash: 'Crash',
  chicken: 'Chicken Run',
  slots: 'Slots',
  roulette: 'Roulette',
  blackjack: 'Blackjack',
  mines: 'Mines',
  dice: 'Dice',
  plinko: 'Plinko',
  keno: 'Keno',
  wheel: 'Wheel',
  live: 'Live Casino',
  jackpot: 'Jackpot',
  rewards: 'Rewards',
  leaderboard: 'Leaderboard',
  settings: 'Settings',
};

// Simulated high-score names shown on the leaderboard and activity feeds.
export const CASINO_PROFILES = [
  'Player123',
  'GamerKing',
  'LuckyDude',
  'LuckyChick',
  'BetMaster',
  'Dreamer',
  'NeonAce',
  'HighRoller',
  'CoinQueen',
  'RocketFan',
];
