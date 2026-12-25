import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Asset } from '../../types';
import { useAssets } from '../useAssets';

const mocks = vi.hoisted(() => ({ steps: [] as string[], failing: new Set<string>(), uploaded: [] as unknown[], usedBy: [] as string[], entries: [] as Array<{ assetId: string }> }));
const step = async (name: string) => {
  mocks.steps.push(name);
  if (mocks.failing.has(name)) throw new Error(`${name} failed`);
};
vi.mock('convex/react', () => ({
  useQuery: () => [],
  useConvex: () => ({ query: async (name: string, args?: { assetId: string }) => {
    await step(args ? `${name} ${args.assetId}` : name);
    return args ? mocks.usedBy : mocks.entries;
  } }),
}));
vi.mock('convex/server', async load => ({ ...await load<object>(), getFunctionName: (name: unknown) => String(name) }));
vi.mock('../../../convex/_generated/api', () => ({ api: { assets: { list: 'list', save: 'save', remove: 'remove', usedBy: 'usedBy' } } }));
vi.mock('../useProtectedMutation', async load => ({
  ...await load<object>(),
  useProtectedMutation: (name: string) => ({ assetId }: { assetId: string }) => step(`${name} ${assetId}`),
}));
vi.mock('../../utils/auth', () => ({ authFetch: async (url: string, init: RequestInit) => {
  const name = `${init.method} ${url}`;
  mocks.steps.push(name);
  return new Response(JSON.stringify({ assets: mocks.uploaded }), { status: mocks.failing.has(name) ? 500 : 200 });
} }));

const asset = (id: string): Asset => ({ id, name: id, alt: id, url: `/uploads/${id}.jpg`, type: 'image' });
const file = (id: string) => `DELETE /api/delete-image?path=%2Fuploads%2F${id}.jpg`;
const hook = () => renderHook(() => useAssets()).result.current;
beforeEach(() => { mocks.steps.length = 0; mocks.failing.clear(); mocks.usedBy = []; mocks.entries = []; mocks.uploaded = [asset('a'), asset('b')]; });

it('deletes nothing while the asset is in use or its use is unknown', async () => {
  mocks.usedBy = ['Stadt'];
  await expect(hook().deleteAsset(asset('a'))).rejects.toMatchObject({ usedBy: ['Stadt'] });
  mocks.failing.add('usedBy a');
  await expect(hook().deleteAsset(asset('a'))).rejects.toThrow();
  expect(mocks.steps).toEqual(['usedBy a', 'usedBy a']);
});

it('removes the library entry last, so that a failed deletion can be tried again', async () => {
  mocks.failing.add(file('a'));
  await expect(hook().deleteAsset(asset('a'))).rejects.toThrow();
  mocks.failing.clear();
  await hook().deleteAsset(asset('a'));
  expect(mocks.steps).toEqual(['usedBy a', file('a'), 'usedBy a', file('a'), 'remove a']);
});

it('registers uploads and removes files that could not be registered', async () => {
  expect(await hook().uploadAssets([new File(['x'], 'a.jpg')])).toHaveLength(2);
  expect(mocks.steps).toEqual(['POST /api/upload-media', 'save a', 'save b']);

  mocks.steps.length = 0;
  mocks.failing.add('save b');
  await expect(hook().uploadAssets([new File(['x'], 'a.jpg')])).rejects.toThrow();
  await waitFor(() => expect(mocks.steps).toEqual(['POST /api/upload-media', 'save a', 'save b', 'list', file('b')]));
});

it('keeps an uploaded file when its entry exists although the answer got lost', async () => {
  mocks.failing.add('save a');
  mocks.entries = [{ assetId: 'a' }];
  await expect(hook().uploadAssets([new File(['x'], 'a.jpg')])).rejects.toThrow();
  await waitFor(() => expect(mocks.steps).toEqual(['POST /api/upload-media', 'save a', 'list', file('b')]));
});

it('reports a rejected upload', async () => {
  mocks.failing.add('POST /api/upload-media');
  await expect(hook().uploadAssets([new File(['x'], 'a.jpg')])).rejects.toThrow('500');
  expect(mocks.steps).toEqual(['POST /api/upload-media']);
});
