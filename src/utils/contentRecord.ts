import type { FunctionArgs } from 'convex/server';
import type { api } from '../../convex/_generated/api';
import type { EntityRecord, Language, MediaItem } from '../types';

export const LANGUAGES: Language[] = ['de', 'en', 'fr', 'es', 'it', 'nl', 'pl'];

export type TranslatableField = {
  key: string;
  text: string;
  type: 'translation' | 'detailed';
  isMarkdown: boolean;
};

const MARKDOWN_FIELDS = ['description', 'significance'];
const translatableFields = (keys: string[]) => (record: EntityRecord): TranslatableField[] => [
  ...keys.map(key => ({
    key, text: record.translations?.de?.[key] || '', type: 'translation' as const, isMarkdown: MARKDOWN_FIELDS.includes(key),
  })),
  { key: 'detailed', text: record.detailedContent?.de || '', type: 'detailed' as const, isMarkdown: true },
].filter(field => field.text);

/** German texts of a record that can be sent to the translator. */
export const exhibitionTexts = translatableFields(['title', 'subtitle', 'description']);
export const artifactTexts = translatableFields(['title', 'description', 'significance', 'artist', 'period']);

function mediaItems(record: EntityRecord) {
  const items = (type: 'video' | 'audio', media: MediaItem[] = []) => media.map(item => ({
    mediaType: type, url: item.url, title: item.title || undefined, description: item.description || undefined,
  }));
  return [
    ...(record.media?.images || []).map(url => ({ mediaType: 'image' as const, url })),
    ...items('video', record.media?.videos),
    ...items('audio', record.media?.audio),
  ].filter(item => item.url.trim()).map((item, sortOrder) => ({ ...item, sortOrder }));
}

// A field that is present but empty was cleared by the curator; an absent field stays as stored.
const cleared = (record: object | undefined, field: string) =>
  record && Object.prototype.hasOwnProperty.call(record, field)
    ? (record as Record<string, string | undefined>)[field] || '' : undefined;

function translationsOf(record: EntityRecord, optionalFields: string[]) {
  return LANGUAGES.filter(language => record.translations?.[language]?.title).map(language => {
    const texts = record.translations![language];
    return {
      language,
      title: texts.title || '',
      description: texts.description || '',
      ...Object.fromEntries(optionalFields.map(field => [field, cleared(texts, field)])),
      detailedContent: cleared(record.detailedContent, language),
    };
  });
}

const sharedArgs = (record: EntityRecord, slug: string) => ({
  slug,
  // Only a new record gets its ID as a default; an emptied code stays unassigned.
  qrCode: record.qrCode ?? slug,
  image: record.image || '',
  tags: record.tags?.map(tag => tag.trim()).filter(Boolean),
  enabledAttributes: record.enabledAttributes || undefined,
  mediaItems: mediaItems(record),
});

type SaveArgs<Save extends typeof api.exhibitions.save | typeof api.artifacts.save> =
  Omit<FunctionArgs<Save>, 'serverSecret' | 'expectedRevision' | 'expectedDocumentId'>;

/** Everything the backend stores for an exhibition, without the revision check. */
export const exhibitionSaveArgs = (record: EntityRecord, slug: string): SaveArgs<typeof api.exhibitions.save> => ({
  ...sharedArgs(record, slug),
  dateRange: record.dateRange || '',
  location: record.location || '',
  curator: record.curator || '',
  organizer: record.organizer || '',
  sponsor: record.sponsor || '',
  isFeatured: record.isFeatured || false,
  artifactSlugs: record.artifacts || [],
  translations: translationsOf(record, ['subtitle']),
});

/** Everything the backend stores for an artifact, without the revision check. */
export const artifactSaveArgs = (record: EntityRecord, slug: string): SaveArgs<typeof api.artifacts.save> => ({
  ...sharedArgs(record, slug),
  exhibitionSlug: record.exhibition || '',
  materials: record.materials?.map(material => material.trim()).filter(Boolean),
  dimensions: record.dimensions || '',
  provenance: record.provenance || '',
  translations: translationsOf(record, ['period', 'artist', 'significance']),
});
