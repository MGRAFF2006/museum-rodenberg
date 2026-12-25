// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as artifacts from '../../convex/artifacts';
import * as exhibitions from '../../convex/exhibitions';
import * as search from '../../convex/search';
import { createSessions } from '../../server/session.js';
import { handler, memoryDatabase } from './helpers/convexMemory';

const secret = 'fixture-content-secret';
const session = createSessions({ ADMIN_PASSWORD: 'fixture', CONVEX_WRITE_SECRET: secret }).create();
beforeEach(() => vi.stubEnv('CONVEX_WRITE_SECRET', secret));
afterEach(() => vi.unstubAllEnvs());

const text = (type: string, id: string) => ({
  _id: `text-${id}`, [`${type}Id`]: id, language: 'de', title: id, subtitle: 'Geheim', artist: 'Geheim', description: 'Geheim', detailedContent: 'Geheim',
});
const { db } = memoryDatabase({
  exhibitions: [{ _id: 'open', slug: 'open', artifactSlugs: ['shown', 'unready'] }, { _id: 'planned', slug: 'planned', isDraft: true }],
  settings: [{ _id: 'featured', key: 'featured_exhibition', value: 'planned' }],
  exhibition_translations: [text('exhibition', 'open'), text('exhibition', 'planned')],
  artifacts: [
    { _id: 'shown', slug: 'shown', exhibitionSlug: 'planned', provenance: 'Geheim', enabledAttributes: ['materials'], materials: ['Holz'] },
    { _id: 'unready', slug: 'unready', exhibitionSlug: 'open', isDraft: true },
  ],
  artifact_translations: [text('artifact', 'shown'), text('artifact', 'unready')],
  media: [{ _id: 'photo', parentType: 'artifact', parentSlug: 'shown', mediaType: 'image', url: 'Geheim', sortOrder: 0 }],
});
const ask = (query: unknown, args: object) => handler(query)({ db }, { language: 'de', ...args }) as Promise<never>;
const slugs = async (query: unknown, args = {}) => (await ask(query, args) as Array<{ slug: string }>).map(({ slug }) => slug);

it('shows drafts only to curators', async () => {
  expect(await slugs(exhibitions.listForLanguage)).toEqual(['open']);
  expect(await slugs(artifacts.listForLanguage)).toEqual(['shown']);
  expect(await slugs(exhibitions.listForLanguage, { session })).toEqual(['open', 'planned']);
  expect(await slugs(artifacts.listForLanguage, { session })).toEqual(['shown', 'unready']);
  for (const [query, slug] of [[exhibitions.getBySlug, 'planned'], [artifacts.getBySlug, 'unready']] as const) {
    expect(await ask(query, { slug })).toBeNull();
    expect(await ask(query, { slug, session: 'made-up' })).toBeNull();
    expect(await ask(query, { slug, session })).toMatchObject({ slug });
  }
  expect(JSON.stringify(await ask(search.inLongTexts, { query: 'Geheim' }))).not.toMatch(/planned|unready/);
});

it('does not name the draft exhibition of a public object', async () => {
  expect(await ask(artifacts.getBySlug, { slug: 'shown' })).not.toHaveProperty('exhibitionSlug', 'planned');
  expect(JSON.stringify(await ask(artifacts.listForLanguage, {}))).not.toContain('planned');
  expect(await ask(artifacts.getBySlug, { slug: 'shown', session })).toHaveProperty('exhibitionSlug', 'planned');
});

it('does not name drafts in the order of objects or on the start page', async () => {
  for (const answer of [await ask(exhibitions.getBySlug, { slug: 'open' }), (await ask(exhibitions.listForLanguage, {}))[0]]) {
    expect(answer).toHaveProperty('artifactSlugs', ['shown']);
  }
  expect(await ask(exhibitions.getBySlug, { slug: 'open', session })).toHaveProperty('artifactSlugs', ['shown', 'unready']);
  expect(await ask(exhibitions.getFeatured, {})).toBeNull();
});

it('refuses to save for pages that do not know drafts and loaded items without hidden fields', () => {
  for (const save of [artifacts.save, exhibitions.save]) {
    const args = JSON.parse((save as unknown as { exportArgs: () => string }).exportArgs());
    expect(args.value.isDraft).toMatchObject({ optional: false });
  }
});

it('never sends hidden fields to the website', async () => {
  for (const answer of [await ask(artifacts.getBySlug, { slug: 'shown' }), (await ask(artifacts.listForLanguage, {}))[0]]) {
    expect(JSON.stringify(answer)).not.toContain('Geheim');
    expect(answer).toMatchObject({ materials: ['Holz'], media: [], translations: [{ title: 'shown', description: '' }] });
  }
});

it('gives the editor everything, but only after a login', async () => {
  const slug = 'shown';
  expect(await ask(artifacts.getForEditing, { slug, session: '' })).toBe('LOGIN_REQUIRED');
  expect(await ask(exhibitions.getForEditing, { slug: 'open', session: 'made-up' })).toBe('LOGIN_REQUIRED');
  expect(await ask(artifacts.getForEditing, { slug, session })).toMatchObject({
    provenance: 'Geheim', media: [{ url: 'Geheim' }], translations: [{ artist: 'Geheim', description: 'Geheim', detailedContent: 'Geheim' }],
  });
  expect(await ask(artifacts.getForEditing, { slug: 'gone', session })).toBeNull();
});
