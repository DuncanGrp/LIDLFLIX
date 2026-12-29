/**
 * Shared UK date, time, and numeric formatting helpers.
 * Locked to en-GB, Europe/London (automatic GMT/BST), DD/MM/YYYY, and 24-hour clock.
 */

export const UK_LOCALE = 'en-GB';
export const UK_TIME_ZONE = 'Europe/London';

const ukDateFmt = new Intl.DateTimeFormat(UK_LOCALE, {
  timeZone: UK_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const ukLongDateFmt = new Intl.DateTimeFormat(UK_LOCALE, {
  timeZone: UK_TIME_ZONE,
  day: '2-digit',
  month: 'long',
  year: 'numeric',
});

const ukDayMonthFmt = new Intl.DateTimeFormat(UK_LOCALE, {
  timeZone: UK_TIME_ZONE,
  day: '2-digit',
  month: 'short',
});

const ukTimeFmt = new Intl.DateTimeFormat(UK_LOCALE, {
  timeZone: UK_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const ukTimeWithTzFmt = new Intl.DateTimeFormat(UK_LOCALE, {
  timeZone: UK_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZoneName: 'short',
});

const ukDateTimeFmt = new Intl.DateTimeFormat(UK_LOCALE, {
  timeZone: UK_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZoneName: 'short',
});

const ukDateTimeNoTzFmt = new Intl.DateTimeFormat(UK_LOCALE, {
  timeZone: UK_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const ukIsoDatePartsFmt = new Intl.DateTimeFormat(UK_LOCALE, {
  timeZone: UK_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// GMT is fixed UTC+0 all year round (no BST shift). The label is appended
// literally so engines that report UTC as the zone name still print "GMT".
const gmtTimeFmt = new Intl.DateTimeFormat(UK_LOCALE, {
  timeZone: 'UTC',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

const gmtDateTimeFmt = new Intl.DateTimeFormat(UK_LOCALE, {
  timeZone: 'UTC',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

/** Formats epoch ms as DD/MM/YYYY in Europe/London. */
export function formatUkDate(ms: number | undefined | null, fallback = '—'): string {
  if (!ms || !Number.isFinite(ms)) return fallback;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return fallback;
  return ukDateFmt.format(d);
}

/** Formats an ISO date string (YYYY-MM-DD) as DD/MM/YYYY without timezone shift. */
export function formatUkIsoDate(isoDate: string | null | undefined, fallback = '—'): string {
  if (!isoDate || typeof isoDate !== 'string') return fallback;
  const clean = isoDate.trim();
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const parsed = new Date(clean);
  if (Number.isNaN(parsed.getTime())) return clean;
  return ukDateFmt.format(parsed);
}

/** Formats epoch ms or ISO string as e.g. 25 December 2026. */
export function formatUkLongDate(value: number | string | null | undefined, fallback = '—'): string {
  if (value === null || value === undefined || value === '') return fallback;
  const d =
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())
      ? new Date(`${value.trim()}T12:00:00Z`)
      : new Date(value);
  if (Number.isNaN(d.getTime())) return typeof value === 'string' ? value : fallback;
  return ukLongDateFmt.format(d);
}

/** Formats epoch ms as e.g. 25 Dec. */
export function formatUkShortDayMonth(ms: number | undefined | null, fallback = '—'): string {
  if (!ms || !Number.isFinite(ms)) return fallback;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return fallback;
  return ukDayMonthFmt.format(d);
}

/** Formats epoch ms as 24-hour HH:mm in Europe/London. */
export function formatUkTime(ms: number | undefined | null, includeTz = false, fallback = '—'): string {
  if (!ms || !Number.isFinite(ms)) return fallback;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return fallback;
  return includeTz ? ukTimeWithTzFmt.format(d) : ukTimeFmt.format(d);
}

/** Formats epoch ms as DD/MM/YYYY, HH:mm GMT/BST in Europe/London. */
export function formatUkDateTime(
  ms: number | undefined | null,
  options?: { includeTz?: boolean; fallback?: string }
): string {
  const fallback = options?.fallback ?? '—';
  if (!ms || !Number.isFinite(ms)) return fallback;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return fallback;
  const includeTz = options?.includeTz ?? true;
  return includeTz ? ukDateTimeFmt.format(d) : ukDateTimeNoTzFmt.format(d);
}

/** Formats epoch ms as 24-hour HH:mm:ss GMT (Greenwich Mean Time, UTC+0 all year). */
export function formatGmtTime(ms: number | undefined | null, includeTz = true, fallback = '—'): string {
  if (!ms || !Number.isFinite(ms)) return fallback;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return fallback;
  return `${gmtTimeFmt.format(d)}${includeTz ? ' GMT' : ''}`;
}

/** Formats epoch ms as DD/MM/YYYY, HH:mm:ss GMT in Greenwich Mean Time (no daylight saving). */
export function formatGmtDateTime(
  ms: number | undefined | null,
  options?: { includeTz?: boolean; fallback?: string }
): string {
  const fallback = options?.fallback ?? '—';
  if (!ms || !Number.isFinite(ms)) return fallback;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return fallback;
  const includeTz = options?.includeTz ?? true;
  return `${gmtDateTimeFmt.format(d)}${includeTz ? ' GMT' : ''}`;
}

/** Formats a number using UK locale separators. */
export function formatUkNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString(UK_LOCALE);
}

/** Returns today's YYYY-MM-DD date string in Europe/London time. */
export function getUkTodayIsoDate(): string {
  const parts = ukIsoDatePartsFmt.formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

/** Returns the current UK timezone abbreviation (GMT or BST). */
export function getUkTimezoneLabel(ms = Date.now()): string {
  const parts = ukTimeWithTzFmt.formatToParts(new Date(ms));
  return parts.find((p) => p.type === 'timeZoneName')?.value || 'GMT';
}
