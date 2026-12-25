export type ItemType = 'exhibition' | 'artifact';

/**
 * The optional parts of an exhibition or artifact, in the order of the editor.
 * "text" and "lines" are the same in every language, "translated" and "markdown" are written per language.
 */
export type ItemField = { id: string; label: string; kind: 'text' | 'lines' | 'translated' | 'markdown' | 'media' };

const EVERYWHERE: ItemField[] = [
  { id: 'tags', label: 'tags', kind: 'lines' },
  { id: 'media', label: 'media', kind: 'media' },
  { id: 'detailedContent', label: 'details', kind: 'markdown' },
];

export const ITEM_FIELDS: Record<ItemType, ItemField[]> = {
  exhibition: [
    { id: 'subtitle', label: 'subtitle', kind: 'translated' },
    { id: 'dateRange', label: 'period', kind: 'text' },
    { id: 'location', label: 'location', kind: 'text' },
    { id: 'curator', label: 'curator', kind: 'text' },
    { id: 'organizer', label: 'organizer', kind: 'text' },
    { id: 'sponsor', label: 'sponsor', kind: 'text' },
    ...EVERYWHERE,
  ],
  artifact: [
    { id: 'artist', label: 'artistCreator', kind: 'translated' },
    { id: 'period', label: 'period', kind: 'translated' },
    { id: 'dimensions', label: 'dimensions', kind: 'text' },
    { id: 'materials', label: 'materials', kind: 'lines' },
    { id: 'provenance', label: 'provenance', kind: 'text' },
    { id: 'significance', label: 'historicalSignificance', kind: 'markdown' },
    ...EVERYWHERE,
  ],
};

/** What visitors see of an item for which nothing was chosen. */
export const allFields = (type: ItemType) => ['title', 'description', ...ITEM_FIELDS[type].map(({ id }) => id)];

/** What a new item shows until the curator chooses. */
export const SHOWN_AT_FIRST: Record<ItemType, string[]> = {
  exhibition: allFields('exhibition'),
  artifact: ['title', 'description', 'period', 'dimensions', 'materials', 'provenance', 'significance'],
};
