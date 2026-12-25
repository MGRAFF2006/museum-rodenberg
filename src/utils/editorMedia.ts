import type { EntityRecord, MediaItem, RequiredMedia } from '../types';
import { extractMediaFromMarkdown } from './markdownUtils';

export type MediaKind = keyof RequiredMedia;
export const MEDIA_KINDS: MediaKind[] = ['images', 'videos', 'audio'];

/** A line of the media list. Media from a text has no position in the curator's own list. */
export type MediaRow = MediaItem & { ownIndex?: number };
export type MediaRows = Record<MediaKind, MediaRow[]>;

const asItem = (media: string | MediaItem): MediaItem =>
  typeof media === 'string' ? { url: media, title: '', description: '' } : media;

/** Media embedded in the texts visitors can see. A hidden text must not fill the public gallery. */
function mediaInTexts(record: EntityRecord): Record<MediaKind, MediaItem[]> {
  const isShown = (field: string) => record.enabledAttributes?.includes(field) ?? true;
  const texts = [
    ...Object.values(record.translations || {}).flatMap(text =>
      ['description', 'significance'].filter(isShown).map(field => text?.[field])),
    ...(isShown('detailedContent') ? Object.values(record.detailedContent || {}) : []),
  ];
  const found = { images: new Map<string, MediaItem>(), videos: new Map<string, MediaItem>(), audio: new Map<string, MediaItem>() };
  for (const text of texts) {
    const media = extractMediaFromMarkdown(text || '');
    media.images.forEach(url => found.images.set(url, asItem(url)));
    media.videos.forEach(item => found.videos.set(item.url, { ...item, description: '' }));
    media.audio.forEach(item => found.audio.set(item.url, { ...item, description: '' }));
  }
  return { images: [...found.images.values()], videos: [...found.videos.values()], audio: [...found.audio.values()] };
}

const listOf = (media: Partial<RequiredMedia> | undefined, kind: MediaKind): MediaItem[] =>
  (media?.[kind] ?? []).map(asItem);

/** Split the stored gallery into the curator's own entries and the descriptions of media that is in a text. */
export function splitMedia(record: EntityRecord) {
  const inTexts = mediaInTexts(record);
  const isInText = (kind: MediaKind) => ({ url }: MediaItem) => inTexts[kind].some(item => item.url === url);
  const own = {
    images: listOf(record.media, 'images').filter(item => !isInText('images')(item)).map(({ url }) => url),
    videos: listOf(record.media, 'videos').filter(item => !isInText('videos')(item)),
    audio: listOf(record.media, 'audio').filter(item => !isInText('audio')(item)),
  };
  const descriptions = Object.fromEntries((['videos', 'audio'] as const).flatMap(kind =>
    listOf(record.media, kind).filter(isInText(kind)).map(({ url, description }) => [url, description])));
  return { own, descriptions };
}

/** The gallery as it is shown and saved: media from the texts, then the curator's own entries. */
export function mediaRows(record: EntityRecord, descriptions: Record<string, string>): MediaRows {
  const inTexts = mediaInTexts(record);
  const rows = (kind: MediaKind): MediaRow[] => [
    ...inTexts[kind].map(item => ({ ...item, description: descriptions[item.url] || '' })),
    ...listOf(record.media, kind)
      .map((item, ownIndex) => ({ ...item, ownIndex }))
      .filter(({ url }) => !inTexts[kind].some(item => item.url === url)),
  ];
  return { images: rows('images'), videos: rows('videos'), audio: rows('audio') };
}

export function rowsToMedia(rows: MediaRows): RequiredMedia {
  const items = (kind: 'videos' | 'audio') => rows[kind].map(({ url, title, description }) => ({ url, title, description }));
  return { images: rows.images.map(({ url }) => url), videos: items('videos'), audio: items('audio') };
}
