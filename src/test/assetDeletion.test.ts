// @vitest-environment node
import express from 'express';
import type { Server } from 'node:http';
import { getFunctionName } from 'convex/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createAdminApi } from '../../server/admin-api.js';
import { deleteImage } from '../../server/api-handlers.js';

const { mutation } = vi.hoisted(() => ({ mutation: vi.fn() }));
vi.mock('convex/browser', () => ({ ConvexHttpClient: class { mutation = mutation; } }));
vi.mock('../../server/api-handlers.js', async load => ({ ...await load<object>(), deleteImage: vi.fn() }));

const asset = { assetId: 'karte', name: 'Karte', alt: 'Alte Karte', url: '/uploads/karte.jpg', type: 'image' };
const env = { ADMIN_PASSWORD: 'fixture-password', CONVEX_BACKEND_URL: 'http://127.0.0.1:1', CONVEX_WRITE_SECRET: 'fixture-credential' };
let server: Server;
let origin: string;

beforeEach(async () => {
  const app = express();
  app.use('/api', createAdminApi('/root', env));
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', () => resolve()); });
  origin = `http://127.0.0.1:${(server.address() as { port: number }).port}/api`;
});
afterEach(async () => { vi.resetAllMocks(); await new Promise<void>(resolve => server.close(() => resolve())); });

const post = (path: string, body: object, token?: string) => fetch(origin + path, {
  method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body),
});
async function removeAsset() {
  const { token } = await (await post('/login', { password: env.ADMIN_PASSWORD })).json();
  return post('/content-write', { operation: 'assets:remove', args: { assetId: 'karte' } }, token);
}
const calls = () => mutation.mock.calls.map(([reference, args]) => [getFunctionName(reference), args]);
const removal = ['assets:remove', { assetId: 'karte', serverSecret: 'fixture-credential' }];

it('deletes the file once its entry is removed', async () => {
  vi.mocked(deleteImage).mockReturnValue({ status: 200, body: { success: true } });
  mutation.mockResolvedValue({ _id: 'assets:1', _creationTime: 1, ...asset });
  expect((await removeAsset()).status).toBe(200);
  expect(calls()).toEqual([removal]);
  expect(deleteImage).toHaveBeenCalledExactlyOnceWith('/root', asset.url);
});

it.each([
  ['in use', Object.assign(new Error(), { data: { code: 'ASSET_IN_USE', usedBy: ['Stadt'] } }), 409],
  ['perhaps not removed', new Error('connection lost'), 502],
])('keeps the file of an entry that is %s', async (_case, error, status) => {
  mutation.mockRejectedValue(error);
  expect((await removeAsset()).status).toBe(status);
  expect(deleteImage).not.toHaveBeenCalled();
});

it.each([
  ['cannot be deleted', () => { throw new Error('Denied'); }],
  ['has a rejected path', () => ({ status: 400, body: { error: 'Invalid path' } })],
])('puts the entry back when the file %s', async (_case, result) => {
  mutation.mockResolvedValueOnce({ _id: 'assets:1', _creationTime: 1, ...asset });
  vi.mocked(deleteImage).mockImplementation(result);
  expect((await removeAsset()).status).toBe(502);
  expect(calls()).toEqual([removal, ['assets:save', { ...asset, onlyIfMissing: true, serverSecret: 'fixture-credential' }]]);
});

it('lets a second deletion wait until a failed one has put the entry back', async () => {
  let entry: object | null = asset;
  mutation.mockImplementation(async reference => {
    const removed = entry;
    entry = getFunctionName(reference) === 'assets:save' ? asset : null;
    return removed;
  });
  vi.mocked(deleteImage).mockReturnValue({ status: 400, body: { error: 'Invalid path' } });
  const responses = await Promise.all([removeAsset(), removeAsset()]);
  expect(responses.map(({ status }) => status)).toEqual([502, 502]);
  expect(calls().map(([name]) => name)).toEqual(['assets:remove', 'assets:save', 'assets:remove', 'assets:save']);
});

it('accepts that somebody else was faster', async () => {
  mutation.mockResolvedValue(null);
  expect((await removeAsset()).status).toBe(200);
  expect(deleteImage).not.toHaveBeenCalled();
});
