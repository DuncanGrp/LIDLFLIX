export const DEFAULT_INTRO_VIDEO_URL = '/assets/aistudio/Video_Project_2_18a8f9ba.mp4';
export const DEFAULT_INTRO_SKIP_SECONDS = 3;

const LOCAL_ASSET_MP4_PATTERN = /^\/assets\/[a-zA-Z0-9_\-./]+\.mp4$/;

export function isValidIntroVideoUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (LOCAL_ASSET_MP4_PATTERN.test(trimmed) && !trimmed.includes('..')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeIntroVideoUrlOrEmpty(raw: unknown, maxLen = 500): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  return isValidIntroVideoUrl(trimmed) ? trimmed : '';
}
