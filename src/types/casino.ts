export type CasinoGameId = 'crash' | 'chicken' | 'mines';

export interface CasinoPlay {
  id: string;
  game: CasinoGameId;
  bet: number;
  multiplier: number;
  payout: number;
  won: boolean;
  at: number;
}
