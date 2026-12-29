import { renderHook } from '@testing-library/react';
import { useQuery } from 'convex/react';
import { getFunctionName } from 'convex/server';
import { expect, it, vi } from 'vitest';
import { ContentProvider, useContent } from '../ContentContext';

vi.mock('convex/react', () => ({ useQuery: vi.fn() }));
vi.mock('../../hooks/useLanguage', () => ({ useLanguage: () => ({ currentLanguage: 'de' }) }));

const origin = window.location.origin;
const otherPort = new URL(origin);
otherPort.port = '9876';
const record = { translations: [], media: [], image: '' };

function lookup() {
  vi.mocked(useQuery).mockImplementation((query, args = undefined) => {
    if (args === 'skip') return undefined;
    switch (getFunctionName(query)) {
      case 'artifacts:listForLanguage':
        return [{ ...record, slug: 'map-1800', qrCode: 'MAP_1800' }, { ...record, slug: 'blank', qrCode: '' }, { ...record, slug: 'spaces', qrCode: '  ' }];
      case 'exhibitions:listForLanguage':
        return [{ ...record, slug: 'town', qrCode: 'STÄDTE' }];
      case 'assets:list': return [];
      case 'exhibitions:getFeatured': return null;
      default: throw new Error('Unexpected query');
    }
  });
  const { result } = renderHook(useContent, { wrapper: ContentProvider });
  return result.current.findByQRCode;
}

it('opens the same artifact by its printed URL and legacy key, and keeps exhibition keys', () => {
  const find = lookup();
  expect(find(`${origin}/artifact/map-1800`)).toMatchObject({ type: 'artifact', item: { id: 'map-1800' } });
  expect(find(`${origin}/artifact/map-1800/?from=label#map`)).toEqual(find('MAP_1800'));
  expect(find('MAP_1800')).toMatchObject({ type: 'artifact', item: { id: 'map-1800' } });
  expect(find(`${origin}/exhibition/town`)).toEqual(find('STÄDTE'));
  expect(find('STÄDTE')).toMatchObject({ type: 'exhibition', item: { id: 'town' } });
});

it.each([
  `${origin}/artifact/unknown`,
  `${origin}/artifact/MAP_1800`,
  `${origin}/artifact/map-1800/details`,
  `${origin}/exhibition/map-1800`,
  'https://other.example/artifact/map-1800',
  `${otherPort.origin}/artifact/map-1800`,
  `${window.location.protocol}//user@${window.location.host}/artifact/map-1800`,
  'https://[invalid',
  '',
  '  ',
])('rejects unsupported label "%s"', label => {
  expect(lookup()(label)).toEqual({ type: null, item: null });
});
