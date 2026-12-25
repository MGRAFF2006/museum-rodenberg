import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useContentTranslation } from '../useContentTranslation';
import { getHash, translationHashKey } from '../../utils/translationUtils';
import type { Language } from '../../types';

it('translates a language again although another one is already up to date', async () => {
  vi.stubGlobal('fetch', vi.fn(async (_url: string, { body }: RequestInit) => {
    const { text, target } = JSON.parse(body as string);
    return Response.json({ translatedText: `${target}: ${text}` });
  }));
  const { result } = renderHook(() => useContentTranslation());
  const update = vi.fn();
  const fields = [{ key: 'title', text: 'Neuer Titel', type: 'translation' as const, isMarkdown: false }];
  const hashes = { [translationHashKey('en', 'title')]: await getHash('Neuer Titel') };
  const current = { en: { title: 'New title' }, fr: { title: 'Ancien titre' } };
  await act(() => result.current.translateFields(fields, ['en', 'fr'], update, hashes, current));
  const texts = Object.fromEntries(update.mock.calls.map(([lang, , , value]) => [lang as Language, value]));
  expect(texts).toEqual({ en: 'New title', fr: 'fr: Neuer Titel' });
  vi.unstubAllGlobals();
});
