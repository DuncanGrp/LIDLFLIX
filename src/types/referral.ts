export const REFERRAL_WINDOW_DAYS = 28;
export const REFERRAL_WINDOW_MS = REFERRAL_WINDOW_DAYS * 24 * 60 * 60 * 1000;
export const MAX_REFERRAL_KEYS_PER_WINDOW = 5;
export const MAX_REFERRAL_WATCH_SECONDS = 315360000;

export interface ReferralTier {
  id: string;
  name: string;
  minWatchHours: number;
  keysPerWindow: number;
  keyDurationHours: number;
  keyIsLifetime: boolean;
}

export const REFERRAL_TIERS: ReferralTier[] = [
  {
    id: 'viewer',
    name: 'Viewer',
    minWatchHours: 0,
    keysPerWindow: 2,
    keyDurationHours: 24 * 7,
    keyIsLifetime: false,
  },
  {
    id: 'regular',
    name: 'Regular',
    minWatchHours: 10,
    keysPerWindow: 3,
    keyDurationHours: 24 * 30,
    keyIsLifetime: false,
  },
  {
    id: 'binge',
    name: 'Binge Watcher',
    minWatchHours: 25,
    keysPerWindow: 4,
    keyDurationHours: 24 * 90,
    keyIsLifetime: false,
  },
  {
    id: 'superfan',
    name: 'Superfan',
    minWatchHours: 50,
    keysPerWindow: 5,
    keyDurationHours: 24 * 365,
    keyIsLifetime: false,
  },
  {
    id: 'legend',
    name: 'Legend',
    minWatchHours: 100,
    keysPerWindow: 5,
    keyDurationHours: 0,
    keyIsLifetime: true,
  },
];

export interface ReferralState {
  uid: string;
  totalWatchSeconds: number;
  windowStartedAtMs: number;
  generatedInWindow: number;
  totalGenerated: number;
  lastKeyId: string;
  updatedAtMs: number;
}

export function getReferralTierForSeconds(watchSeconds: number): ReferralTier {
  const safeSeconds = Math.max(0, Number.isFinite(watchSeconds) ? watchSeconds : 0);
  let current = REFERRAL_TIERS[0];
  for (const tier of REFERRAL_TIERS) {
    if (safeSeconds >= tier.minWatchHours * 3600) {
      current = tier;
    }
  }
  return current;
}

export function getNextReferralTierForSeconds(watchSeconds: number): ReferralTier | null {
  const safeSeconds = Math.max(0, Number.isFinite(watchSeconds) ? watchSeconds : 0);
  for (const tier of REFERRAL_TIERS) {
    if (safeSeconds < tier.minWatchHours * 3600) {
      return tier;
    }
  }
  return null;
}

export function isReferralWindowActive(state: ReferralState | null, nowMs: number): boolean {
  if (!state) return false;
  return nowMs - state.windowStartedAtMs < REFERRAL_WINDOW_MS;
}

export function getReferralWindowResetAtMs(state: ReferralState | null): number {
  if (!state) return 0;
  return state.windowStartedAtMs + REFERRAL_WINDOW_MS;
}

export function formatWatchTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours <= 0) {
    return `${minutes} min`;
  }
  if (hours >= 10 || minutes === 0) {
    return `${hours} hr${hours === 1 ? '' : 's'}`;
  }
  return `${hours}h ${minutes}m`;
}

export function formatReferralWait(msRemaining: number): string {
  if (!Number.isFinite(msRemaining) || msRemaining <= 0) return 'now';
  const totalMinutes = Math.ceil(msRemaining / 60000);
  if (totalMinutes < 60) {
    return `${totalMinutes} min${totalMinutes === 1 ? '' : 's'}`;
  }
  const totalHours = Math.floor(totalMinutes / 60);
  if (totalHours < 48) {
    return `${totalHours} hour${totalHours === 1 ? '' : 's'}`;
  }
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return hours > 0 ? `${days}d ${hours}h` : `${days} day${days === 1 ? '' : 's'}`;
}
