import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Admin } from '../Admin';
import { authFetch, getToken, setToken } from '../../../utils/auth';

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
vi.mock('../ExhibitionEditor', () => ({ ExhibitionEditor: () => null }));
vi.mock('../ArtifactEditor', () => ({
  ArtifactEditor: ({ onBack, onUnsavedChange }: { onBack: (saved?: boolean) => void; onUnsavedChange: (unsaved: boolean) => void }) => <>
    <input aria-label="draft" onChange={() => onUnsavedChange(true)} />
    <button onClick={() => onBack()}>back</button>
    <button onClick={() => onBack(true)}>saved</button>
  </>,
}));

const confirm = vi.fn();
beforeEach(() => { setToken('session'); vi.stubGlobal('confirm', confirm.mockReset().mockReturnValue(false)); });
afterEach(() => { sessionStorage.clear(); vi.unstubAllGlobals(); });

async function openEditor(edit: boolean) {
  const router = createMemoryRouter([{ path: '/admin', element: <Admin /> }, { path: '/', element: <p>home</p> }], { initialEntries: ['/', '/admin'] });
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByText('open'));
  if (edit) fireEvent.change(screen.getByLabelText('draft'), { target: { value: 'typed' } });
  return router;
}
const leavingPageWarns = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

it('leaves an untouched or saved editor without asking', async () => {
  const router = await openEditor(false);
  expect(leavingPageWarns()).toBe(false);
  fireEvent.click(screen.getByText('back'));
  fireEvent.click(screen.getByText('open'));
  fireEvent.change(screen.getByLabelText('draft'), { target: { value: 'typed' } });
  fireEvent.click(screen.getByText('saved'));
  expect(screen.getByText('open')).toBeInTheDocument();
  expect(confirm).not.toHaveBeenCalled();
  expect(router.state.location.pathname).toBe('/admin');
});

it('keeps a draft when the curator declines to leave by button, link, history or reload', async () => {
  const router = await openEditor(true);
  fireEvent.click(screen.getByText('back'));
  await act(async () => { await router.navigate('/'); });
  await act(async () => { await router.navigate(-1); });
  expect(confirm).toHaveBeenCalledTimes(3);
  expect(confirm).toHaveBeenCalledWith('discardChanges');
  expect(leavingPageWarns()).toBe(true);
  expect(screen.getByLabelText('draft')).toHaveValue('typed');

  confirm.mockReturnValue(true);
  await act(async () => { await router.navigate('/'); });
  expect(screen.getByText('home')).toBeInTheDocument();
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
    if (url === '/api/login') return new Response(JSON.stringify({ token: 'renewed' }));
    return new Response(null, { status: new Headers(init.headers).get('Authorization') === 'Bearer renewed' ? 200 : 401 });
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
  confirm.mockReturnValue(true);
  const router = await openEditor(true);
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 401 })));
  const first = authFetch('/api/content-write', { method: 'POST' });
  await screen.findByRole('dialog', { name: 'sessionExpired' });
  await act(async () => { await router.navigate('/'); });
  expect((await first).status).toBe(401);

  setToken('session');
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
  confirm.mockReturnValue(true);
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
  const request = authFetch('/api/content-write', { method: 'POST' });
  await screen.findByRole('dialog', { name: 'sessionExpired' });
  expect(screen.getByText('label sheet')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
  expect((await request).status).toBe(401);
});
