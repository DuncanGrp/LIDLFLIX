export interface CineSrcServerOption {
  id: string;
  name: string;
  regionLabel?: string;
  featured?: boolean;
  rank?: number;
  flags?: string[];
}

export const CINESRC_AUTO_SERVER: CineSrcServerOption = {
  id: 'auto',
  name: 'Auto (Best Available)',
};

export const CINESRC_SERVERS: CineSrcServerOption[] = [
  { id: 'nebula', name: 'Nebula', featured: true, rank: 120, flags: ['us'] },
  { id: 'light', name: 'Light', rank: 111, flags: ['us'] },
  { id: 'flux', name: 'Flux', rank: 110.5, flags: ['us'] },
  { id: 'erebus', name: 'Erebus', rank: 100, flags: ['us'] },
  { id: 'ember', name: 'Ember', rank: 99.5, flags: ['us'] },
  { id: 'comet', name: 'Comet', rank: 99, flags: ['us'] },
  { id: 'frost', name: 'Frost', rank: 98.5, flags: ['us'] },
  { id: 'wave', name: 'Wave', rank: 98, flags: ['us'] },
  { id: 'orbit', name: 'Orbit', rank: 92, flags: ['us'] },
  { id: 'storm', name: 'Storm', rank: 91, flags: ['us'] },
  { id: 'aurora', name: 'Aurora', rank: 90, flags: ['us'] },
  { id: 'river', name: 'River', rank: 88, flags: ['us'] },
  { id: 'surge', name: 'Surge', rank: 86, flags: ['us'] },
  { id: 'mist', name: 'Mist', rank: 85, flags: ['us'] },
  { id: 'tempest', name: 'Tempest', rank: 81, flags: ['us'] },
  { id: 'thunder', name: 'Thunder', rank: 80, flags: ['us'] },
  { id: 'paris', name: 'Paris', regionLabel: 'FR / EN', rank: 72, flags: ['fr'] },
  { id: 'brisa', name: 'Brisa', regionLabel: 'ES / LAT', rank: 62, flags: ['mx'] },
];

const SERVER_STORAGE_KEY = 'lidlflix_cinesrc_server';

function resolveServerApiBase(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (
      host === 'lidlflix.co.uk' ||
      host === 'www.lidlflix.co.uk' ||
      host.endsWith('.github.io')
    ) {
      return 'https://lidlflix.onrender.com';
    }
  }
  return '';
}

export async function fetchLiveCineSrcServers(): Promise<CineSrcServerOption[]> {
  try {
    const res = await fetch(`${resolveServerApiBase()}/api/cinesrc/servers`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return CINESRC_SERVERS;
    const data = (await res.json()) as { servers?: CineSrcServerOption[] };
    if (Array.isArray(data.servers) && data.servers.length > 0) {
      return data.servers;
    }
  } catch {
    // Fall back silently to built-in catalog
  }
  return CINESRC_SERVERS;
}

export function readPreferredCineSrcServer(servers: CineSrcServerOption[] = CINESRC_SERVERS): string {
  try {
    const saved = window.localStorage.getItem(SERVER_STORAGE_KEY);
    if (saved === 'auto' || (saved && servers.some((s) => s.id === saved))) {
      return saved;
    }
    if (saved && /^[a-z0-9_-]{2,30}$/i.test(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'auto';
}

export function writePreferredCineSrcServer(serverId: string): void {
  try {
    window.localStorage.setItem(SERVER_STORAGE_KEY, serverId);
  } catch {
    // Ignore storage errors
  }
}

export type ServerHealthStatus = 'ok' | 'slow' | 'failed';

export function getCineSrcServerById(
  serverId?: string | null,
  servers: CineSrcServerOption[] = CINESRC_SERVERS
): CineSrcServerOption {
  if (!serverId || serverId === 'auto') return CINESRC_AUTO_SERVER;
  return servers.find((s) => s.id === serverId) || { id: serverId, name: serverId };
}

export function getNextCineSrcServerId(
  currentId: string,
  servers: CineSrcServerOption[] = CINESRC_SERVERS,
  healthMap?: Record<string, ServerHealthStatus>
): string {
  if (servers.length === 0) return 'nebula';
  const idx = servers.findIndex((s) => s.id === currentId);
  const startIdx = idx === -1 ? 0 : (idx + 1) % servers.length;

  if (healthMap && Object.keys(healthMap).length > 0) {
    // First pass: prefer untried or healthy servers
    for (let offset = 0; offset < servers.length; offset += 1) {
      const candidate = servers[(startIdx + offset) % servers.length];
      if (candidate.id === currentId && servers.length > 1) continue;
      const status = healthMap[candidate.id];
      if (status !== 'failed' && status !== 'slow') {
        return candidate.id;
      }
    }
    // Second pass: allow slow servers before retrying failed ones
    for (let offset = 0; offset < servers.length; offset += 1) {
      const candidate = servers[(startIdx + offset) % servers.length];
      if (candidate.id === currentId && servers.length > 1) continue;
      if (healthMap[candidate.id] !== 'failed') {
        return candidate.id;
      }
    }
  }

  return servers[startIdx].id;
}
