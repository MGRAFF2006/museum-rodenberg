import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { getFunctionName } from 'convex/server';
import { useQuery } from 'convex/react';
import App from '../App';
import { ContentProvider } from '../contexts/ContentContext';
import { setBilingual } from '../components/BilingualText';
import { setShortlist } from '../utils/shortlist';

vi.mock('convex/react', () => ({ useQuery: vi.fn() }));
vi.mock('../hooks/useLanguage', () => ({
  useLanguage: () => ({ currentLanguage: 'en', t: (key: string) => key, changeLanguage: () => {} }),
}));
vi.mock('../components/AccessibilityPanel', () => ({ AccessibilityPanel: () => null }));
vi.mock('../components/TextToSpeechButton', () => ({ TextToSpeechButton: () => null }));

const record = (slug: string, title: string, tags: string[], enabledAttributes = ['tags', 'description']) => ({
  _id: slug, slug, qrCode: slug, image: '', isFeatured: false, artifactSlugs: [], enabledAttributes, tags, media: [],
  translations: [
    { language: 'de', title: `${title} (de)`, description: 'Deutscher Text ![Bild](/bild.jpg)' },
    { language: 'en', title, description: slug === 'loom' ? '' : 'English text ![Picture](/bild.jpg)' },
  ],
});
const exhibitions = [record('coal', 'Coal', ['Bergbau', 'Region'])];
const artifacts = [
  record('lamp', 'Lamp', ['Bergbau', 'Licht']),
  record('cap', 'Cap', ['Bergbau', 'Region'], ['description']),
  record('loom', 'Loom', ['Textil']),
];

const Address = () => { const { pathname, search } = useLocation(); return <output data-testid="address">{pathname + search}</output>; };
const open = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <ContentProvider><App /><Address /></ContentProvider>
  </MemoryRouter>
);
const answer = (button: string) => act(async () => {
  fireEvent.click(within(screen.getByRole('alertdialog', { name: 'clearShortlistConfirm' })).getByRole('button', { name: button }));
});
const address = () => screen.getByTestId('address').textContent;
const cards = () => ['Coal', 'Lamp', 'Cap', 'Loom'].filter(title => screen.queryByRole('heading', { name: title }));

beforeEach(() => {
  setShortlist([]);
  setBilingual(false);
  vi.mocked(useQuery).mockImplementation((query, args = undefined) => {
    if (args === 'skip') return undefined;
    const name = getFunctionName(query);
    const list = name.startsWith('exhibitions:') ? exhibitions : artifacts;
    if (name.endsWith(':getBySlug')) return list.find(({ slug }) => slug === (args as { slug: string }).slug) ?? null;
    if (name.endsWith(':listForLanguage')) return list;
    if (name === 'assets:list') return [];
    if (name === 'exhibitions:getFeatured') return 'coal';
    if (name === 'search:inLongTexts') {
      const { query } = args as unknown as { query: string };
      return { exhibitions: [], artifacts: query === 'weber' ? ['loom'] : [] };
    }
    throw new Error(`Unexpected query: ${name}`);
  });
});

describe('themes', () => {
  it('leads from a tag to everything that visibly has it', async () => {
    open('/artifact/lamp');
    fireEvent.click(await screen.findByRole('link', { name: 'Bergbau' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'themes: Bergbau (2)' })).toBeVisible();
    expect(cards()).toEqual(['Coal', 'Lamp']); // The curator switched off the tags of the cap.
  });

  it('offers only themes that connect entries', async () => {
    open('/');
    expect(await screen.findByRole('link', { name: 'Bergbau' })).toBeVisible();
    for (const name of ['Region', 'Licht', 'Textil']) expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
  });

  it('starts a normal search from a theme page', async () => {
    open('/search?theme=Bergbau');
    await screen.findByRole('heading', { level: 1, name: /Bergbau/ });
    fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: 'Loom' } });
    expect(address()).toBe('/search?q=Loom');
  });
});

describe('remembered objects', () => {
  it('keeps objects on this device and shows them in the order they were added', async () => {
    setShortlist(['loom']);
    open('/artifact/lamp');
    const button = await screen.findByRole('button', { name: 'remember' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(JSON.parse(localStorage.getItem('museum-shortlist')!)).toEqual(['loom', 'lamp']);
    fireEvent.click(screen.getByRole('button', { name: 'shortlist (2)' }));
    await screen.findByRole('heading', { level: 1, name: 'shortlist' });
    expect(screen.getAllByRole('heading', { level: 3 }).map(({ textContent }) => textContent)).toEqual(['Loom', 'Lamp']);
  });

  it('shows a shared list without touching the own one until it is adopted', async () => {
    setShortlist(['loom']);
    open('/shortlist?ids=lamp+gone+lamp+%3Cb%3E');
    await screen.findByRole('heading', { level: 1, name: 'sharedShortlist' });
    expect(cards()).toEqual(['Lamp']);
    expect(JSON.parse(localStorage.getItem('museum-shortlist')!)).toEqual(['loom']);
    fireEvent.click(screen.getByRole('button', { name: 'adoptShortlist' }));
    await screen.findByRole('heading', { level: 1, name: 'shortlist' });
    expect(cards()).toEqual(['Lamp', 'Loom']);
  });

  it('can clear a list whose objects are no longer in the collection', async () => {
    setShortlist(['gone']);
    open('/shortlist');
    expect(await screen.findByText('shortlistEmpty')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'clearShortlist' }));
    await answer('clearShortlist');
    expect(screen.queryByRole('button', { name: 'clearShortlist' })).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('museum-shortlist')!)).toEqual([]);
  });

  it('clears the list only after a confirmation', async () => {
    setShortlist(['lamp']);
    open('/shortlist');
    const clear = await screen.findByRole('button', { name: 'clearShortlist' });
    fireEvent.click(clear);
    await answer('cancel');
    expect(cards()).toEqual(['Lamp']);
    fireEvent.click(clear);
    await answer('clearShortlist');
    expect(screen.getByText('shortlistEmpty')).toBeVisible();
  });
});

it('finds an object by a word that only its long text contains', async () => {
  open('/search?q=Weber');
  expect(await screen.findByRole('heading', { level: 3, name: 'Loom' })).toBeVisible();
});

describe('bilingual reading', () => {
  it('puts the German original beside a translation, without repeating pictures', async () => {
    open('/artifact/lamp');
    const toggle = await screen.findByRole('button', { name: 'showGerman' });
    expect(screen.queryByText(/Deutscher Text/)).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(screen.getByText(/English text/).closest('[lang]')).toHaveAttribute('lang', 'en');
    expect(screen.getByText(/Deutscher Text/).closest('[lang]')).toHaveAttribute('lang', 'de');
    expect(screen.getAllByRole('img', { name: 'Picture' })).toHaveLength(1);
    expect(screen.queryByRole('img', { name: 'Bild' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'showGerman' }));
    expect(screen.queryByText(/Deutscher Text/)).not.toBeInTheDocument();
  });

  it('is not offered for a text that is German anyway', async () => {
    open('/artifact/loom');
    expect(await screen.findByText(/Deutscher Text/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'showGerman' })).not.toBeInTheDocument();
  });
});

describe('sharing', () => {
  it('copies a link in the language being read where the device cannot share', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
    open('/artifact/lamp');
    const button = await screen.findByRole('button', { name: 'share' });
    await act(async () => { fireEvent.click(button); });
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/artifact/lamp?lang=en`);
    expect(button).toHaveTextContent('linkCopied');
    vi.unstubAllGlobals();
  });
});
