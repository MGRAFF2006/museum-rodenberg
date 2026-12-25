import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LANGUAGES } from '../../../utils/contentRecord';
import { setLoginPrompt, setToken } from '../../../utils/auth';
import { ItemEditor } from '../ItemEditor';

const mocks = vi.hoisted(() => ({ query: vi.fn(), save: vi.fn(), onBack: vi.fn() }));
vi.mock('convex/react', () => ({ useQuery: mocks.query }));
vi.mock('../../../hooks/useProtectedMutation', () => ({ useProtectedMutation: () => mocks.save, ContentConflictError: class extends Error {} }));
vi.mock('../../../hooks/useContentData', () => ({ useContentData: () => ({ exhibitions: [{ id: 'room', title: 'Room' }], artifacts: [] }) }));
vi.mock('../../../hooks/useLanguage', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
vi.mock('../../../hooks/useAssetValidation', () => ({ useAssetValidation: () => ({
  isValidating: false, validationErrors: [], setValidationErrors: vi.fn(), validateAssets: async () => true,
}) }));
vi.mock('../AssetSelector', () => ({ AssetSelector: ({ label, value, disabled }: { label: string; value: string; disabled?: boolean }) =>
  <input aria-label={label} value={value} readOnly disabled={disabled} /> }));
vi.mock('../VisualEditor', () => ({ VisualEditor: ({ content }: { content: string }) => <textarea readOnly value={content} /> }));
beforeEach(() => vi.clearAllMocks());

const record = (slug: string) => ({
  _id: slug, slug, qrCode: `qr-${slug}`, image: 'thumbnail', enabledAttributes: ['description', 'detailedContent', 'media'],
  translations: LANGUAGES.map(language => ({
    language, title: `${slug}-${language}`, description: `![Photo](content-${slug})`, detailedContent: `Details ${slug}-${language}`,
  })),
  media: [
    { mediaType: 'image', url: `content-${slug}`, sortOrder: 0 },
    { mediaType: 'image', url: `own-${slug}`, sortOrder: 1 },
    { mediaType: 'video', url: `video-${slug}`, title: 'Film', description: 'About the film', sortOrder: 2 },
  ],
});

describe.each(['artifact', 'exhibition'] as const)('%s editor', type => {
  const editor = (id: string) => <ItemEditor type={type} id={id} onBack={mocks.onBack} />;

  it('opens the form once all languages are there and saves them completely', async () => {
    mocks.query.mockReturnValue(undefined);
    const { rerender } = render(editor('first'));
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'back' }));
    expect(mocks.onBack).toHaveBeenCalled();

    mocks.query.mockReturnValue(record('first'));
    rerender(editor('first'));
    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByDisplayValue('first-en')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Details first-en')).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'save' })); });
    expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({
      slug: 'first', mediaItems: record('first').media.map(item => expect.objectContaining(item)),
      translations: LANGUAGES.map(language => expect.objectContaining({ language, title: `first-${language}`, detailedContent: `Details first-${language}` })),
    }));
  });

  it('starts over for another item', () => {
    mocks.query.mockReturnValue(record('first'));
    const { rerender } = render(editor('first'));
    fireEvent.change(screen.getByDisplayValue('first-de'), { target: { value: 'Draft' } });
    mocks.query.mockReturnValue(record('second'));
    rerender(editor('second'));
    expect(screen.getByDisplayValue('second-de')).toBeInTheDocument();
    rerender(editor('new'));
    expect(screen.getByRole('textbox', { name: 'title (de)' })).toHaveValue('');
  });

  it('asks for a login and keeps an open form when the session ends', async () => {
    const prompt = vi.fn(async () => false);
    setLoginPrompt(prompt);
    setToken('expired');
    mocks.query.mockReturnValue('LOGIN_REQUIRED');
    const { rerender } = render(editor('first'));
    expect(screen.getByRole('status')).toHaveTextContent('loginRequired');
    await act(async () => {});
    expect(prompt).toHaveBeenCalledOnce();

    mocks.query.mockReturnValue(record('first'));
    rerender(editor('first'));
    fireEvent.change(screen.getByDisplayValue('first-de'), { target: { value: 'Typed' } });
    for (const lost of ['LOGIN_REQUIRED', undefined, null]) {
      mocks.query.mockReturnValue(lost);
      rerender(editor('first'));
      expect(screen.getByDisplayValue('Typed')).toBeInTheDocument();
    }
    setLoginPrompt(undefined);
  });

  it('starts new items as drafts and leaves stored ones public', async () => {
    const visible = () => screen.getByRole('checkbox', { name: 'visibleToVisitors' });
    mocks.query.mockReturnValue(record('first'));
    const { rerender } = render(editor('first'));
    expect(visible()).toBeChecked();
    fireEvent.click(visible());
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'save' })); });
    expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ isDraft: true }));
    rerender(editor('new'));
    expect(visible()).not.toBeChecked();
  });

  it('says so when the item does not exist', () => {
    mocks.query.mockReturnValue(null);
    render(editor('first'));
    expect(screen.getByRole('status')).toHaveTextContent(`${type}NotFound`);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('locks media from a text except for its place in the list', () => {
    mocks.query.mockReturnValue(record('first'));
    render(editor('first'));
    expect(screen.getByRole('textbox', { name: 'image 1 (fromContent)' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'image 1: delete' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'image 2: delete' }));
    expect(screen.queryByDisplayValue('own-first')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'videos 1: title' }), { target: { value: 'New title' } });
    expect(screen.getByDisplayValue('New title')).toBeInTheDocument();
  });
});

it('only offers objects a QR code and an exhibition', () => {
  mocks.query.mockReturnValue(record('first'));
  const { unmount } = render(<ItemEditor type="artifact" id="first" onBack={mocks.onBack} />);
  expect(screen.getByRole('textbox', { name: 'qrCodeKey' })).toHaveValue('qr-first');
  expect(screen.getByRole('combobox', { name: 'exhibitions' })).toHaveTextContent('Room');
  unmount();
  render(<ItemEditor type="exhibition" id="first" onBack={mocks.onBack} />);
  expect(screen.queryByRole('textbox', { name: 'qrCodeKey' })).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});
