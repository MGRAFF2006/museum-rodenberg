import { renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Asset } from '../../types';
import { AssetInUseError } from '../useProtectedMutation';
import { useAssets } from '../useAssets';

const mocks = vi.hoisted(() => ({ steps: [] as string[], failing: new Set<string>(), uploaded: [] as unknown[], inUse: false }));
const step = async (name: string) => {
  mocks.steps.push(name);
  if (mocks.failing.has(name)) throw new Error(`${name} failed`);
};
vi.mock('convex/react', () => ({ useQuery: () => [] }));
vi.mock('convex/server', async load => ({ ...await load<object>(), getFunctionName: (name: unknown) => String(name) }));
vi.mock('../../../convex/_generated/api', () => ({ api: { assets: { list: 'list', save: 'save', remove: 'remove' } } }));
vi.mock('../useProtectedMutation', async load => ({
  ...await load<object>(),
  useProtectedMutation: (name: string) => async ({ assetId }: { assetId: string }) => {
    await step(`${name} ${assetId}`);
    if (mocks.inUse) throw new AssetInUseError(['Stadt']);
  },
}));
vi.mock('../../utils/auth', () => ({ authFetch: async (url: string, init: RequestInit) => {
  const name = `${init.method} ${url}`;
  mocks.steps.push(name);
  return new Response(JSON.stringify({ assets: mocks.uploaded }), { status: mocks.failing.has(name) ? 500 : 200 });
} }));

const asset = (id: string): Asset => ({ id, name: id, alt: id, url: `/uploads/${id}.jpg`, type: 'image' });
const file = (id: string) => `DELETE /api/delete-image?path=%2Fuploads%2F${id}.jpg`;
const hook = () => renderHook(() => useAssets()).result.current;
beforeEach(() => { mocks.steps.length = 0; mocks.failing.clear(); mocks.inUse = false; mocks.uploaded = [asset('a'), asset('b')]; });

it('keeps the entry and the file of an asset in use', async () => {
  mocks.inUse = true;
  await expect(hook().deleteAsset(asset('a'))).rejects.toBeInstanceOf(AssetInUseError);
  expect(mocks.steps).toEqual(['remove a']);
});

it.each([
  ['the answer to removing the entry got lost', 'remove a', ['remove a', 'save a']],
  ['the file could not be deleted', file('a'), ['remove a', file('a'), 'save a']],
])('puts the entry back when %s, so that it can be tried again', async (_case, failing, steps) => {
  mocks.failing.add(failing);
  await expect(hook().deleteAsset(asset('a'))).rejects.toThrow();
  expect(mocks.steps).toEqual(steps);
  mocks.failing.clear();
  mocks.steps.length = 0;
  await hook().deleteAsset(asset('a'));
  expect(mocks.steps).toEqual(['remove a', file('a')]);
});

it('registers uploads and deletes no file when a registration fails, because it may have been saved', async () => {
  expect(await hook().uploadAssets([new File(['x'], 'a.jpg')])).toHaveLength(2);
  expect(mocks.steps).toEqual(['POST /api/upload-media', 'save a', 'save b']);

  mocks.steps.length = 0;
  mocks.failing.add('save b');
  await expect(hook().uploadAssets([new File(['x'], 'a.jpg')])).rejects.toThrow();
  expect(mocks.steps).toEqual(['POST /api/upload-media', 'save a', 'save b']);
});

it('reports a rejected upload', async () => {
  mocks.failing.add('POST /api/upload-media');
  await expect(hook().uploadAssets([new File(['x'], 'a.jpg')])).rejects.toThrow('500');
  expect(mocks.steps).toEqual(['POST /api/upload-media']);
});
