import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MobileMenu } from '../MobileMenu';

vi.mock('../../hooks/useLanguage', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
afterEach(() => vi.unstubAllGlobals());

it('closes when the page becomes wide enough to hide it', () => {
  const onClose = vi.fn();
  render(<MobileMenu isOpen onClose={onClose} onHomeClick={vi.fn()} exhibitions={[]} onExhibitionClick={vi.fn()} />);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  const resize = (width: number) => { vi.stubGlobal('innerWidth', width); act(() => { window.dispatchEvent(new Event('resize')); }); };
  resize(600);
  expect(onClose).not.toHaveBeenCalled();
  resize(920);
  expect(onClose).toHaveBeenCalledOnce();
});
