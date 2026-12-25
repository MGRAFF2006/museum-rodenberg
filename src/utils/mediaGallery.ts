import { normalizeUri } from 'micromark-util-sanitize-uri';
import { extractMediaFromMarkdown } from './markdownUtils';
import type { Media, RequiredMedia } from '../types';

export interface MediaSelection {
  type: 'image' | 'video' | 'audio';
  url: string;
}

const tabs = { image: 'images', video: 'videos', audio: 'audio' } as const;
export type MediaTab = typeof tabs[keyof typeof tabs];

export const mediaTab = (type: MediaSelection['type']): MediaTab => tabs[type];
export const hasMedia = (media: RequiredMedia) => Object.values(tabs).some(tab => media[tab].length > 0);

export function mediaSelection(tab: string | null | undefined, url: string | null | undefined): MediaSelection | undefined {
  const type = tab === 'images' ? 'image' : tab === 'videos' ? 'video' : tab === 'audio' ? 'audio' : undefined;
  return type && url ? { type, url } : undefined;
}

export function mediaViewerSearch(selection?: MediaSelection): string {
  return selection ? `?${new URLSearchParams({ tab: tabs[selection.type], url: selection.url })}` : '';
}

const urlsOf = (media: Media, type: MediaSelection['type']) =>
  type === 'image' ? media.images ?? [] : (media[tabs[type]] ?? []).map(({ url }) => url);

/**
 * The gallery with the opened item under the address the visitor opened, and that address if
 * the item is part of the gallery. Texts show percent-encoded addresses, which can differ from
 * the stored ones, and the address that was just visible is the one known to work.
 */
export function openGallery(media: RequiredMedia, selection?: MediaSelection): { media: RequiredMedia; openedUrl?: string } {
  if (!selection) return { media };
  const { type, url } = selection;
  const urls = urlsOf(media, type);
  if (urls.includes(url)) return { media, openedUrl: url };
  const index = urls.findIndex(stored => normalizeUri(stored) === normalizeUri(url));
  if (index === -1) return { media };
  const opened = type === 'image'
    ? { ...media, images: media.images.map((stored, position) => position === index ? url : stored) }
    : { ...media, [tabs[type]]: media[tabs[type]].map((item, position) => position === index ? { ...item, url } : item) };
  return { media: opened, openedUrl: url };
}

export function withSelectedMedia(media: Media, selection?: MediaSelection): RequiredMedia {
  const gallery = openGallery({ images: media.images ?? [], videos: media.videos ?? [], audio: media.audio ?? [] }, selection);
  if (!selection?.url || gallery.openedUrl) return gallery.media;
  if (selection.type === 'image') return { ...gallery.media, images: [...gallery.media.images, selection.url] };
  const tab = tabs[selection.type];
  return { ...gallery.media, [tab]: [...gallery.media[tab], { url: selection.url, title: selection.url, description: '' }] };
}

export function availableMediaTab(preferred: string | null | undefined, media: RequiredMedia): MediaTab {
  if ((preferred === 'images' || preferred === 'videos' || preferred === 'audio') && media[preferred].length) return preferred;
  return media.images.length ? 'images' : media.videos.length ? 'videos' : media.audio.length ? 'audio' : 'images';
}

export function getMediaGallery(media: Media | undefined, ...markdown: (string | undefined)[]): RequiredMedia {
  const images = new Set(media?.images || []);
  const videos = new Map((media?.videos || []).map(item => [item.url, item]));
  const audio = new Map((media?.audio || []).map(item => [item.url, item]));

  for (const content of markdown) {
    const extracted = extractMediaFromMarkdown(content || '');
    extracted.images.forEach(url => images.add(url));
    extracted.videos.forEach(item => {
      if (!videos.has(item.url)) videos.set(item.url, { ...item, description: '' });
    });
    extracted.audio.forEach(item => {
      if (!audio.has(item.url)) audio.set(item.url, { ...item, description: '' });
    });
  }

  return { images: [...images], videos: [...videos.values()], audio: [...audio.values()] };
}
