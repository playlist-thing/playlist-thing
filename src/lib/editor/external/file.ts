import { parseBlob } from 'music-metadata';

import type { SongDetails, SongMetadata } from '#lib/schema/playlist.js';

export async function fetchFileMetadata(file: File): Promise<SongDetails> {
  const metadata = await parseBlob(file, {
    duration: true,
    skipCovers: true
  });

  const durationMs = Math.round((metadata.format.duration ?? 0) * 1000);

  const content: SongMetadata = {
    artist: metadata.common.artist ?? '',
    title: metadata.common.title ?? file.name,
    album: metadata.common.album ?? '',
    released: '',
    label: '',

    attributes: {
      file: file.name
    }
  };

  return { durationMs, content };
}
