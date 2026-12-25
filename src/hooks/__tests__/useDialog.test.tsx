import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { useDialog } from '../useDialog';

function Dialog({ name, onClose, children }: { name: string; onClose: () => void; children?: React.ReactNode }) {
  const ref = useDialog<HTMLDivElement>(true, onClose);
  return <div ref={ref} role="dialog" aria-label={name} tabIndex={-1}>
    <button>{name} first</button>{children}<button>{name} last</button>
  </div>;
}
function Page() {
  const [outer, setOuter] = useState(false);
  const [inner, setInner] = useState(false);
  return <>
    <button onClick={() => setOuter(true)}>open outer</button>
    {outer && <Dialog name="outer" onClose={() => setOuter(false)}><button onClick={() => setInner(true)}>open inner</button></Dialog>}
    {inner && <Dialog name="inner" onClose={() => setInner(false)} />}
  </>;
}

it('keeps Tab inside the overlay in both directions', async () => {
  const user = userEvent.setup();
  render(<Page />);
  await user.click(screen.getByText('open outer'));
  expect(screen.getByRole('dialog')).toHaveFocus();
  await user.tab({ shift: true });
  expect(screen.getByText('outer last')).toHaveFocus();
  await user.tab();
  expect(screen.getByText('outer first')).toHaveFocus();
});

it('closes one overlay per Escape and returns focus to what opened it', async () => {
  const user = userEvent.setup();
  render(<Page />);
  await user.click(screen.getByText('open outer'));
  await user.click(screen.getByText('open inner'));
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog', { name: 'inner' })).not.toBeInTheDocument();
  expect(screen.getByText('open inner')).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('open outer')).toHaveFocus();
});

it('lets Tab reach the controls inside a player and brings focus back when it leaves', async () => {
  const user = userEvent.setup();
  const { container } = render(<><Dialog name="video" onClose={() => {}} /><button>behind</button></>);
  const player = document.createElement('video');
  player.controls = true;
  player.tabIndex = 0;
  container.querySelector('[role="dialog"]')!.append(player);
  player.focus();
  // The browser moves between the player's own controls, so the hook must not cancel the key.
  expect(player.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))).toBe(true);
  expect(player).toHaveFocus();
  await user.tab();
  expect(screen.getByText('video first')).toHaveFocus();
});

it('closes only the topmost dialog when a control inside a player keeps Escape to itself', () => {
  const outer = vi.fn(); const inner = vi.fn();
  const { container } = render(<><Dialog name="article" onClose={outer} /><Dialog name="video" onClose={inner} /></>);
  const player = document.createElement('video');
  player.addEventListener('keydown', event => event.stopPropagation());
  container.querySelectorAll('[role="dialog"]')[1].append(player);
  player.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  expect(inner).toHaveBeenCalledOnce();
  expect(outer).not.toHaveBeenCalled();
});

it('skips controls that this screen size hides', async () => {
  const user = userEvent.setup();
  render(<Page />);
  await user.click(screen.getByText('open outer'));
  screen.getByText('outer last').style.display = 'none';
  await user.tab({ shift: true });
  expect(screen.getByText('open inner')).toHaveFocus();
  await user.tab();
  expect(screen.getByText('outer first')).toHaveFocus();
});
