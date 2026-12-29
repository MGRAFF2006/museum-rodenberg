import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { authFetch, clearToken, getToken, setLoginPrompt, setToken } from '../auth';

const fetchMock = vi.fn(async (_url: string, init: { headers: Headers }) =>
  new Response(null, { status: init.headers.get('Authorization') === 'Bearer valid' ? 200 : 401 }));
beforeEach(() => { vi.stubGlobal('fetch', fetchMock); setToken('expired'); });
afterEach(() => { setLoginPrompt(undefined); sessionStorage.clear(); vi.unstubAllGlobals(); fetchMock.mockClear(); });

it('continues every waiting request after one new login', async () => {
  const prompt = vi.fn(async () => { setToken('valid'); return true; });
  setLoginPrompt(prompt);
  const responses = await Promise.all([authFetch('/a', { method: 'POST', body: 'draft' }), authFetch('/b')]);
  expect(responses.map(response => response.status)).toEqual([200, 200]);
  expect(prompt).toHaveBeenCalledOnce();
  expect(fetchMock).toHaveBeenCalledWith('/a', expect.objectContaining({ method: 'POST', body: 'draft' }));
});

it('returns the rejection when nobody logs in, and asks again next time', async () => {
  const prompt = vi.fn(async () => false);
  setLoginPrompt(prompt);
  expect((await authFetch('/a')).status).toBe(401);
  expect(getToken()).toBeNull();
  expect((await authFetch('/a')).status).toBe(401);
  expect(prompt).toHaveBeenCalledTimes(2);
});

it('uses a session renewed in the meantime without asking', async () => {
  const prompt = vi.fn(async () => true);
  setLoginPrompt(prompt);
  fetchMock.mockImplementationOnce(async () => { setToken('valid'); return new Response(null, { status: 401 }); });
  expect((await authFetch('/a')).status).toBe(200);
  expect(getToken()).toBe('valid');
  expect(prompt).not.toHaveBeenCalled();
});

it('uses the new login when the browser has no space left to store it', () => {
  sessionStorage.setItem('admin-auth-token', 'old');
  vi.stubGlobal('sessionStorage', {
    getItem: () => 'old', setItem: () => { throw new DOMException('Full', 'QuotaExceededError'); }, removeItem: vi.fn(), clear: vi.fn(),
  });
  setToken('new');
  expect(getToken()).toBe('new');
  clearToken();
  expect(sessionStorage.removeItem).toHaveBeenCalledWith('admin-auth-token');
  vi.unstubAllGlobals();
});
