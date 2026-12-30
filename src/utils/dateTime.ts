// ============================================================================
// LUMINA TIMEZONE-AWARE DAY & TIME UTILITIES
// Handles student local calendar `day` (YYYY-MM-DD, default Asia/Kolkata),
// `time` (HH:mm:ss), ISO-8601 strings with offset, and day+time comparison.
// ============================================================================

export const DEFAULT_APP_TIMEZONE = 'Asia/Kolkata';

export function resolveTimezone(timezone?: string): string {
  const candidate = timezone?.trim();
  if (!candidate) return DEFAULT_APP_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return DEFAULT_APP_TIMEZONE;
  }
}

function getZonedParts(
  date: Date,
  tz: string
): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(date);

    const pick = (t: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((p) => p.type === t)?.value ?? '0');

    const year = pick('year');
    const month = pick('month');
    const day = pick('day');
    const hour = pick('hour') % 24;
    const minute = pick('minute');
    const second = pick('second');
    if (year > 0 && month > 0 && day > 0) {
      return { year, month, day, hour, minute, second };
    }
  } catch {
    // Fallback below
  }

  if (tz === 'Asia/Kolkata') {
    const ist = new Date(date.getTime() + 330 * 60 * 1000);
    return {
      year: ist.getUTCFullYear(),
      month: ist.getUTCMonth() + 1,
      day: ist.getUTCDate(),
      hour: ist.getUTCHours(),
      minute: ist.getUTCMinutes(),
      second: ist.getUTCSeconds(),
    };
  }

  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: date.getHours(),
    minute: date.getMinutes(),
    second: date.getSeconds(),
  };
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function pad3(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(3, '0');
}

/**
 * Returns YYYY-MM-DD in the student's configured timezone (defaults to Asia/Kolkata).
 */
export function getLocalDateKey(
  date: Date = new Date(),
  timezone: string = DEFAULT_APP_TIMEZONE
): string {
  const tz = resolveTimezone(timezone);
  const p = getZonedParts(date, tz);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

/**
 * Returns HH:mm:ss (24-hour) in the student's configured timezone.
 */
export function getLocalTimeKey(
  date: Date = new Date(),
  timezone: string = DEFAULT_APP_TIMEZONE
): string {
  const tz = resolveTimezone(timezone);
  const p = getZonedParts(date, tz);
  return `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
}

/**
 * Formats an ISO-8601 timestamp including the explicit timezone offset
 * (e.g. "2026-12-25T01:48:22.123+05:30" for Asia/Kolkata).
 */
export function formatIsoWithOffset(
  date: Date = new Date(),
  timezone: string = DEFAULT_APP_TIMEZONE
): string {
  const tz = resolveTimezone(timezone);
  const p = getZonedParts(date, tz);
  const zonedAsUtcSec = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, 0);
  const actualSec = Math.floor(date.getTime() / 1000) * 1000;
  let offsetMinutes = Math.round((zonedAsUtcSec - actualSec) / 60000);
  if (!Number.isFinite(offsetMinutes)) {
    offsetMinutes = tz === 'Asia/Kolkata' ? 330 : -date.getTimezoneOffset();
  }

  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absMins = Math.abs(offsetMinutes);
  const offH = pad2(Math.floor(absMins / 60));
  const offM = pad2(absMins % 60);
  const ms = pad3(date.getMilliseconds());

  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(
    p.second
  )}.${ms}${sign}${offH}:${offM}`;
}

export function diffCalendarDays(fromDateKey: string, toDateKey: string): number {
  const [y1, m1, d1] = fromDateKey.split('-').map(Number);
  const [y2, m2, d2] = toDateKey.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((utc2 - utc1) / 86400000);
}

/**
 * Normalizes a time value (e.g. "01:48:22", "1:48", or "2026-12-25T01:48:22+05:30")
 * into "HH:mm:ss".
 */
export function normalizeTimeString(
  rawTime?: string | null,
  fallbackIso?: string | null,
  timezone: string = DEFAULT_APP_TIMEZONE
): string | null {
  const tryExtract = (val?: string | null): string | null => {
    if (typeof val !== 'string') return null;
    const t = val.trim();
    if (!t) return null;

    // 1. Direct "HH:mm" or "HH:mm:ss" time string: NEVER pass to new Date()
    const timeOnly = /^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/.exec(t);
    if (timeOnly) {
      return `${pad2(Number(timeOnly[1]) % 24)}:${timeOnly[2]}:${timeOnly[3] || '00'}`;
    }

    // 2. ISO string with 'T': extract wall time directly if no offset/Z, otherwise convert to target timezone
    const tMatch = /^\d{4}-\d{2}-\d{2}T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?([Zz]|[+-]\d{2}:?\d{2})?$/.exec(t);
    if (tMatch) {
      if (!tMatch[4]) {
        return `${tMatch[1]}:${tMatch[2]}:${tMatch[3]}`;
      }
      const parsed = new Date(t);
      if (!Number.isNaN(parsed.getTime())) {
        return getLocalTimeKey(parsed, timezone);
      }
    }

    return null;
  };

  return tryExtract(rawTime) || tryExtract(fallbackIso);
}

/**
 * Resolves separate `day` (YYYY-MM-DD) and `time` (HH:mm:ss) fields from either
 * new schema responses (`day` + `"HH:mm:ss"`) or ISO timestamps without shifting
 * time-only values by the device timezone.
 */
export function extractDayAndTime(
  input: {
    day?: string | null;
    time?: string | null;
    iso?: string | null;
  },
  timezone: string = DEFAULT_APP_TIMEZONE
): { day: string; time: string } {
  const tz = resolveTimezone(timezone);
  const validDay =
    typeof input.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.day.trim())
      ? input.day.trim()
      : null;
  const resolvedTime = normalizeTimeString(input.time, input.iso, tz);

  if (validDay) {
    return {
      day: validDay,
      time: resolvedTime || '00:00:00',
    };
  }

  if (typeof input.iso === 'string' && input.iso.trim()) {
    const trimmed = input.iso.trim();
    const datePrefix = /^(\d{4}-\d{2}-\d{2})$/.exec(trimmed);
    if (datePrefix) {
      return { day: datePrefix[1], time: resolvedTime || '00:00:00' };
    }
    const isoNoOffset = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})/.exec(trimmed);
    if (isoNoOffset && !/[Zz]|[+-]\d{2}:?\d{2}$/.test(trimmed)) {
      return {
        day: isoNoOffset[1],
        time: `${isoNoOffset[2]}:${isoNoOffset[3]}:${isoNoOffset[4]}`,
      };
    }
    if (/[Tt]/.test(trimmed)) {
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) {
        return {
          day: getLocalDateKey(parsed, tz),
          time: getLocalTimeKey(parsed, tz),
        };
      }
    }
  }

  return { day: '', time: resolvedTime || '' };
}

/**
 * Reconstructs a normalized ISO-with-offset timestamp from separate `day` + `time` fields
 * (using +05:30 / timezone offset) or preserves a valid ISO string with offset.
 */
export function toIsoWithOffsetFromDayTime(
  day?: string | null,
  time?: string | null,
  fallbackIso?: string | null,
  timezone: string = DEFAULT_APP_TIMEZONE
): string {
  const tz = resolveTimezone(timezone);
  if (typeof fallbackIso === 'string' && fallbackIso.trim()) {
    const parsed = new Date(fallbackIso);
    if (!Number.isNaN(parsed.getTime())) {
      return formatIsoWithOffset(parsed, tz);
    }
  }

  if (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day.trim())) {
    const normTime = normalizeTimeString(time, undefined, tz) || '00:00:00';
    const [y, m, d] = day.trim().split('-').map(Number);
    const [hh, mm, ss] = normTime.split(':').map(Number);
    const approxUtc = Date.UTC(y, m - 1, d, hh, mm, ss, 0);
    // For Asia/Kolkata (+05:30), subtract 330m; general fallback aligns offset via getZonedParts
    const probeDate = new Date(approxUtc - (tz === 'Asia/Kolkata' ? 330 * 60 * 1000 : 0));
    const zp = getZonedParts(probeDate, tz);
    const zonedUtc = Date.UTC(zp.year, zp.month - 1, zp.day, zp.hour, zp.minute, zp.second, 0);
    const actualOffsetMs = zonedUtc - probeDate.getTime();
    const correctedDate = new Date(approxUtc - actualOffsetMs);
    return formatIsoWithOffset(correctedDate, tz);
  }

  return formatIsoWithOffset(new Date(), tz);
}

/**
 * Canonical sortable key `"YYYY-MM-DDTHH:mm:ss"` for comparing records by day + time.
 */
export function buildDayTimeSortKey(
  input: {
    day?: string | null;
    time?: string | null;
    iso?: string | null;
  },
  timezone: string = DEFAULT_APP_TIMEZONE
): string {
  const { day, time } = extractDayAndTime(input, timezone);
  if (!day) return '';
  return `${day}T${time || '00:00:00'}`;
}

export function compareDayAndTime(
  a: { day?: string | null; time?: string | null; iso?: string | null },
  b: { day?: string | null; time?: string | null; iso?: string | null },
  timezone: string = DEFAULT_APP_TIMEZONE
): number {
  const keyA = buildDayTimeSortKey(a, timezone);
  const keyB = buildDayTimeSortKey(b, timezone);
  return keyA.localeCompare(keyB);
}

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function format24HourHHmm(time24: string): string {
  const match = /^(\d{1,2}):(\d{2})/.exec((time24 || '').trim());
  if (!match) return '00:00';
  return `${pad2(Number(match[1]) % 24)}:${match[2]}`;
}

/**
 * Builds user-facing timestamp text directly from `day` (YYYY-MM-DD) and `"HH:mm:ss"`
 * in 24-hour `HH:mm` format, without passing time strings to `new Date()` or shifting
 * by device timezone.
 */
export function formatDisplayDayTime(
  input: {
    day?: string | null;
    time?: string | null;
    iso?: string | null;
  },
  timezone: string = DEFAULT_APP_TIMEZONE,
  now: Date = new Date()
): string {
  const tz = resolveTimezone(timezone);
  const { day, time } = extractDayAndTime(input, tz);
  if (!day) {
    return time ? format24HourHHmm(time) : 'Just now';
  }

  const todayKey = getLocalDateKey(now, tz);
  const dayDiff = diffCalendarDays(day, todayKey);
  const timePart = format24HourHHmm(time || '00:00:00');

  if (dayDiff === 0) return `Today, ${timePart}`;
  if (dayDiff === 1) return `Yesterday, ${timePart}`;

  const [, mStr, dStr] = day.split('-');
  const monthIdx = Number(mStr) - 1;
  const dayNum = Number(dStr);
  if (monthIdx >= 0 && monthIdx < 12 && dayNum > 0) {
    return `${SHORT_MONTH_NAMES[monthIdx]} ${dayNum}, ${timePart}`;
  }
  return `${day}, ${timePart}`;
}

export function format24HourTimeRange(
  startTime?: string | null,
  endTime?: string | null
): string {
  const start = startTime ? format24HourHHmm(startTime) : '';
  const end = endTime ? format24HourHHmm(endTime) : '';
  if (start && end) return `${start} - ${end}`;
  return start || end || '';
}

export function formatCalendarDayLabel(
  day?: string | null,
  timezone: string = DEFAULT_APP_TIMEZONE,
  now: Date = new Date()
): string {
  const tz = resolveTimezone(timezone);
  const { day: resolvedDay } = extractDayAndTime({ day }, tz);
  if (!resolvedDay) return '';
  const todayKey = getLocalDateKey(now, tz);
  const diffFromToday = diffCalendarDays(todayKey, resolvedDay);
  if (diffFromToday === 0) return 'Today';
  if (diffFromToday === 1) return 'Tomorrow';
  if (diffFromToday === -1) return 'Yesterday';

  const [, mStr, dStr] = resolvedDay.split('-');
  const monthIdx = Number(mStr) - 1;
  const dayNum = Number(dStr);
  if (monthIdx >= 0 && monthIdx < 12 && dayNum > 0) {
    return `${SHORT_MONTH_NAMES[monthIdx]} ${dayNum}`;
  }
  return resolvedDay;
}

export function formatSessionSlotDisplay(
  day?: string | null,
  startTime?: string | null,
  endTime?: string | null,
  timezone: string = DEFAULT_APP_TIMEZONE
): string {
  const dayLabel = formatCalendarDayLabel(day, timezone);
  const timeRange = format24HourTimeRange(startTime, endTime);
  if (dayLabel && timeRange) return `${dayLabel} • ${timeRange} IST`;
  return dayLabel || timeRange || '';
}
