export const MIN_BET = 10;
export const STARTING_BALANCE = 1000;
export const DAILY_BONUS = 250;
export const FAUCET_AMOUNT = 500;
export const FAUCET_THRESHOLD = 100;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const JACKPOT_SEED = 12500;
export const JACKPOT_RATE = 0.02;

const coinFormatter = new Intl.NumberFormat('en-US');

export function formatCoins(value: number): string {
  return coinFormatter.format(Math.max(0, Math.round(value)));
}

export function createSeed(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function seedToInt(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

// Deterministic mulberry32 stream keyed by seed string — every outcome in a round
// can be replayed from the displayed seed.
export function createOutcomes(seed: string, count: number): number[] {
  let state = seedToInt(seed) || 0x9e3779b9;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(next());
  return out;
}

export function shortSeed(seed: string): string {
  if (seed.length <= 12) return seed;
  return `${seed.slice(0, 6)}…${seed.slice(-4)}`;
}

// Crash multiplier curve: grows 9% per second of elapsed round time.
export const CRASH_GROWTH_PER_SECOND = 1.09;

export function crashMultiplierAt(elapsedMs: number): number {
  return Math.pow(CRASH_GROWTH_PER_SECOND, elapsedMs / 1000);
}

export function crashPointFromOutcome(u: number): number {
  const clamped = Math.min(0.999999, Math.max(0, u));
  if (clamped < 0.03) return 1;
  const raw = 0.97 / (1 - clamped);
  return Math.min(5000, Math.max(1, Math.floor(raw * 100) / 100));
}

export function pickMinePositions(seed: string, count: number): number[] {
  const floats = createOutcomes(`${seed}:mines`, 24);
  const positions = Array.from({ length: 25 }, (_, i) => i);
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(floats[i] * (25 - i));
    const tmp = positions[i];
    positions[i] = positions[j];
    positions[j] = tmp;
  }
  return positions.slice(0, count).sort((a, b) => a - b);
}

// Deterministic partial Fisher-Yates permutation for any range, keyed by seed.
export function pickUnique(seed: string, size: number, count: number): number[] {
  const floats = createOutcomes(seed, size);
  const positions = Array.from({ length: size }, (_, i) => i);
  const take = Math.min(count, size);
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(floats[i] * (size - i));
    const tmp = positions[i];
    positions[i] = positions[j];
    positions[j] = tmp;
  }
  return positions.slice(0, take);
}

// Fair odds for k safe tiles given m mines, with a 3% house edge.
export function minesMultiplier(revealedCount: number, mineCount: number): number {
  if (revealedCount <= 0) return 1;
  let fair = 1;
  for (let i = 0; i < revealedCount; i++) {
    fair *= (25 - i) / (25 - mineCount - i);
  }
  return fair * 0.97;
}
