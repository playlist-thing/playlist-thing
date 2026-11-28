/**
 * Format a duration as `[h:]m:ss` or `[h:]m:ss.mmm`.
 *
 * By default the value is in seconds. With `withMilliseconds` the value is in
 * milliseconds and a `.mmm` component is included when needed.
 */
export function formatDuration(value: number, withMilliseconds = false): string {
  const milliseconds = Math.round(withMilliseconds ? value : value * 1000);
  const sign = milliseconds < 0 ? '-' : '';
  const absolute = Math.abs(milliseconds);

  const hours = Math.floor(absolute / 3_600_000);
  const minutes = Math.floor((absolute % 3_600_000) / 60_000);
  const seconds = Math.floor((absolute % 60_000) / 1000);
  const remainingMilliseconds = absolute % 1000;

  const secondsText =
    withMilliseconds && remainingMilliseconds !== 0
      ? `${seconds}`.padStart(2, '0') + `.${`${remainingMilliseconds}`.padStart(3, '0')}`
      : `${seconds}`.padStart(2, '0');

  if (hours > 0) {
    return `${sign}${hours}:${`${minutes}`.padStart(2, '0')}:${secondsText}`;
  }

  return `${sign}${minutes}:${secondsText}`;
}

export function formatClockTime(date: Date, timeZone: string | null) {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: timeZone ?? undefined,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });

  return format.format(date);
}

export function formatClockDate(date: Date, timeZone: string | null) {
  return date.toLocaleDateString(undefined, { timeZone: timeZone ?? undefined });
}

/**
 * Seconds until the next full hour in the given time zone, so 0 at the hour
 * itself and 3599 one second after it.
 */
export function secondsToNextHour(date: Date, timeZone: string | null) {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: timeZone ?? undefined,
    minute: '2-digit',
    second: '2-digit'
  });

  let secondsIntoHour = 0;
  for (const { type, value } of format.formatToParts(date)) {
    if (type === 'minute') secondsIntoHour += Number(value) * 60;
    if (type === 'second') secondsIntoHour += Number(value);
  }

  return (3600 - secondsIntoHour) % 3600;
}

export function formatDateTime(epochMilliseconds: number, timeZone: string | null) {
  return new Date(epochMilliseconds).toLocaleString(undefined, {
    timeZone: timeZone ?? undefined
  });
}

function inputDateTimeParts(epochMilliseconds: number, timeZone: string | null) {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: timeZone ?? undefined,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });

  const parts: Record<string, string> = {};
  for (const { type, value } of format.formatToParts(epochMilliseconds)) {
    parts[type] = value;
  }

  return parts;
}

// epoch ms -> "YYYY-MM-DDTHH:mm" in the given time zone, for a datetime-local input
export function formatInputDateTime(epochMilliseconds: number, timeZone: string | null) {
  const parts = inputDateTimeParts(epochMilliseconds, timeZone);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

// The offset (in ms) of the given time zone from UTC at the given instant.
function timeZoneOffsetMs(epochMilliseconds: number, timeZone: string | null) {
  const parts = inputDateTimeParts(epochMilliseconds, timeZone);
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute)
  );

  // `asUtc` drops the seconds, so round the instant down to the minute as well.
  return asUtc - Math.floor(epochMilliseconds / 60000) * 60000;
}

// "YYYY-MM-DDTHH:mm" interpreted in the given time zone -> epoch ms
export function parseInputDateTime(value: string, timeZone: string | null) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return NaN;

  const asUtc = Date.parse(`${value}:00Z`);
  if (Number.isNaN(asUtc)) return NaN;

  // Recover the offset at this instant, then re-apply it to account for any DST
  // transition between the first guess and the actual instant.
  const offset = timeZoneOffsetMs(asUtc, timeZone);
  return asUtc - timeZoneOffsetMs(asUtc - offset, timeZone);
}

const relativeTimeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

export function formatRelativeTime(epochMilliseconds: number, now: number = Date.now()) {
  const seconds = (epochMilliseconds - now) / 1000;
  const abs = Math.abs(seconds);

  let value: number;
  let unit: Intl.RelativeTimeFormatUnit;

  if (abs < 60) {
    [value, unit] = [seconds, 'second'];
  } else if (abs < 60 * 60) {
    [value, unit] = [seconds / 60, 'minute'];
  } else if (abs < 24 * 60 * 60) {
    [value, unit] = [seconds / (60 * 60), 'hour'];
  } else if (abs < 7 * 24 * 60 * 60) {
    [value, unit] = [seconds / (24 * 60 * 60), 'day'];
  } else if (abs < 4.34524 * 7 * 24 * 60 * 60) {
    [value, unit] = [seconds / (7 * 24 * 60 * 60), 'week'];
  } else if (abs < 12 * 30.436875 * 24 * 60 * 60) {
    [value, unit] = [seconds / (30.436875 * 24 * 60 * 60), 'month'];
  } else {
    [value, unit] = [seconds / (365.2425 * 24 * 60 * 60), 'year'];
  }

  return relativeTimeFormat.format(Math.round(value), unit);
}

/**
 * Parse `[h:]m:ss`, `[h:]m:ss.mmm` or plain seconds.
 *
 * Without `withMilliseconds`, the result is whole seconds (invalid input gives
 * `0`). With `withMilliseconds`, the result is milliseconds; empty input gives
 * `null` and invalid input gives `undefined`.
 */
export function parseDuration(raw: string, withMilliseconds?: false): number;
export function parseDuration(raw: string, withMilliseconds: true): number | null | undefined;
export function parseDuration(raw: string, withMilliseconds = false): number | null | undefined {
  const trimmed = raw.trim();

  if (withMilliseconds) {
    if (trimmed === '') {
      return null;
    }

    const parts = trimmed.split(':');
    if (parts.length > 3) {
      return undefined;
    }

    let seconds = 0;

    for (const part of parts) {
      if (part.trim() === '') {
        return undefined;
      }

      const value = Number(part);
      if (!Number.isFinite(value) || value < 0) {
        return undefined;
      }

      seconds = seconds * 60 + value;
    }

    return Math.round(seconds * 1000);
  }

  const split = trimmed.split(':');
  let result = 0;

  if (split.length > 3) {
    return 0;
  }

  for (const part of split) {
    result *= 60;
    result += Number.parseInt(part);
  }

  if (Number.isNaN(result)) result = 0;
  if (result < 0) result = 0;

  return result;
}
