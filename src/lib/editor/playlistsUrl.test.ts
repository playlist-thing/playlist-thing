import { expect, test } from 'vitest';
import { playlistPath, playlistSearchParamsSchema } from './playlistsUrl';

test('playlist search params default to null', () => {
  expect(playlistSearchParamsSchema.parse({})).toEqual({ active: null, open: null });
});

test('an empty open param is distinct from an absent param', () => {
  expect(playlistSearchParamsSchema.parse({ open: '' })).toEqual({ active: null, open: '' });
});

test('playlistPath updates only the requested param and preserves the hash', () => {
  const currentParams = new URLSearchParams({ active: 'primary', open: '' });

  expect(playlistPath('open', 'secondary', currentParams, '#queue')).toBe(
    '/editor?active=primary&open=secondary#queue'
  );
  expect(currentParams.toString()).toBe('active=primary&open=');
});
