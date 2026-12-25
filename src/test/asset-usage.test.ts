// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { remove, save } from '../../convex/assets';
import { handler, memoryDatabase } from './helpers/convexMemory';

beforeEach(() => vi.stubEnv('CONVEX_WRITE_SECRET', 'fixture-credential'));
afterEach(() => vi.unstubAllEnvs());

const asset = { _id: 'assets:1', assetId: 'karte', name: 'Karte', alt: '', url: '/uploads/karte.jpg', type: 'image' };
function database(use: { image?: string; media?: string; text?: string }) {
  return memoryDatabase({
    assets: [asset],
    exhibitions: [{ _id: 'exhibitions:1', slug: 'stadt', image: use.image ?? 'other' }],
    exhibition_translations: [{ _id: 'et:1', exhibitionId: 'exhibitions:1', language: 'de', title: 'Stadt', description: '' }],
    artifacts: [{ _id: 'artifacts:1', slug: 'plan', image: 'other' }],
    artifact_translations: [{ _id: 'at:1', artifactId: 'artifacts:1', language: 'fr', title: 'Plan', description: '', detailedContent: use.text }],
    media: use.media ? [{ _id: 'media:1', parentType: 'artifact', parentSlug: 'plan', url: use.media }] : [],
  });
}
const removeAsset = (memory: ReturnType<typeof memoryDatabase>) =>
  handler(remove)({ db: memory.db }, { serverSecret: 'fixture-credential', assetId: 'karte' });

it.each([
  ['a cover by ID', { image: 'karte' }, 'Stadt'],
  ['a cover by path', { image: '/uploads/karte.jpg' }, 'Stadt'],
  ['a gallery item', { media: 'karte' }, 'plan'],
  ['a picture in a text', { text: 'Hier ![Karte](karte) sehen' }, 'plan'],
  ['a picture with a title', { text: '![Karte](karte "Titel")' }, 'plan'],
  ['a media link', { text: '[Audio: Karte](audio:karte)' }, 'plan'],
  ['a reference definition', { text: '![Karte][1]\n\n[1]: karte' }, 'plan'],
  ['a file path in a text', { text: '![Karte](/uploads/karte.jpg)' }, 'plan'],
])('refuses to delete an asset used as %s', async (_use, use, usedBy) => {
  const memory = database(use);
  await expect(removeAsset(memory)).rejects.toMatchObject({ data: { code: 'ASSET_IN_USE', usedBy: [usedBy] } });
  expect(memory.tables.assets).toHaveLength(1);
});

it('deletes an unused asset although texts contain its name or a longer ID', async () => {
  const memory = database({ image: 'karte_2', media: 'karte_2', text: 'Die karte hängt links. ![x](karte_2) ![y](alte_karte)' });
  await removeAsset(memory);
  expect(memory.tables.assets).toHaveLength(0);
});

it('puts a removed entry back without overwriting a newer one', async () => {
  const memory = database({});
  const { assetId, name, alt, url, type } = asset;
  const putBack = () => handler(save)({ db: memory.db }, { serverSecret: 'fixture-credential', assetId, name, alt, url, type, onlyIfMissing: true });
  await removeAsset(memory);
  await putBack();
  expect(memory.tables.assets).toEqual([expect.objectContaining({ assetId, alt: '' })]);
  expect(memory.tables.assets[0]).not.toHaveProperty('onlyIfMissing');
  memory.tables.assets[0].alt = 'Neuer Text';
  await putBack();
  expect(memory.tables.assets).toEqual([expect.objectContaining({ alt: 'Neuer Text' })]);
});
