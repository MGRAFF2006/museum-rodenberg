import { act, renderHook } from '@testing-library/react';
import { getFunctionName } from 'convex/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EntityRecord } from '../../types';
import { useEditorForm } from '../useEditorForm';

const mocks = vi.hoisted(() => ({
  save: vi.fn(), translating: false, translateFields: vi.fn(), validate: vi.fn(), onBack: vi.fn(),
}));
vi.mock('../useProtectedMutation', () => ({
  ContentConflictError: class extends Error {},
  useProtectedMutation: (mutation: Parameters<typeof getFunctionName>[0]) => (args: object) =>
    mocks.save(getFunctionName(mutation), JSON.parse(JSON.stringify(args))),
}));
vi.mock('../useLanguage', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
vi.mock('../useContentTranslation', () => ({ useContentTranslation: () => ({
  isTranslating: mocks.translating, translationProgress: { current: 0, total: 0 }, translateFields: mocks.translateFields,
}) }));
vi.mock('../useAssetValidation', () => ({ useAssetValidation: () => ({
  isValidating: false, validationErrors: [], validateAssets: mocks.validate, setValidationErrors: vi.fn(),
}) }));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.translating = false;
  mocks.validate.mockResolvedValue(true);
});

const film = { url: 'film', title: 'Film', description: '' };
const edit = (type: 'artifact' | 'exhibition', stored?: EntityRecord) =>
  renderHook(() => useEditorForm({ type, stored, onBack: mocks.onBack })).result;
type Form = ReturnType<typeof edit>;
const save = async (form: Form) => {
  await act(() => form.current.handleSave());
  return mocks.save.mock.lastCall?.[1];
};

describe.each(['artifact', 'exhibition'] as const)('%s form', type => {
  const stored: EntityRecord = {
    id: 'Item_1', documentId: 'document', revision: 3,
    translations: { de: { title: 'Titel', description: 'Text' }, fr: { title: 'Titre', description: 'Texte' } },
    detailedContent: { de: 'Mehr' }, enabledAttributes: ['media'],
  };

  it('creates a new item once under a lower-case ID', async () => {
    const form = edit(type);
    act(() => {
      form.current.handleChange('id', 'New-Item');
      form.current.handleTranslationChange('de', 'title', 'Neu');
    });
    const args = await save(form);
    expect(mocks.save.mock.lastCall?.[0]).toBe(`${type}s:save`);
    expect(args).toMatchObject({ slug: 'new-item', createOnly: true, removeLanguages: [], translations: [{ language: 'de', title: 'Neu', description: '' }] });
    expect(args).not.toHaveProperty('expectedRevision');
    expect(mocks.onBack).toHaveBeenCalledWith(true);
  });

  it('saves against the version it was opened with', async () => {
    const args = await save(edit(type, stored));
    expect(args).toMatchObject({ slug: 'Item_1', createOnly: false, expectedRevision: 3, expectedDocumentId: 'document', removeLanguages: [] });
    // The French long text was never loaded, so it must not be cleared.
    expect(args.translations).toEqual([
      { language: 'de', title: 'Titel', description: 'Text', detailedContent: 'Mehr' },
      { language: 'fr', title: 'Titre', description: 'Texte' },
    ]);
  });

  it('keeps everything visible when nothing was chosen before', async () => {
    expect((await save(edit(type, { ...stored, enabledAttributes: undefined }))).enabledAttributes).toEqual(expect.arrayContaining(['media', 'tags', 'detailedContent']));
  });

  it('sends cleared texts and removes languages without a title', async () => {
    const form = edit(type, stored);
    act(() => {
      form.current.handleTranslationChange('fr', 'title', '');
      form.current.handleDetailedContentChange('de', '');
    });
    const args = await save(form);
    expect(args.removeLanguages).toEqual(['fr']);
    expect(args.translations).toEqual([{ language: 'de', title: 'Titel', description: 'Text', detailedContent: '' }]);
  });

  it('saves only completed media in a contiguous order', async () => {
    const form = edit(type, stored);
    act(() => {
      form.current.addMediaItem('images');
      form.current.addMediaItem('videos');
      form.current.addMediaItem('audio');
    });
    act(() => form.current.handleMediaChange('videos', 0, 'url', 'film'));
    expect((await save(form)).mediaItems).toEqual([{ mediaType: 'video', url: 'film', sortOrder: 0 }]);
  });
});

it('does not save while translating or with missing files', async () => {
  mocks.translating = true;
  await save(edit('artifact'));
  expect(mocks.validate).not.toHaveBeenCalled();
  mocks.translating = false;
  mocks.validate.mockResolvedValue(false);
  await save(edit('artifact'));
  expect(mocks.save).not.toHaveBeenCalled();
});

it('puts translations and their hashes into the draft', async () => {
  const form = edit('artifact', { id: 'item', translations: { de: { title: 'Titel' } }, detailedContent: { de: 'Mehr' } });
  act(() => form.current.setActiveLang('en'));
  mocks.translateFields.mockImplementation(async (_fields, languages, update) => {
    expect(languages).toEqual(['en']);
    update('en', 'title', 'translation', 'Title', 'hash-1');
    update('en', 'detailed', 'detailed', 'More', 'hash-2');
  });
  await act(() => form.current.handleTranslate());
  expect(form.current.formData.translations?.en).toEqual({ title: 'Title' });
  expect(form.current.formData.detailedContent).toEqual({ de: 'Mehr', en: 'More' });
  expect(Object.values(form.current.formData._hashes || {})).toEqual(['hash-1', 'hash-2']);
});

describe('media list', () => {
  const withMedia = (enabledAttributes: string[]): EntityRecord => ({
    id: 'item', enabledAttributes,
    translations: { de: { title: 'Titel', description: '![Bild](in-text)\n\n[Video: Text film](video:text-film)' } },
    media: {
      images: ['in-text', 'own'],
      videos: [{ url: 'text-film', title: 'Text film', description: 'Stored description' }, film],
      audio: [],
    },
  });

  it('keeps blank and equal rows apart', () => {
    const form = edit('artifact');
    act(() => { form.current.addMediaItem('images'); form.current.addMediaItem('images'); });
    act(() => form.current.handleMediaChange('images', 1, 'url', 'second'));
    expect(form.current.formData.media?.images).toEqual(['', 'second']);
    act(() => form.current.removeMediaItem('images', 0));
    expect(form.current.formData.media?.images).toEqual(['second']);
    act(() => { form.current.handleMediaChange('images', -1, 'url', 'x'); form.current.removeMediaItem('images', 5); });
    expect(form.current.formData.media?.images).toEqual(['second']);
  });

  it('lets only the description of media in a text be changed', () => {
    const form = edit('artifact', withMedia(['media', 'description']));
    expect(form.current.formData.media).toEqual(withMedia([]).media);
    act(() => {
      form.current.handleMediaChange('videos', 0, 'title', 'Other');
      form.current.handleMediaChange('videos', 0, 'description', 'New description');
      form.current.removeMediaItem('images', 0);
      form.current.handleMediaChange('videos', 1, 'title', 'Own title');
    });
    expect(form.current.formData.media).toEqual({
      images: ['in-text', 'own'],
      videos: [{ url: 'text-film', title: 'Text film', description: 'New description' }, { ...film, title: 'Own title' }],
      audio: [],
    });
  });

  it('follows the texts that are shown', () => {
    const form = edit('artifact', withMedia(['media', 'description']));
    act(() => form.current.handleChange('enabledAttributes', ['media']));
    expect(form.current.formData.media).toEqual({ images: ['own'], videos: [film], audio: [] });
    act(() => form.current.handleChange('enabledAttributes', ['media', 'description']));
    expect(form.current.formData.media).toEqual(withMedia([]).media);
    act(() => form.current.handleTranslationChange('de', 'description', '![Bild](own)'));
    expect(form.current.formData.media).toEqual({ images: ['own'], videos: [film], audio: [] });
  });

  it('lets the curator remove earlier copies from a hidden text', () => {
    const form = edit('artifact', withMedia(['media']));
    act(() => form.current.removeMediaItem('images', 0));
    expect(form.current.formData.media?.images).toEqual(['own']);
  });
});
