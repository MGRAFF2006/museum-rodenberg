// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as artifacts from '../../convex/artifacts';
import * as exhibitions from '../../convex/exhibitions';
import { handler, memoryDatabase, wireArgs } from './helpers/convexMemory';

const serverSecret = 'fixture-content-secret';
beforeEach(() => vi.stubEnv('CONVEX_WRITE_SECRET', serverSecret));
afterEach(() => vi.unstubAllEnvs());

function fixture() {
  const memory = memoryDatabase({
    exhibitions: [
      { _id: 'ex-a', slug: 'a', artifactSlugs: ['old', 'item'] },
      { _id: 'ex-b', slug: 'b' },
    ],
    artifacts: [
      { _id: 'art-item', slug: 'item', exhibitionSlug: 'a' },
      { _id: 'art-old', slug: 'old' },
      { _id: 'art-loose', slug: 'loose' },
    ],
  });
  const ctx = { db: memory.db };
  const read = (slug: string) =>
    handler(artifacts.getBySlug)(ctx, { slug }) as Promise<{ _id: string; revision: number; exhibitionSlug?: string }>;
  const placement = async () => Object.fromEntries((await handler(artifacts.listForLanguage)(ctx, { language: 'de' }) as
    Array<{ slug: string; exhibitionSlug?: string }>).map(item => [item.slug, item.exhibitionSlug]));
  const save = async (slug: string, changes: { exhibitionSlug?: string }) => {
    const { _id, revision } = await read(slug);
    await handler(artifacts.save)(ctx, wireArgs({ serverSecret, slug, image: '', qrCode: slug,
      expectedRevision: revision, expectedDocumentId: _id, translations: [{ language: 'de', title: slug, description: '' }], ...changes }));
  };
  return { ...memory, ctx, read, placement, save };
}

it('finds the exhibition of an old object in the lists', async () => {
  const { placement, read } = fixture();
  expect(await placement()).toEqual({ item: 'a', old: 'a', loose: undefined });
  expect((await read('old')).exhibitionSlug).toBe('a');
});

it('moves an object by changing only the object', async () => {
  const { placement, save, tables } = fixture();
  const before = structuredClone(tables.exhibitions);
  await save('item', { exhibitionSlug: 'b' });
  expect(await placement()).toMatchObject({ item: 'b', old: 'a' });
  expect(tables.exhibitions).toEqual(before);
});

it('takes an object out of its exhibition even if a list still names it', async () => {
  const { placement, save } = fixture();
  await save('item', { exhibitionSlug: '' });
  await save('old', { exhibitionSlug: '' });
  expect(await placement()).toMatchObject({ item: '', old: '' });
});

it('keeps the exhibition when a save does not mention it', async () => {
  const { placement, save } = fixture();
  await save('item', {});
  await save('old', {});
  expect(await placement()).toMatchObject({ item: 'a', old: 'a' });
});

it('leaves the objects of a deleted exhibition without one', async () => {
  const { ctx, placement, read, tables } = fixture();
  tables.exhibitions[1].artifactSlugs = ['item'];
  await handler(exhibitions.remove)(ctx, { serverSecret, slug: 'a', expectedRevision: 0, expectedDocumentId: 'ex-a' });
  expect(await placement()).toEqual({ item: '', old: undefined, loose: undefined });
  expect((await read('item')).revision).toBe(1);
});
