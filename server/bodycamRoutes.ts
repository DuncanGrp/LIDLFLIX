import type { Express, Request, Response } from 'express';
import {
  DEFAULT_BODYCAM_CHANNELS,
  YOUTUBE_CHANNEL_ID_REGEX,
  YOUTUBE_VIDEO_ID_REGEX,
  type BodyCamChannel,
  type BodyCamFeedResponse,
  type BodyCamIncidentType,
  type BodyCamVideo,
} from '../src/types/bodycam.ts';

const FEED_CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CHANNELS_PER_REQUEST = 16;
const MAX_VIDEOS_PER_CHANNEL = 15;
const REQUEST_TIMEOUT_MS = 9000;
const MIN_REFRESH_INTERVAL_MS = 10_000;

interface CacheBucket {
  response: BodyCamFeedResponse;
  expiresAt: number;
}

const feedCache = new Map<string, CacheBucket>();
const lastRefreshByKey = new Map<string, number>();

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n >= 32 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n >= 32 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .trim();
}

function extractTagText(xmlBlock: string, tagName: string): string {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)</${tagName}>`, 'i');
  const match = xmlBlock.match(re);
  if (!match) return '';
  return decodeXmlEntities(match[1]);
}

function extractAttrValue(xmlBlock: string, tagName: string, attrName: string): string {
  const re = new RegExp(`<${tagName}\\s+[^>]*${attrName}="([^"]+)"[^>]*\\/?>`, 'i');
  const match = xmlBlock.match(re);
  return match ? decodeXmlEntities(match[1]) : '';
}

const US_STATE_CODES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
  'DC',
]);

const KNOWN_AGENCIES: ReadonlyArray<{ pattern: RegExp; label: string }> = [
  { pattern: /\bLa\s*Crosse\s+(?:PD|Police)\b/i, label: 'La Crosse PD' },
  { pattern: /\bGreen\s*Bay\s+(?:PD|Police)\b/i, label: 'Green Bay PD' },
  { pattern: /\bMilwaukee\s+(?:PD|Police)\b/i, label: 'Milwaukee PD' },
  { pattern: /\bMadison\s+(?:PD|Police)\b/i, label: 'Madison PD' },
  { pattern: /\bEau\s*Claire\s+(?:PD|Police)\b/i, label: 'Eau Claire PD' },
  { pattern: /\bKenosha\s+(?:PD|Police)\b/i, label: 'Kenosha PD' },
  { pattern: /\bColumbus\s+(?:PD|Police)\b/i, label: 'Columbus PD' },
  { pattern: /\bChicago\s+(?:PD|Police)\b/i, label: 'Chicago PD' },
  { pattern: /\bLAPD\b|\bLos Angeles\s+Police\b/i, label: 'LAPD' },
  { pattern: /\bNYPD\b|\bNew York\s+Police\b/i, label: 'NYPD' },
  { pattern: /\bLVMPD\b|\bLas Vegas\s+Metro(?:politan)?\s+Police\b/i, label: 'LVMPD' },
  { pattern: /\bPhoenix\s+(?:PD|Police)\b/i, label: 'Phoenix PD' },
  { pattern: /\bBody\s*Cam.*Ohio State Highway Patrol\b|\bOhio State Highway Patrol\b|\bOSHP\b/i, label: 'Ohio State Highway Patrol' },
  { pattern: /\bFlorida Highway Patrol\b|\bFHP\b/i, label: 'Florida Highway Patrol' },
  { pattern: /\bTexas DPS\b|\bTexas Department of Public Safety\b/i, label: 'Texas DPS' },
  { pattern: /\bArkansas State Police\b|\bASP\b/i, label: 'Arkansas State Police' },
  { pattern: /\bGeorgia State Patrol\b|\bGSP\b/i, label: 'Georgia State Patrol' },
  { pattern: /\bWisconsin State Patrol\b/i, label: 'Wisconsin State Patrol' },
  { pattern: /\bMiami-?Dade\s+Police\b/i, label: 'Miami-Dade Police' },
  { pattern: /\bAlbuquerque\s+(?:PD|Police)\b/i, label: 'Albuquerque PD' },
  { pattern: /\bSeattle\s+(?:PD|Police)\b/i, label: 'Seattle PD' },
  { pattern: /\bHouston\s+(?:PD|Police)\b/i, label: 'Houston PD' },
  { pattern: /\bDallas\s+(?:PD|Police)\b/i, label: 'Dallas PD' },
  { pattern: /\bAtlanta\s+(?:PD|Police)\b/i, label: 'Atlanta PD' },
  { pattern: /\bDetroit\s+(?:PD|Police)\b/i, label: 'Detroit PD' },
  { pattern: /\bIndianapolis\s+(?:Metro\s+)?Police\b|\bIMPD\b/i, label: 'IMPD' },
];

const US_STATES_FULL: Readonly<Record<string, string>> = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA',
  colorado: 'CO', connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA',
  hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA',
  kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD',
  massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO',
  montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ',
  'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND',
  ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI',
  'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT',
  vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV',
  wisconsin: 'WI', wyoming: 'WY',
};

function cleanWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function inferAgency(text: string): string {
  for (const entry of KNOWN_AGENCIES) {
    if (entry.pattern.test(text)) {
      return entry.label;
    }
  }

  // Generic match: "<Name> Police Department" or "<Name> County Sheriff's Office"
  const deptMatch = text.match(
    /\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2})\s+(Police Department|County Sheriff(?:'s Office)?|Sheriff's Office|State Patrol|State Police)\b/
  );
  if (deptMatch) {
    const rawPrefix = deptMatch[1].trim();
    const skipWords = new Set(['The', 'A', 'This', 'That', 'When', 'After', 'During', 'Local', 'Former', 'Off', 'On', 'At', 'In', 'An', 'Your']);
    const firstWord = rawPrefix.split(/\s+/)[0];
    if (!skipWords.has(firstWord)) {
      const suffix = deptMatch[2]
        .replace('Police Department', 'PD')
        .replace("County Sheriff's Office", 'County Sheriff')
        .replace("Sheriff's Office", 'Sheriff');
      return cleanWhitespace(`${rawPrefix} ${suffix}`).slice(0, 60);
    }
  }

  // Secondary match: "<City> Police" when followed by a verb/action (e.g., "Olympia Police responded")
  const cityPoliceMatch = text.match(
    /\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\s+Police\s+(?=were|was|responded|arrested|officers|released|investigated|conducted|pursued|located|arrived|department|dept|unit|deputies|says|said|report|spotted|stopped)\b/
  );
  if (cityPoliceMatch) {
    const rawPrefix = cityPoliceMatch[1].trim();
    const badWords = new Set(['The', 'Local', 'Former', 'Real', 'World', 'City', 'State', 'County', 'On', 'When', 'After', 'Inside', 'How', 'Why', 'A']);
    const firstWord = rawPrefix.split(/\s+/)[0];
    if (!badWords.has(firstWord) && rawPrefix.length >= 3) {
      return `${rawPrefix} PD`.slice(0, 60);
    }
  }

  return 'Unspecified Agency';
}

function normalizeCityCandidate(raw: string): string {
  // Strip leading "Avenue in " or similar preposition phrases
  const cleaned = raw
    .replace(/^.*\b(?:in|near|of|at|from|to|and)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/);
  const badStart = new Set(['On', 'In', 'At', 'The', 'By', 'From', 'Near', 'Around', 'Avenue', 'Street', 'Road', 'Boulevard', 'Drive', 'Highway', 'Intersection']);
  while (parts.length > 1 && badStart.has(parts[0])) {
    parts.shift();
  }
  const result = parts.join(' ').trim();
  if (!result || badStart.has(result)) return '';
  return result;
}

function inferCity(text: string): string {
  // Match "City, ST"
  const abbrMatch = text.match(/\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2}),\s*([A-Z]{2})\b/);
  if (abbrMatch && US_STATE_CODES.has(abbrMatch[2])) {
    const cityName = normalizeCityCandidate(abbrMatch[1]);
    if (cityName) {
      return `${cityName}, ${abbrMatch[2]}`.slice(0, 60);
    }
  }

  // Match "City, Full State Name"
  const stateNames = Object.keys(US_STATES_FULL).join('|');
  const fullStateRe = new RegExp(
    `\\b([A-Z][a-zA-Z]+(?:\\s+[A-Z][a-zA-Z]+){0,2}),\\s*(${stateNames})\\b`,
    'i'
  );
  const fullMatch = text.match(fullStateRe);
  if (fullMatch) {
    const code = US_STATES_FULL[fullMatch[2].toLowerCase()];
    const cityName = normalizeCityCandidate(fullMatch[1]);
    if (code && cityName) {
      return `${cityName}, ${code}`.slice(0, 60);
    }
  }

  // Fall back to agency-derived city when a city PD is recognized
  const agency = inferAgency(text);
  if (agency === 'LAPD') return 'Los Angeles, CA';
  if (agency === 'NYPD') return 'New York, NY';
  if (agency === 'LVMPD') return 'Las Vegas, NV';
  if (agency === 'IMPD') return 'Indianapolis, IN';
  if (agency === 'Green Bay PD') return 'Green Bay, WI';
  if (agency === 'La Crosse PD') return 'La Crosse, WI';
  if (agency === 'Milwaukee PD') return 'Milwaukee, WI';
  if (agency === 'Madison PD') return 'Madison, WI';
  if (agency === 'Eau Claire PD') return 'Eau Claire, WI';
  if (agency === 'Kenosha PD') return 'Kenosha, WI';
  if (agency === 'Columbus PD') return 'Columbus, OH';
  if (agency === 'Chicago PD') return 'Chicago, IL';
  if (agency === 'Phoenix PD') return 'Phoenix, AZ';
  if (agency === 'Albuquerque PD') return 'Albuquerque, NM';
  if (agency === 'Seattle PD') return 'Seattle, WA';
  if (agency === 'Houston PD') return 'Houston, TX';
  if (agency === 'Dallas PD') return 'Dallas, TX';
  if (agency === 'Atlanta PD') return 'Atlanta, GA';
  if (agency === 'Detroit PD') return 'Detroit, MI';
  if (agency === 'Miami-Dade Police') return 'Miami-Dade, FL';

  return 'United States';
}

function inferIncidentType(text: string): BodyCamIncidentType {
  if (/\b(shoot\w*|shot|shots\s+fired|officer-?involved|ois|gunfire|gunshot|fatal\w*|kill\w*|murder\w*|stab\w*|knife|machete|armed\s+suspect|weapon|critical\s+incident|opened\s+fire|returns?\s+fire)\b/i.test(text)) {
    return 'Critical Incident';
  }
  if (/\b(standoff|barricad\w*|swat|hostage|negotiator)\b/i.test(text)) {
    return 'Standoff';
  }
  if (/\b(chase\w*|pursuit|high-?speed|pit\s+maneuver|spike\s+strip|flee\w*|elud\w*)\b/i.test(text)) {
    return 'Pursuit';
  }
  if (/\b(dui|dwi|owi|drunk|intoxicat\w*|impaired|sobriety|breathalyzer|over\s+the\s+limit|legal\s+limit|smoking\s+weed)\b/i.test(text)) {
    return 'DUI';
  }
  if (/\b(k-?9|k9|police\s+dog|canine|manhunt|foot\s+search)\b/i.test(text)) {
    return 'K-9 / Search';
  }
  if (/\b(domestic|disturbance|boyfriend|girlfriend|husband|wife|argument|trespass\w*|stalker)\b/i.test(text)) {
    return 'Domestic';
  }
  if (/\b(welfare\s+check|wellness\s+check|unresponsive|rescue\w*|missing|suicid\w*|mental\s+health)\b/i.test(text)) {
    return 'Welfare Check';
  }
  if (/\b(traffic\s+stop|pulled\s+over|speeding|stolen\s+car|plate|suspended\s+license|pull\s+over|tag)\b/i.test(text)) {
    return 'Traffic Stop';
  }
  if (/\b(arrest\w*|busted|handcuff\w*|warrant|shoplift\w*|theft|burglar\w*|robber\w*|suspect|taser\w*|tased|detain\w*|charged)\b/i.test(text)) {
    return 'Arrest';
  }
  return 'Other';
}

function inferDiscretion(
  title: string,
  description: string,
  incidentType: BodyCamIncidentType,
  channelDefaultDiscretion: boolean
): { discretionRequired: boolean; discretionReason: string } {
  const combined = `${title} ${description.slice(0, 600)}`;
  const highSeverity =
    /\b(shoot\w*|shot|shots\s+fired|officer-?involved|ois|gunfire|gunshot|fatal\w*|kill\w*|murder\w*|death|dead|stab\w*|knife|machete|blood|graphic|violent|assault\w*|ambush\w*|bomb|suicid\w*|self-?harm|abuse|minor|child)\b/i;

  if (highSeverity.test(title)) {
    return {
      discretionRequired: true,
      discretionReason: 'May contain intense or sensitive law enforcement footage involving force, weapons, or serious injury.',
    };
  }
  if (incidentType === 'Critical Incident' || incidentType === 'Standoff') {
    return {
      discretionRequired: true,
      discretionReason: `Flagged as a ${incidentType.toLowerCase()}. Viewer discretion is advised before playing.`,
    };
  }
  if (/\b(graphic|disturbing|viewer\s+discretion|taser\w*|tased|altercation|crash\w*|collision|wrestl\w*|catches\s+fire)\b/i.test(combined)) {
    return {
      discretionRequired: true,
      discretionReason: 'Contains tense physical confrontation, use of force, or emergency crash footage.',
    };
  }
  if (channelDefaultDiscretion) {
    return {
      discretionRequired: true,
      discretionReason: 'Unedited law enforcement footage from this channel may include graphic moments or strong language.',
    };
  }
  return {
    discretionRequired: false,
    discretionReason: '',
  };
}

function parseAtomFeed(
  xml: string,
  channel: { id: string; name: string; defaultDiscretion: boolean }
): BodyCamVideo[] {
  const videos: BodyCamVideo[] = [];
  const feedAuthorName =
    extractTagText(xml.split('<entry')[0] || '', 'name') || channel.name;

  const entryRegex = /<entry\b[^>]*>([\s\S]*?)<\/entry>/gi;
  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(xml)) !== null && videos.length < MAX_VIDEOS_PER_CHANNEL) {
    const block = match[1];
    const videoId = extractTagText(block, 'yt:videoId').trim();
    if (!YOUTUBE_VIDEO_ID_REGEX.test(videoId)) continue;

    const rawTitle = extractTagText(block, 'title');
    if (!rawTitle) continue;
    const title = cleanWhitespace(rawTitle).slice(0, 200);

    // Filter out ultra-short hashtag Shorts if clearly marked
    const linkHref = extractAttrValue(block, 'link', 'href');
    if (/\/shorts\//i.test(linkHref)) continue;

    const publishedAt = extractTagText(block, 'published') || extractTagText(block, 'updated');
    const publishedMs = Date.parse(publishedAt);
    const publishedAtMs = Number.isFinite(publishedMs) ? publishedMs : 0;

    const description = decodeXmlEntities(extractTagText(block, 'media:description'))
      .replace(/\r\n/g, '\n')
      .slice(0, 2400);

    const parseSource = `${title} ${description.slice(0, 1400)}`;
    const agency = inferAgency(parseSource);
    const city = inferCity(parseSource);
    const incidentType = inferIncidentType(parseSource);
    const { discretionRequired, discretionReason } = inferDiscretion(
      title,
      description,
      incidentType,
      channel.defaultDiscretion
    );

    const safeThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

    videos.push({
      videoId,
      channelId: channel.id,
      channelName: channel.name || feedAuthorName,
      title,
      description,
      publishedAt: publishedAt || new Date(publishedAtMs).toISOString(),
      publishedAtMs,
      thumbnailUrl: safeThumb,
      watchUrl,
      agency,
      city,
      incidentType,
      discretionRequired,
      discretionReason,
    });
  }

  return videos;
}

async function fetchChannelRss(channel: {
  id: string;
  name: string;
  defaultDiscretion: boolean;
}): Promise<BodyCamVideo[]> {
  if (!YOUTUBE_CHANNEL_ID_REGEX.test(channel.id)) {
    throw new Error('Invalid channel ID');
  }
  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channel.id)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(feedUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/atom+xml, application/xml, text/xml',
        'User-Agent': 'LidlflixBodyCamFeed/1.0',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Feed HTTP ${res.status}`);
    }
    const xml = await res.text();
    if (!xml || xml.length > 2_000_000) {
      throw new Error('Unexpected feed payload size');
    }
    return parseAtomFeed(xml, channel);
  } finally {
    clearTimeout(timeout);
  }
}

function parseRequestedChannels(req: Request): Array<{
  id: string;
  name: string;
  defaultDiscretion: boolean;
}> {
  const defaultMap = new Map<string, BodyCamChannel>();
  for (const ch of DEFAULT_BODYCAM_CHANNELS) {
    defaultMap.set(ch.id, ch);
  }

  const rawChannels = typeof req.query.channels === 'string' ? req.query.channels.trim() : '';
  const rawNames = typeof req.query.names === 'string' ? req.query.names.trim() : '';
  const rawDiscretion = typeof req.query.discretion === 'string' ? req.query.discretion.trim() : '';

  if (!rawChannels) {
    return DEFAULT_BODYCAM_CHANNELS.map((c) => ({
      id: c.id,
      name: c.name,
      defaultDiscretion: c.defaultDiscretion,
    }));
  }

  const ids = rawChannels
    .split(',')
    .map((s) => s.trim())
    .filter((s) => YOUTUBE_CHANNEL_ID_REGEX.test(s));

  const uniqueIds = Array.from(new Set(ids)).slice(0, MAX_CHANNELS_PER_REQUEST);
  if (uniqueIds.length === 0) {
    return [];
  }

  const namesList = rawNames ? rawNames.split('|').map((s) => s.trim().slice(0, 80)) : [];
  const discretionSet = new Set(
    rawDiscretion
      ? rawDiscretion
          .split(',')
          .map((s) => s.trim())
          .filter((s) => YOUTUBE_CHANNEL_ID_REGEX.test(s))
      : []
  );

  return uniqueIds.map((id, idx) => {
    const known = defaultMap.get(id);
    return {
      id,
      name: namesList[idx] || known?.name || 'Body Cam Channel',
      defaultDiscretion: discretionSet.has(id) || Boolean(known?.defaultDiscretion && !rawDiscretion),
    };
  });
}

export function attachBodyCamRoutes(app: Express): void {
  app.use('/api/bodycams', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Accept, Content-Type');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/bodycams', async (req: Request, res: Response) => {
    try {
      const channels = parseRequestedChannels(req);
      if (channels.length === 0) {
        res.json({
          videos: [],
          channelsQueried: [],
          failedChannels: [],
          fetchedAtMs: Date.now(),
          stale: false,
        } satisfies BodyCamFeedResponse);
        return;
      }

      const cacheKey = channels
        .map((c) => `${c.id}:${c.defaultDiscretion ? 1 : 0}:${c.name}`)
        .sort()
        .join('|');
      const forceRefresh = req.query.refresh === '1';
      const now = Date.now();
      const cached = feedCache.get(cacheKey);
      const lastRefresh = lastRefreshByKey.get(cacheKey) || 0;

      if (cached && now < cached.expiresAt && (!forceRefresh || now - lastRefresh < MIN_REFRESH_INTERVAL_MS)) {
        res.json(cached.response);
        return;
      }

      lastRefreshByKey.set(cacheKey, now);

      const settled = await Promise.allSettled(channels.map((ch) => fetchChannelRss(ch)));
      const allVideos: BodyCamVideo[] = [];
      const seenIds = new Set<string>();
      const failedChannels: string[] = [];

      settled.forEach((result, idx) => {
        if (result.status === 'fulfilled') {
          for (const vid of result.value) {
            if (!seenIds.has(vid.videoId)) {
              seenIds.add(vid.videoId);
              allVideos.push(vid);
            }
          }
        } else {
          failedChannels.push(channels[idx].id);
        }
      });

      allVideos.sort((a, b) => b.publishedAtMs - a.publishedAtMs);

      if (allVideos.length === 0 && cached && cached.response.videos.length > 0) {
        res.json({
          ...cached.response,
          failedChannels,
          stale: true,
        });
        return;
      }

      const payload: BodyCamFeedResponse = {
        videos: allVideos,
        channelsQueried: channels.map((c) => c.id),
        failedChannels,
        fetchedAtMs: now,
        stale: false,
      };

      if (allVideos.length > 0) {
        feedCache.set(cacheKey, {
          response: payload,
          expiresAt: now + FEED_CACHE_TTL_MS,
        });
      }

      res.json(payload);
    } catch {
      res.status(502).json({
        error: 'Unable to load public body cam feeds right now. Please try again shortly.',
      });
    }
  });
}
