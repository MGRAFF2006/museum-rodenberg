/** Fields a curator can hide from visitors. Title and image are always shown. The website uses the same list. */
export const OPTIONAL_FIELDS = [
  'subtitle', 'description', 'significance', 'period', 'artist', 'materials', 'dimensions', 'provenance',
  'dateRange', 'location', 'curator', 'organizer', 'sponsor', 'tags', 'media', 'detailedContent',
];

type Item = { enabledAttributes?: string[]; translations: Array<{ description: string }>; media: unknown[] };

/** An item without the fields its curator switched off, because anyone can read the public queries. */
export function withoutHidden<I extends Item>(item: I): I {
  const { enabledAttributes } = item;
  if (!enabledAttributes) return item;
  const hidden = OPTIONAL_FIELDS.filter((field) => !enabledAttributes.includes(field));
  const strip = <T extends object>(record: T): T =>
    Object.fromEntries(Object.entries(record).filter(([field]) => !hidden.includes(field))) as T;
  return {
    ...strip(item),
    media: hidden.includes("media") ? [] : item.media,
    // Every text has a description, so an empty one stands for a hidden one.
    translations: item.translations.map((text) => ({ ...strip(text), description: hidden.includes("description") ? "" : text.description })),
  };
}
