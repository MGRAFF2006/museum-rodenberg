import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { stripMarkdown } from '../utils/markdownUtils';

it('shows and speaks underlined words from older editor versions without their tags', () => {
  const source = 'Ein <u>wichtiges</u> Wort, `<u>Code</u>` und <b>fremdes</b> HTML';
  const { container } = render(<MarkdownRenderer content={source} />);
  expect(container.textContent).toBe('Ein wichtiges Wort, <u>Code</u> und <b>fremdes</b> HTML');
  expect(stripMarkdown(source)).toBe('Ein wichtiges Wort, <u>Code</u> und <b>fremdes</b> HTML');
});

it('opens a picture by keyboard, but leaves a linked picture to its link', () => {
  const onMediaClick = vi.fn();
  render(<MarkdownRenderer content={'![Wappen](/wappen.jpg)\n\n[![Karte](/karte.jpg)](https://example.com)'} onMediaClick={onMediaClick} />);
  fireEvent.click(screen.getByRole('button', { name: 'Wappen' }));
  expect(onMediaClick).toHaveBeenCalledExactlyOnceWith('image', '/wappen.jpg', 'Wappen');
  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(screen.getByRole('link').querySelector('img')).toHaveAttribute('alt', 'Karte');
});
