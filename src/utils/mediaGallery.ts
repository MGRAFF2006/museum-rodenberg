import { normalizeUri } from 'micromark-util-sanitize-uri';
import { extractMediaFromMarkdown } from './markdownUtils';
import type { Media, RequiredMedia } from '../types';

export interface MediaSelection {
  type: 'image' | 'video' | 'audio';
  url: string;
}

const tabs = { image: 'images', video: 'videos', audio: 'audio' } as const;
export type MediaTab = typeof tabs[keyof typeof tabs];

export function mediaSelection(tab: string | null | undefined, url: string | null | undefined): MediaSelection | undefined {
  const type = tab === 'images' ? 'image' : tab === 'videos' ? 'video' : tab === 'audio' ? 'audio' : undefined;
  return type && url ? { type, url } : undefined;
}

export function mediaViewerSearch(selection?: MediaSelection): string {
  return selection ? `?${new URLSearchParams({ tab: tabs[selection.type], url: selection.url })}` : '';
}

/** The address under which the gallery holds the selected item, if it does. */
export function galleryUrl(media: Media, selection: MediaSelection | undefined): string | undefined {
  if (!selection) return undefined;
  const urls = selection.type === 'image' ? media.images : media[tabs[selection.type]]?.map(item => item.url);
  return urls?.find(url => normalizeUri(url) === normalizeUri(selection.url));
}

export function withSelectedMedia(media: Media, selection?: MediaSelection): RequiredMedia {
  const gallery = { images: media.images ?? [], videos: media.videos ?? [], audio: media.audio ?? [] };
  if (!selection?.url || galleryUrl(gallery, selection)) return gallery;
  if (selection.type === 'image') {
    gallery.images = [...gallery.images, selection.url];
  } else {
    const tab = tabs[selection.type];
    gallery[tab] = [...gallery[tab], { url: selection.url, title: selection.url, description: '' }];
  }
  return gallery;
}

export function availableMediaTab(preferred: string | null | undefined, media: RequiredMedia): MediaTab {
  if ((preferred === 'images' || preferred === 'videos' || preferred === 'audio') && media[preferred].length) return preferred;
  return media.images.length ? 'images' : media.videos.length ? 'videos' : media.audio.length ? 'audio' : 'images';
}

/**
 * Everything a visitor can open for an entry: its media list and the media inside its texts.
 * Texts are shown with percent-encoded addresses, so the gallery uses the same encoding.
 */
export function getMediaGallery(media: Media | undefined, ...markdown: (string | undefined)[]): RequiredMedia {
  const embedded = markdown.map(content => extractMediaFromMarkdown(content || ''));
  const unique = (items: { url: string; title: string; description?: string }[]) => {
    const byUrl = new Map<string, RequiredMedia['videos'][number]>();
    for (const item of items) {
      const url = normalizeUri(item.url);
      if (!byUrl.has(url)) byUrl.set(url, { description: '', ...item, url });
    }
    return [...byUrl.values()];
  };
  return {
    images: [...new Set([media?.images ?? [], ...embedded.map(({ images }) => images)].flat().map(normalizeUri))],
    videos: unique([media?.videos ?? [], ...embedded.map(({ videos }) => videos)].flat()),
    audio: unique([media?.audio ?? [], ...embedded.map(({ audio }) => audio)].flat()),
  };
}
