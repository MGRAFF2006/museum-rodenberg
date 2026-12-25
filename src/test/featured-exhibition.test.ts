// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as exhibitions from '../../convex/exhibitions';
import { handler, memoryDatabase, wireArgs } from './helpers/convexMemory';

const serverSecret = 'fixture-content-secret';
beforeEach(() => vi.stubEnv('CONVEX_WRITE_SECRET', serverSecret));
afterEach(() => vi.unstubAllEnvs());

function fixture() {
  const memory = memoryDatabase({
    exhibitions: ['a', 'b', 'c'].map(slug => ({ _id: `ex-${slug}`, slug })),
    settings: [
      { _id: 'featured', key: 'featured_exhibition', value: 'a' },
      { _id: 'other', key: 'other', value: 'kept' },
    ],
  });
  const ctx = { db: memory.db };
  return {
    ...memory, ctx,
    featured: () => handler(exhibitions.getFeatured)(ctx, {}),
    remove: (slug: string) => handler(exhibitions.remove)(ctx,
      { serverSecret, slug, expectedRevision: 0, expectedDocumentId: `ex-${slug}` }),
  };
}

it('changes the featured exhibition without touching any exhibition', async () => {
  const { ctx, featured, tables } = fixture();
  const before = structuredClone(tables.exhibitions);
  await handler(exhibitions.setFeatured)(ctx, { serverSecret, slug: 'c' });
  expect(await featured()).toBe('c');
  expect(tables.exhibitions).toEqual(before);
  await expect(handler(exhibitions.setFeatured)(ctx, { serverSecret, slug: 'missing' })).rejects.toThrow('Exhibition not found');
  expect(await featured()).toBe('c');
});

it('creates the setting when there is none', async () => {
  const { ctx, featured, tables } = fixture();
  tables.settings = [];
  await handler(exhibitions.setFeatured)(ctx, { serverSecret, slug: 'b' });
  expect(await featured()).toBe('b');
});

it('keeps the featured exhibition when exhibitions are saved', async () => {
  const { ctx, featured } = fixture();
  for (const slug of ['a', 'b']) {
    await handler(exhibitions.save)(ctx, wireArgs({ serverSecret, slug, image: '', qrCode: slug, expectedRevision: 0,
      expectedDocumentId: `ex-${slug}`, translations: [{ language: 'de', title: 'Ausstellung', description: '' }] }));
    expect(await featured()).toBe('a');
  }
});

it('picks a remaining exhibition when the featured one is deleted, and none after the last', async () => {
  const { featured, remove, tables } = fixture();
  await remove('b');
  expect(await featured()).toBe('a');
  await remove('a');
  expect(await featured()).toBe('c');
  await remove('c');
  expect(await featured()).toBeNull();
  expect(tables.settings).toEqual([{ _id: 'other', key: 'other', value: 'kept' }]);
});
