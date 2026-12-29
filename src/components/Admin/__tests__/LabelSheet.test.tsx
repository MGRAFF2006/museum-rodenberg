import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LabelSheet } from '../LabelSheet';

const drawn = vi.hoisted(() => [] as string[]);
const town = vi.hoisted(() => ({ id: 'town', title: 'The town', isDraft: false }));
vi.mock('qrcode-generator', () => ({ default: () => ({
  addData: (text: string) => { drawn.push(text); }, make: () => {}, getModuleCount: () => 1, isDark: () => true,
}) }));
vi.mock('../../../hooks/useLanguage', () => ({ useLanguage: () => ({ currentLanguage: 'en', t: (key: string) => key }) }));
vi.mock('../../../hooks/useContentData', () => ({ useContentData: () => ({
  exhibitions: [town],
  artifacts: [{ id: 'hammer', title: 'Hammer', fallbackFields: ['title'] }, { id: 'map-1800', title: 'Town map' }],
}) }));
beforeEach(() => { town.isDraft = false; });
afterEach(() => { vi.unstubAllGlobals(); });

it('prints a label with the page address for everything that is chosen', () => {
  const print = vi.fn();
  vi.stubGlobal('print', print);
  render(<LabelSheet onBack={() => {}} />);
  const sheet = screen.getByRole('list', { name: 'printLabels' });
  expect(within(sheet).getAllByRole('listitem')).toHaveLength(3);
  expect(within(sheet).getByText('Hammer')).toHaveAttribute('lang', 'de');
  expect(new Set(drawn)).toEqual(new Set(['/exhibition/town', '/artifact/hammer', '/artifact/map-1800'].map(path => window.location.origin + path)));

  fireEvent.click(within(screen.getByRole('group', { name: 'artifacts' })).getByRole('button', { name: 'selectNone' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Town map' }));
  expect(within(sheet).getAllByRole('listitem').map(label => label.textContent)).toEqual(['The town', 'Town map']);
  fireEvent.click(screen.getByRole('button', { name: 'print (2)' }));
  expect(print).toHaveBeenCalledOnce();

  for (const button of screen.getAllByRole('button', { name: 'selectNone' })) fireEvent.click(button);
  expect(screen.getByRole('button', { name: 'print (0)' })).toBeDisabled();
});

it('marks drafts and prints them only when they are chosen', () => {
  town.isDraft = true;
  render(<LabelSheet onBack={() => {}} />);
  const sheet = screen.getByRole('list', { name: 'printLabels' });
  expect(within(sheet).queryByText('The town')).not.toBeInTheDocument();
  const draft = screen.getByRole('checkbox', { name: 'The town draft' });
  expect(draft).not.toBeChecked();
  fireEvent.click(draft);
  expect(within(sheet).getByText('The town')).toBeInTheDocument();
});
