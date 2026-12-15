export interface CineSrcServerOption {
  id: string;
  name: string;
  regionLabel?: string;
  quickPick?: boolean;
}

export const CINESRC_AUTO_SERVER: CineSrcServerOption = {
  id: 'auto',
  name: 'Auto',
  quickPick: true,
};

export const CINESRC_SERVERS: CineSrcServerOption[] = [
  { id: 'nebula', name: 'Nebula', quickPick: true },
  { id: 'light', name: 'Light', quickPick: true },
  { id: 'flux', name: 'Flux', quickPick: true },
  { id: 'erebus', name: 'Erebus', quickPick: true },
  { id: 'ember', name: 'Ember', quickPick: true },
  { id: 'comet', name: 'Comet', quickPick: true },
  { id: 'frost', name: 'Frost' },
  { id: 'wave', name: 'Wave' },
  { id: 'orbit', name: 'Orbit' },
  { id: 'storm', name: 'Storm' },
  { id: 'aurora', name: 'Aurora' },
  { id: 'river', name: 'River' },
  { id: 'surge', name: 'Surge' },
  { id: 'mist', name: 'Mist' },
  { id: 'tempest', name: 'Tempest' },
  { id: 'thunder', name: 'Thunder' },
  { id: 'paris', name: 'Paris', regionLabel: 'FR / EN' },
  { id: 'brisa', name: 'Brisa', regionLabel: 'ES / LAT' },
];

export const ALL_CINESRC_SERVER_OPTIONS: CineSrcServerOption[] = [
  CINESRC_AUTO_SERVER,
  ...CINESRC_SERVERS,
];

const SERVER_STORAGE_KEY = 'lidlflix_cinesrc_server';

export function readPreferredCineSrcServer(): string {
  try {
    const saved = window.localStorage.getItem(SERVER_STORAGE_KEY);
    if (saved && ALL_CINESRC_SERVER_OPTIONS.some((s) => s.id === saved)) {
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

export function getCineSrcServerById(serverId?: string | null): CineSrcServerOption {
  return (
    ALL_CINESRC_SERVER_OPTIONS.find((s) => s.id === serverId) || CINESRC_AUTO_SERVER
  );
}

export function getNextCineSrcServerId(currentId: string): string {
  const idx = CINESRC_SERVERS.findIndex((s) => s.id === currentId);
  if (idx === -1) return CINESRC_SERVERS[0].id;
  return CINESRC_SERVERS[(idx + 1) % CINESRC_SERVERS.length].id;
}
