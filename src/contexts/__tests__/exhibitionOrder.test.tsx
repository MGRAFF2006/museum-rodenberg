import { renderHook } from '@testing-library/react';
import { getFunctionName } from 'convex/server';
import { expect, it, vi } from 'vitest';
import { ContentProvider, useContent } from '../ContentContext';

const artifact = (slug: string, exhibitionSlug?: string) => ({
  _id: slug, slug, qrCode: slug, image: '', exhibitionSlug, media: [],
  translations: [{ language: 'de', title: slug, description: '' }],
});
const rows: Record<string, unknown> = {
  'exhibitions:listForLanguage': [{
    _id: 'room', slug: 'room', qrCode: 'room', image: '', isFeatured: false, media: [],
    artifactSlugs: ['third', 'first'], translations: [{ language: 'de', title: 'Room', description: '' }],
  }],
  'artifacts:listForLanguage': [artifact('first', 'room'), artifact('unlisted', 'room'), artifact('elsewhere'), artifact('third', 'room')],
  'assets:list': [],
};
vi.mock('convex/react', () => ({ useQuery: (query: never) => rows[getFunctionName(query)] }));
vi.mock('../../hooks/useLanguage', () => ({ useLanguage: () => ({ currentLanguage: 'de' }) }));

it('shows objects in the order the curator listed them, then unlisted members', () => {
  const { result } = renderHook(() => useContent(), { wrapper: ContentProvider });
  expect(result.current.getArtifactsByExhibition('room').map(item => item.id)).toEqual(['third', 'first', 'unlisted']);
});
