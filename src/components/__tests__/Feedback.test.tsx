import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { askToConfirm, notify } from '../../utils/feedback';
import { Feedback } from '../Feedback';

vi.mock('../../hooks/useLanguage', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
const Leave = () => { const navigate = useNavigate(); return <button onClick={() => navigate('/other')}>leave</button>; };
const open = () => render(<MemoryRouter useTransitions={false}><Leave /><Feedback /></MemoryRouter>);

it('shows a message until it is closed or another page opens', () => {
  open();
  act(() => notify('Not saved'));
  expect(screen.getByRole('alert')).toHaveTextContent('Not saved');
  fireEvent.click(screen.getByRole('button', { name: 'close' }));
  expect(screen.queryByRole('alert')).toBeNull();
  act(() => notify('Not saved'));
  fireEvent.click(screen.getByText('leave'));
  expect(screen.queryByRole('alert')).toBeNull();
});

it.each([
  ['confirms with the named action', () => fireEvent.click(screen.getByRole('button', { name: 'delete' })), true],
  ['declines with cancel', () => fireEvent.click(screen.getByRole('button', { name: 'cancel' })), false],
  ['declines with Escape', () => fireEvent.keyDown(document, { key: 'Escape' }), false],
] as const)('%s', async (_name, act_, expected) => {
  open();
  let answer!: Promise<boolean>;
  act(() => { answer = askToConfirm('Really?', 'delete'); });
  expect(screen.getByRole('alertdialog', { name: 'Really?' })).toHaveFocus();
  act(() => { act_(); });
  expect(await answer).toBe(expected);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

it('declines a question that is replaced by another one', async () => {
  open();
  let first!: Promise<boolean>;
  act(() => { first = askToConfirm('First?', 'delete'); });
  act(() => { void askToConfirm('Second?', 'delete'); });
  expect(await first).toBe(false);
  expect(screen.getByRole('alertdialog', { name: 'Second?' })).toBeVisible();
});
