import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Admin } from '../Admin';
import { authFetch, getToken, setToken } from '../../../utils/auth';

const confirm = vi.hoisted(() => vi.fn());
vi.mock('../../../utils/feedback', () => ({ askToConfirm: confirm }));
vi.mock('../../../hooks/useLanguage', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
vi.mock('../AdminDashboard', () => ({
  AdminDashboard: ({ onEditArtifact, onLogout, onBusyChange, onPrintLabels }: {
    onEditArtifact: (id: string) => void; onLogout: () => void; onBusyChange: (busy: boolean) => void; onPrintLabels: () => void;
  }) => <>
    <button onClick={onPrintLabels}>labels</button>
    <button onClick={() => onEditArtifact('hammer')}>open</button>
    <button onClick={() => onBusyChange(true)}>translate</button>
    <button onClick={onLogout}>logout</button>
  </>,
}));
vi.mock('../LabelSheet', () => ({ LabelSheet: () => <p>label sheet</p> }));
vi.mock('../ItemEditor', () => ({
  ItemEditor: ({ onBack, onUnsavedChange }: { onBack: (saved?: boolean) => void; onUnsavedChange: (unsaved: boolean) => void }) => <>
    <input aria-label="draft" onChange={() => onUnsavedChange(true)} />
    <button onClick={() => onBack()}>back</button>
    <button onClick={() => onBack(true)}>saved</button>
  </>,
}));

const [session, renewed] = [1, 2].map(day => `${Date.now() + day * 24 * 60 * 60 * 1000}.mark.signature`);
beforeEach(() => { setToken(session); confirm.mockReset().mockResolvedValue(false); });
afterEach(() => { sessionStorage.clear(); vi.unstubAllGlobals(); });

async function openEditor(edit: boolean) {
  const router = createMemoryRouter([{ path: '/admin', element: <Admin /> }, { path: '/', element: <p>home</p> }], { initialEntries: ['/', '/admin'] });
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByText('open'));
  await screen.findByLabelText('draft');
  if (edit) fireEvent.change(screen.getByLabelText('draft'), { target: { value: 'typed' } });
  return router;
}
const leavingPageWarns = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

it('leaves an untouched or saved editor without asking', async () => {
  const router = await openEditor(false);
  expect(leavingPageWarns()).toBe(false);
  fireEvent.click(screen.getByText('back'));
  fireEvent.click(await screen.findByText('open'));
  fireEvent.change(await screen.findByLabelText('draft'), { target: { value: 'typed' } });
  fireEvent.click(screen.getByText('saved'));
  expect(await screen.findByText('open')).toBeInTheDocument();
  expect(confirm).not.toHaveBeenCalled();
  expect(router.state.location.pathname).toBe('/admin');
});

it('keeps a draft when the curator declines to leave by button, link, history or reload', async () => {
  const router = await openEditor(true);
  fireEvent.click(screen.getByText('back'));
  await act(async () => { await router.navigate('/'); });
  await act(async () => { await router.navigate(-1); });
  expect(confirm).toHaveBeenCalledTimes(3);
  expect(confirm).toHaveBeenCalledWith('discardChanges', 'discard');
  expect(leavingPageWarns()).toBe(true);
  expect(screen.getByLabelText('draft')).toHaveValue('typed');

  confirm.mockResolvedValue(true);
  await act(async () => { await router.navigate('/'); });
  expect(screen.getByText('home')).toBeInTheDocument();
});

it('counts only the answer to the latest question about leaving', async () => {
  const router = await openEditor(true);
  let answerFirst: (leave: boolean) => void = () => {};
  confirm.mockReturnValueOnce(new Promise(resolve => { answerFirst = resolve; }));
  await act(async () => { await router.navigate('/'); });
  confirm.mockReturnValueOnce(new Promise(() => {}));
  await act(async () => { await router.navigate(-1); });
  await act(async () => { answerFirst(true); });
  expect(screen.getByLabelText('draft')).toHaveValue('typed');
});

it('asks before a logout or another page stops a running bulk translation', async () => {
  const router = createMemoryRouter([{ path: '/admin', element: <Admin /> }, { path: '/', element: null }], { initialEntries: ['/admin'] });
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByText('translate'));
  fireEvent.click(screen.getByText('logout'));
  fireEvent.click(screen.getByText('open'));
  await act(async () => { await router.navigate('/'); });
  expect(confirm).toHaveBeenCalledTimes(3);
  expect(screen.getByText('logout')).toBeInTheDocument();
});

it('renews an expired session on top of the draft and continues the request', async () => {
  await openEditor(true);
  const fetch = vi.fn(async (url: string, init: { headers?: HeadersInit }) => {
    if (url === '/api/login') return new Response(JSON.stringify({ token: renewed }));
    return new Response(null, { status: new Headers(init.headers).get('Authorization') === `Bearer ${renewed}` ? 200 : 401 });
  });
  vi.stubGlobal('fetch', fetch);
  const request = authFetch('/api/content-write', { method: 'POST' });
  const dialog = await screen.findByRole('dialog', { name: 'sessionExpired' });
  expect(dialog).toHaveFocus();
  fireEvent.change(screen.getByLabelText('password'), { target: { value: 'secret' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'login' })); });
  expect((await request).status).toBe(200);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByLabelText('draft')).toHaveValue('typed');
});

it('asks for a login again after the page was left while the dialog was open', async () => {
  confirm.mockResolvedValue(true);
  const router = await openEditor(true);
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 401 })));
  const first = authFetch('/api/content-write', { method: 'POST' });
  await screen.findByRole('dialog', { name: 'sessionExpired' });
  await act(async () => { await router.navigate('/'); });
  expect((await first).status).toBe(401);

  setToken(session);
  await act(async () => { await router.navigate('/admin'); });
  const second = authFetch('/api/content-write', { method: 'POST' });
  fireEvent.click(await screen.findByRole('button', { name: 'cancel' }));
  expect((await second).status).toBe(401);
});

it('ignores the late answer to a cancelled login', async () => {
  await openEditor(true);
  let finishLogin: (response: Response) => void = () => {};
  vi.stubGlobal('fetch', vi.fn((url: string) => url === '/api/login'
    ? new Promise<Response>(resolve => { finishLogin = resolve; })
    : Promise.resolve(new Response(null, { status: 401 }))));
  const first = authFetch('/api/content-write', { method: 'POST' });
  fireEvent.change(await screen.findByLabelText('password'), { target: { value: 'secret' } });
  fireEvent.click(screen.getByRole('button', { name: 'login' }));
  fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
  expect((await first).status).toBe(401);

  const second = authFetch('/api/content-write', { method: 'POST' });
  await screen.findByRole('dialog', { name: 'sessionExpired' });
  await act(async () => { finishLogin(new Response(JSON.stringify({ token: 'late' }))); });
  expect(getToken()).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
  expect((await second).status).toBe(401);
});

it('opens no session when the login answers after the page was left', async () => {
  confirm.mockResolvedValue(true);
  const router = await openEditor(true);
  let finishLogin: (response: Response) => void = () => {};
  vi.stubGlobal('fetch', vi.fn((url: string) => url === '/api/login'
    ? new Promise<Response>(resolve => { finishLogin = resolve; })
    : Promise.resolve(new Response(null, { status: 401 }))));
  const request = authFetch('/api/content-write', { method: 'POST' });
  fireEvent.change(await screen.findByLabelText('password'), { target: { value: 'secret' } });
  fireEvent.click(screen.getByRole('button', { name: 'login' }));
  await act(async () => { await router.navigate('/'); });
  await act(async () => { finishLogin(new Response(JSON.stringify({ token: 'late' }))); });
  expect((await request).status).toBe(401);
  expect(getToken()).toBeNull();
});

it('asks for a login above the labels when a request from the dashboard fails late', async () => {
  const router = createMemoryRouter([{ path: '/admin', element: <Admin /> }], { initialEntries: ['/admin'] });
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByText('labels'));
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 401 })));
  await screen.findByText('label sheet');
  const request = authFetch('/api/content-write', { method: 'POST' });
  await screen.findByRole('dialog', { name: 'sessionExpired' });
  expect(screen.getByText('label sheet')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
  expect((await request).status).toBe(401);
});

it('asks for a login when the session has expired and when it expires during work', async () => {
  const expiringIn = (seconds: number) => `${Date.now() + seconds * 1000}.mark.signature`;
  setToken('session-of-an-older-version');
  await openEditor(true);
  expect(await screen.findByRole('dialog')).toBeInTheDocument();
  expect(screen.getByLabelText('draft')).toBeInTheDocument();
  vi.useFakeTimers();
  try {
    fireEvent.click(screen.getByText('cancel'));
    await act(async () => {});
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    act(() => setToken(expiringIn(60)));
    await act(async () => { vi.advanceTimersByTime(59_000); });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(2000); });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByText('cancel'));
    await act(async () => {});
    act(() => setToken(expiringIn(60)));
    vi.setSystemTime(Date.now() + 61_000); // Asleep: time passed, timers did not run.
    act(() => { window.dispatchEvent(new Event('focus')); });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  } finally { vi.useRealTimers(); }
});
