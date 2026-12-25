import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { shrinkImage } from '../shrinkImage';

const original = (type = 'image/jpeg') => new File(['x'.repeat(1000)], 'Foto.jpg', { type });
const drawImage = vi.fn();
let canvas: HTMLCanvasElement;
let written: Blob | null;

beforeEach(() => {
  written = new Blob(['small'], { type: 'image/jpeg' });
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 3000, height: 6000, close: vi.fn() })));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    canvas = this; // eslint-disable-line @typescript-eslint/no-this-alias
    return { drawImage } as never;
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(done => done(written));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('makes a large picture smaller and keeps its name, type and proportions', async () => {
  const result = await shrinkImage(original());
  expect([result.name, result.type, result.size]).toEqual(['Foto.jpg', 'image/jpeg', 5]);
  expect([canvas.width, canvas.height]).toEqual([1200, 2400]);
});

it.each([
  ['is small enough', () => vi.stubGlobal('createImageBitmap', async () => ({ width: 2400, height: 100 }))],
  ['cannot be read', () => vi.stubGlobal('createImageBitmap', async () => { throw new Error('damaged'); })],
  ['cannot be written in its format', () => { written = new Blob(['s'], { type: 'image/png' }); }],
  ['would become larger', () => { written = new Blob(['x'.repeat(2000)], { type: 'image/jpeg' }); }],
])('uploads the original when the picture %s', async (_reason, arrange) => {
  arrange();
  const file = original();
  expect(await shrinkImage(file)).toBe(file);
});

it.each(['audio/mpeg', 'image/gif', ''])('leaves %s files alone', async type => {
  const file = original(type);
  expect(await shrinkImage(file)).toBe(file);
  expect(createImageBitmap).not.toHaveBeenCalled();
});
