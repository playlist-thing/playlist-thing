import type { PlaylistItem } from '#lib/schema/playlist.js';

function calculateBeginsAt(items: PlaylistItem[]) {
  const result: number[] = [];
  let sumMs = 0;

  for (const item of items) {
    result.push(Math.ceil(sumMs / 1000));
    sumMs += item.durationMs;
  }

  return result;
}

function calculateTimeUntilEnd(items: PlaylistItem[]) {
  const result: number[] = [];
  let sumMs = 0;

  for (let i = items.length; i > 0; i--) {
    const item = items[i - 1];
    sumMs += item.durationMs;
    result.push(Math.ceil(sumMs / 1000));
  }

  return result.reverse();
}

export enum TimeInfoMode {
  Duration,
  BeginsAt,
  TimeUntilEnd
}

export function calculateTimeInfo(items: PlaylistItem[], mode: TimeInfoMode): number[] {
  switch (mode) {
    case TimeInfoMode.Duration:
      return items.map((item) => Math.ceil(item.durationMs / 1000));
    case TimeInfoMode.BeginsAt:
      return calculateBeginsAt(items);
    case TimeInfoMode.TimeUntilEnd:
      return calculateTimeUntilEnd(items);
  }
}

export const calculateTotalDuration = (items: PlaylistItem[]) =>
  Math.ceil(items.reduce((sumMs, item) => sumMs + item.durationMs, 0) / 1000);

export const calculateTotalDurationSongsOnly = (items: PlaylistItem[]) =>
  calculateTotalDuration(items.filter((item) => item.tag === 'Song'));
