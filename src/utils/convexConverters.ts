/**
 * Turn Convex records into the shape that getTranslatedContent and the editors use.
 */

type ConvexText = {
  language: string;
  title: string;
  description: string;
  detailedContent?: string;
  subtitle?: string;
  period?: string;
  artist?: string;
  significance?: string;
};

type ConvexItem = {
  _id: string;
  revision?: number;
  slug: string;
  qrCode: string;
  image: string;
  tags?: string[];
  enabledAttributes?: string[];
  isDraft?: boolean;
  translations: ConvexText[];
  media: Array<{
    mediaType: string;
    url: string;
    title?: string;
    description?: string;
    sortOrder: number;
  }>;
};

export type ConvexExhibition = ConvexItem & {
  dateRange?: string;
  location?: string;
  curator?: string;
  organizer?: string;
  sponsor?: string;
  artifactSlugs?: string[];
};

export type ConvexArtifact = ConvexItem & {
  exhibitionSlug?: string;
  materials?: string[];
  dimensions?: string;
  provenance?: string;
};

export type ConvexAsset = {
  _id: string;
  assetId: string;
  name: string;
  alt: string;
  url: string;
  type: 'image' | 'audio' | 'video' | 'other';
};

function reconstructMedia(media: ConvexItem['media']) {
  const images: string[] = [];
  const videos: Array<{ url: string; title: string; description: string }> = [];
  const audio: Array<{ url: string; title: string; description: string }> = [];

  const sorted = [...media].sort((a, b) => a.sortOrder - b.sortOrder);
  for (const m of sorted) {
    if (m.mediaType === 'image') {
      images.push(m.url);
    } else if (m.mediaType === 'video') {
      videos.push({ url: m.url, title: m.title || '', description: m.description || '' });
    } else if (m.mediaType === 'audio') {
      audio.push({ url: m.url, title: m.title || '', description: m.description || '' });
    }
  }
  return { images, videos, audio };
}

/** What exhibitions and artifacts have in common, with the texts grouped by language. */
function convexItemToRaw(item: ConvexItem) {
  const translations: Record<string, Record<string, string>> = {};
  const detailedContent: Record<string, string> = {};
  for (const text of item.translations) {
    const texts: Record<string, string> = { title: text.title, description: text.description };
    for (const field of ['subtitle', 'period', 'artist', 'significance'] as const) {
      const value = text[field];
      if (value) texts[field] = value;
    }
    translations[text.language] = texts;
    if (text.detailedContent) detailedContent[text.language] = text.detailedContent;
  }

  return {
    id: item.slug,
    documentId: item._id,
    revision: item.revision ?? 0,
    qrCode: item.qrCode,
    image: item.image,
    tags: item.tags,
    enabledAttributes: item.enabledAttributes,
    isDraft: item.isDraft,
    translations,
    detailedContent: Object.keys(detailedContent).length > 0 ? detailedContent : undefined,
    media: reconstructMedia(item.media),
  };
}

export const convexExhibitionToRaw = (exhibition: ConvexExhibition): Record<string, unknown> => ({
  ...convexItemToRaw(exhibition),
  dateRange: exhibition.dateRange,
  location: exhibition.location,
  curator: exhibition.curator,
  organizer: exhibition.organizer,
  sponsor: exhibition.sponsor,
  artifacts: exhibition.artifactSlugs,
});

export const convexArtifactToRaw = (artifact: ConvexArtifact): Record<string, unknown> => ({
  ...convexItemToRaw(artifact),
  exhibition: artifact.exhibitionSlug,
  materials: artifact.materials,
  dimensions: artifact.dimensions,
  provenance: artifact.provenance,
});
