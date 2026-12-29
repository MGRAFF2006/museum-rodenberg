import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { clearToken, setLoginPrompt, setToken } from '../../utils/auth';
import { useBulkTranslation, type BulkItem } from '../useBulkTranslation';

const mocks = vi.hoisted(() => ({
  records: {} as Record<string, object>,
  saved: [] as Array<Record<string, unknown>>,
  translate: async (text: string, language: string) => `${language}:${text}`,
  save: async () => {},
  load: async () => {},
}));
const convex = vi.hoisted(() => ({ query: async (_name: string, { slug, session }: { slug: string; session: string }) => (await mocks.load(), session) === 'valid' ? mocks.records[slug] ?? null : 'LOGIN_REQUIRED' }));
vi.mock('convex/react', () => ({ useConvex: () => convex }));
vi.mock('../../../convex/_generated/api', () => ({ api: {
  exhibitions: { getForEditing: 'exhibition', save: 'exhibitions:save' }, artifacts: { getForEditing: 'artifact', save: 'artifacts:save' },
} }));
vi.mock('../useProtectedMutation', () => ({ useProtectedMutation: (operation: string) => async (args: object) => {
  await mocks.save();
  mocks.saved.push({ operation, ...args });
} }));
vi.mock('../../utils/translationUtils', () => ({
  translateField: (text: string, language: string, _markdown: boolean, _progress: undefined, signal: AbortSignal) => {
    signal.throwIfAborted();
    return mocks.translate(text, language);
  },
}));

const artifact = (slug: string, overrides = {}) => ({
  _id: `doc-${slug}`, slug, qrCode: `QR ${slug}`, image: 'image', revision: 4, exhibitionSlug: 'show',
  materials: ['Holz'], dimensions: '3 m', provenance: 'Spende', tags: ['alt'], enabledAttributes: ['description'],
  media: [{ mediaType: 'audio', url: '/a.mp3', title: 'Ton', sortOrder: 0 }],
  translations: [{ language: 'de', title: `Titel ${slug}`, description: 'Text', detailedContent: 'Lang' }], ...overrides,
});
const items = (...ids: string[]): BulkItem[] => ids.map(id => ({ type: 'artifact', id, title: id }));

beforeEach(() => {
  setToken('valid');
  setLoginPrompt(undefined);
  mocks.records = { a: artifact('a'), b: artifact('b') };
  mocks.saved.length = 0;
  mocks.translate = async (text, language) => `${language}:${text}`;
  mocks.save = async () => {};
  mocks.load = async () => {};
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

it('saves every language of a record and keeps everything else as stored', async () => {
  const { result } = renderHook(useBulkTranslation);
  await act(async () => {
    expect(await result.current.translateAll(items('a', 'b'))).toEqual({ saved: 2, failed: [], unreachable: false });
  });
  const [first] = mocks.saved;
  expect(first).toMatchObject({
    operation: 'artifacts:save', slug: 'a', qrCode: 'QR a', exhibitionSlug: 'show', materials: ['Holz'], dimensions: '3 m',
    provenance: 'Spende', tags: ['alt'], enabledAttributes: ['description'], expectedRevision: 4, expectedDocumentId: 'doc-a',
    mediaItems: [{ mediaType: 'audio', url: '/a.mp3', title: 'Ton', sortOrder: 0 }],
  });
  const translations = first.translations as Array<{ language: string }>;
  expect(translations.map(({ language }) => language)).toEqual(['de', 'en', 'fr', 'es', 'it', 'nl', 'pl']);
  expect(translations[0]).toMatchObject({ title: 'Titel a', description: 'Text', detailedContent: 'Lang' });
  expect(translations[1]).toMatchObject({ title: 'en:Titel a', description: 'en:Text', detailedContent: 'en:Lang' });
  expect(result.current.progress).toBeNull();
});

it('keeps finished records and leaves a half-translated one untouched when the translator fails', async () => {
  mocks.translate = async (text, language) => {
    if (text === 'Titel b' && language === 'pl') throw new Error('offline');
    return text;
  };
  const { result } = renderHook(useBulkTranslation);
  await act(async () => {
    expect(await result.current.translateAll(items('a', 'b', 'a'))).toEqual({ saved: 1, failed: ['b'], unreachable: true });
  });
  expect(mocks.saved.map(({ slug }) => slug)).toEqual(['a']);
});

it('goes on with the next record after a save conflict', async () => {
  mocks.save = vi.fn(async () => {}).mockRejectedValueOnce(new Error('STALE_CONTENT'));
  const { result } = renderHook(useBulkTranslation);
  await act(async () => {
    expect(await result.current.translateAll(items('a', 'b'))).toEqual({ saved: 1, failed: ['a'], unreachable: false });
  });
  expect(mocks.saved.map(({ slug }) => slug)).toEqual(['b']);
});

it('saves nothing for the current record when it is stopped or the page is left', async () => {
  for (const end of ['stop', 'unmount'] as const) {
    const { result, unmount } = renderHook(useBulkTranslation);
    mocks.translate = async text => { if (end === 'stop') result.current.stop(); else unmount(); return text; };
    await act(async () => { expect((await result.current.translateAll(items('a', 'b'))).saved).toBe(0); });
  }
  expect(mocks.saved).toEqual([]);
});

it('skips records that are gone or have no German title', async () => {
  mocks.records.b = artifact('b', { translations: [{ language: 'en', title: 'Only English', description: '' }] });
  const { result } = renderHook(useBulkTranslation);
  await act(async () => {
    expect(await result.current.translateAll(items('gone', 'b'))).toEqual({ saved: 0, failed: [], unreachable: false });
  });
  expect(mocks.saved).toEqual([]);
});

it('names a record that could not be loaded and goes on', async () => {
  vi.spyOn(convex, 'query').mockRejectedValueOnce(new Error('server error'));
  const { result } = renderHook(useBulkTranslation);
  await act(async () => {
    expect(await result.current.translateAll(items('a', 'b'))).toEqual({ saved: 1, failed: ['a'], unreachable: false });
  });
});

it('asks for a new login instead of translating an incomplete record', async () => {
  setToken('expired');
  const { result } = renderHook(useBulkTranslation);
  await act(async () => {
    expect(await result.current.translateAll(items('a'))).toMatchObject({ saved: 0, failed: ['a'] });
  });
  setToken('expired');
  setLoginPrompt(async () => { setToken('valid'); return true; });
  await act(async () => { expect(await result.current.translateAll(items('a'))).toMatchObject({ saved: 1, failed: [] }); });
});

it('asks only once when nobody logs in again, whether the session ends before loading or saving', async () => {
  const { result } = renderHook(useBulkTranslation);
  const prompt = vi.fn(async () => false);
  setLoginPrompt(prompt);
  setToken('expired');
  await act(async () => { expect(await result.current.translateAll(items('a', 'b'))).toEqual({ saved: 0, failed: ['a'], unreachable: false }); });
  expect(prompt).toHaveBeenCalledOnce();

  setToken('valid');
  mocks.save = async () => { clearToken(); throw new Error('Please log in again'); }; // What a declined login leaves behind.
  await act(async () => { expect(await result.current.translateAll(items('a', 'b'))).toEqual({ saved: 0, failed: ['a'], unreachable: false }); });
  expect(prompt).toHaveBeenCalledOnce();
});

it('asks for no login after it was stopped', async () => {
  setToken('expired');
  const prompt = vi.fn(async () => { setToken('valid'); return true; });
  setLoginPrompt(prompt);
  let answer = () => {};
  mocks.load = () => new Promise<void>(resolve => { answer = resolve; });
  const { result } = renderHook(useBulkTranslation);
  await act(async () => {
    const run = result.current.translateAll(items('a', 'b'));
    result.current.stop();
    answer();
    expect(await run).toEqual({ saved: 0, failed: [], unreachable: false });
  });
  expect(prompt).not.toHaveBeenCalled();
});

it('loads nothing more when it was stopped during the login', async () => {
  setToken('expired');
  const { result } = renderHook(useBulkTranslation);
  setLoginPrompt(async () => { setToken('valid'); result.current.stop(); return true; });
  const load = vi.fn(async () => {});
  mocks.load = load;
  await act(async () => { expect(await result.current.translateAll(items('a', 'b'))).toMatchObject({ saved: 0, failed: [] }); });
  expect(load).toHaveBeenCalledOnce();
});
