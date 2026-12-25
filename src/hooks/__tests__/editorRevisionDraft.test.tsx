import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ArtifactEditor } from '../../components/Admin/ArtifactEditor';
import { ExhibitionEditor } from '../../components/Admin/ExhibitionEditor';
import { convexArtifactToRaw, convexExhibitionToRaw } from '../../utils/convexConverters';

const mocks = vi.hoisted(() => ({ query: vi.fn(), fetch: vi.fn() }));
vi.mock('convex/react', () => ({ useQuery: mocks.query }));
vi.mock('../useContentData', () => ({ useContentData: () => ({ exhibitions: [], artifacts: [], refreshData: vi.fn() }) }));
vi.mock('../useLanguage', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
vi.mock('../useContentTranslation', () => ({ useContentTranslation: () => ({
  isTranslating: false, translationProgress: { current: 0, total: 0 }, translateFields: vi.fn(),
}) }));
vi.mock('../useAssets', () => ({ useAssets: () => ({ isLoading: false, resolveAsset: () => undefined }) }));
vi.mock('../../components/Admin/AssetSelector', () => ({ AssetSelector: () => null }));
vi.mock('../../components/Admin/VisualEditor', () => ({ VisualEditor: () => null }));

function fixture(revision?: number) {
  return { _id: 'object', slug: 'object', revision, qrCode: 'qr', image: '', isFeatured: false,
    artifactSlugs: [], enabledAttributes: [], media: [],
    translations: [{ language: 'de', title: 'Initial title', description: 'Story' }],
  };
}

beforeEach(() => {
  mocks.query.mockReturnValue(fixture(4));
  mocks.fetch.mockReset();
  vi.stubGlobal('fetch', mocks.fetch);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it.each([['artifact', ArtifactEditor], ['exhibition', ExhibitionEditor]] as const)(
  'keeps an edited %s draft and its original revision after a stale HTTP response', async (type, Editor) => {
    const onBack = vi.fn();
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const { rerender } = render(<Editor id="object" onBack={onBack} />);
    fireEvent.change(screen.getByDisplayValue('Initial title'), { target: { value: 'Unsaved curator draft' } });
    mocks.query.mockReturnValue(fixture(5));
    rerender(<Editor id="object" onBack={onBack} />);
    mocks.fetch.mockResolvedValue(new Response(JSON.stringify({ code: 'STALE_CONTENT' }), { status: 409 }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'save' })); });
    const request = JSON.parse(mocks.fetch.mock.calls[0][1].body);
    expect(request.operation).toBe(`${type}s:save`);
    expect(request.args.expectedRevision).toBe(4);
    expect(request.args.expectedDocumentId).toBe('object');
    expect(screen.getByDisplayValue('Unsaved curator draft')).toBeInTheDocument();
    expect(screen.getByText('contentChangedReload')).toBeInTheDocument();
    expect(alert).toHaveBeenCalledWith('contentChangedReload');
    expect(onBack).not.toHaveBeenCalled();
  },
);

it.each([['artifact', ArtifactEditor], ['exhibition', ExhibitionEditor]] as const)(
  'locks the %s form while it is being saved', async (_type, Editor) => {
    let answer: (response: Response) => void = () => {};
    mocks.fetch.mockReturnValue(new Promise(resolve => { answer = resolve; }));
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Editor id="object" onBack={vi.fn()} />);
    const title = screen.getByDisplayValue('Initial title');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'save' })); });
    expect(title.closest('[inert]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'back' })).toBeDisabled();
    await act(async () => { answer(new Response(null, { status: 502 })); });
    expect(title.closest('[inert]')).toBeNull();
    expect(screen.getByRole('button', { name: 'back' })).toBeEnabled();
  },
);

it.each([convexArtifactToRaw, convexExhibitionToRaw])('normalizes legacy converter revisions', convert => {
  expect(convert(fixture()).revision).toBe(0);
  expect(convert(fixture()).documentId).toBe('object');
  expect(convert(fixture(7)).revision).toBe(7);
});

it('submits no expected revision for a new draft', async () => {
  mocks.fetch.mockResolvedValue(new Response(JSON.stringify({ result: 'created' })));
  render(<ArtifactEditor id="new" onBack={vi.fn()} />);
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'save' })); });
  expect(JSON.parse(mocks.fetch.mock.calls[0][1].body).args).not.toHaveProperty('expectedRevision');
  expect(JSON.parse(mocks.fetch.mock.calls[0][1].body).args).not.toHaveProperty('expectedDocumentId');
});

it.each([['artifact', ArtifactEditor], ['exhibition', ExhibitionEditor]] as const)(
  'preserves the %s draft and identifies a QR conflict without requesting a stale reload', async (_type, Editor) => {
    const onBack = vi.fn();
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<Editor id="object" onBack={onBack} />);
    fireEvent.change(screen.getByDisplayValue('Initial title'), { target: { value: 'Unsaved QR draft' } });
    mocks.fetch.mockResolvedValue(new Response(JSON.stringify({ code: 'QR_CONFLICT' }), { status: 409 }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'save' })); });
    expect(screen.getByDisplayValue('Unsaved QR draft')).toBeInTheDocument();
    expect(screen.getByText('qrCodeAlreadyAssigned')).toBeInTheDocument();
    expect(screen.queryByText('contentChangedReload')).not.toBeInTheDocument();
    expect(alert).toHaveBeenCalledWith('qrCodeAlreadyAssigned');
    expect(onBack).not.toHaveBeenCalled();
  },
);


it.each([['artifact', ArtifactEditor], ['exhibition', ExhibitionEditor]] as const)(
  'lets the curator change or clear the QR code of an %s', async (_type, Editor) => {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<Editor id="object" onBack={vi.fn()} />);
    mocks.fetch.mockImplementation(async () => new Response(JSON.stringify({ code: 'QR_CONFLICT' }), { status: 409 }));
    let shown = 'qr';
    for (const code of ['other', '']) {
      fireEvent.change(screen.getByDisplayValue(shown), { target: { value: code } });
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'save' })); });
      expect(JSON.parse(mocks.fetch.mock.lastCall![1].body).args.qrCode).toBe(code);
      shown = code;
    }
  },
);

it.each([['artifact', ArtifactEditor], ['exhibition', ExhibitionEditor]] as const)(
  'preserves the route identity when saving a mixed-case %s', async (type, Editor) => {
    mocks.query.mockReturnValue({ ...fixture(4), slug: 'Object', _id: 'mixed-id' });
    mocks.fetch.mockResolvedValue(new Response(JSON.stringify({ result: 'mixed-id' })));
    render(<Editor id="Object" onBack={vi.fn()} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'save' })); });
    expect(JSON.parse(mocks.fetch.mock.calls[0][1].body)).toMatchObject({
      operation: `${type}s:save`,
      args: { slug: 'Object', expectedRevision: 4, expectedDocumentId: 'mixed-id' },
    });
  },
);
