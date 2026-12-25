import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import App from '../App';
import { MediaViewer } from '../components/MediaViewer';
import { MediaViewerPage } from '../components/MediaViewerPage';
import { DetailedContentModal } from '../components/DetailedContentModal';
import type { Artifact, Exhibition, RequiredMedia } from '../types';
import { getMediaGallery } from '../utils/mediaGallery';

let mobile = true;
let record: Artifact & Exhibition;
vi.mock('../hooks/useLanguage', () => ({ useLanguage: () => ({ currentLanguage: 'de', t: (key: string) => key }) }));
vi.mock('../hooks/useIsMobile', () => ({ useIsMobile: () => mobile }));
vi.mock('../hooks/useContentData', () => ({ useContentData: () => ({
  exhibitions: [record], artifacts: [record], featuredExhibitionId: record.id, resolveAsset: () => undefined,
  getExhibitionById: (id: string) => id === record.id ? record : undefined,
  getArtifactById: (id: string) => id === record.id ? record : undefined,
  getArtifactsByExhibition: () => [], findByQRCode: () => ({ type: null, item: null }),
}) }));
vi.mock('convex/react', () => ({ useQuery: (_query: unknown, args: unknown) => args === 'skip' ? undefined : {
  _id: 'record', slug: record.id, qrCode: record.qrCode, image: record.image,
  translations: [{ language: 'de', title: record.title, description: record.description,
    detailedContent: record.detailedContent?.de }],
  media: [
    ...(record.media?.images ?? []).map((url, sortOrder) => ({ mediaType: 'image', url, sortOrder })),
    ...(record.media?.videos ?? []).map(item => ({ ...item, mediaType: 'video', sortOrder: 0 })),
    ...(record.media?.audio ?? []).map(item => ({ ...item, mediaType: 'audio', sortOrder: 0 })),
  ], enabledAttributes: record.enabledAttributes,
} }));
vi.mock('../components/Header', () => ({ Header: () => null }));
vi.mock('../components/MobileMenu', () => ({ MobileMenu: () => null }));
vi.mock('../components/AccessibilityPanel', () => ({ AccessibilityPanel: () => null }));
vi.mock('../components/TextToSpeechButton', () => ({ TextToSpeechButton: () => null }));

const blank: RequiredMedia = { images: [], videos: [], audio: [] };
const item = (url: string) => ({ url, title: 'Media item', description: '' });
function gallery(mode: 'modal' | 'page', media: RequiredMedia, url?: string, tab?: 'images' | 'videos' | 'audio') {
  return mode === 'page'
    ? <MediaViewerPage {...media} onBack={() => {}} initialTab={tab} initialUrl={url} />
    : <MediaViewer {...media} isOpen onClose={() => {}} initialItem={url ? { type: tab === 'videos' ? 'video' : tab === 'audio' ? 'audio' : 'image', url } : undefined} />;
}
function Location({ next }: { next?: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  return <><output data-testid="location">{location.pathname + location.search}</output>{next && <button onClick={() => navigate(next)}>Next entity</button>}</>;
}
function page(path: string, next?: string) {
  return <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><App /><Location next={next} /></MemoryRouter>;
}

beforeEach(() => {
  mobile = true;
  record = { id: 'object', qrCode: 'OBJECT', title: 'Object title', description: 'Description', image: '/hero.jpg', media: { images: ['/first.jpg', '/second.jpg'], videos: [], audio: [] } };
  Object.defineProperty(Element.prototype, 'scrollIntoView', { value: vi.fn(), configurable: true });
});

describe.each(['modal', 'page'] as const)('%s media selection', (mode) => {
  it.each(['video', 'audio'] as const)('opens the first populated tab for %s-only galleries', (type) => {
    const view = render(gallery(mode, { ...blank, [type === 'video' ? 'videos' : 'audio']: [item(`/only.${type === 'video' ? 'webm' : 'mp3'}`)] }));
    expect(view.container.querySelector(type)).toBeInTheDocument();
    expect(view.container.querySelector('img')).not.toBeInTheDocument();
  });

  it('keeps the selected image after reorder and chooses the first remaining image after removal', () => {
    const view = render(gallery(mode, { ...blank, images: ['/first.jpg', '/second.jpg'] }));
    fireEvent.click(screen.getByRole('button', { name: 'image 2' }));
    expect(view.container.querySelector('img')).toHaveAttribute('src', '/second.jpg');
    view.rerender(gallery(mode, { ...blank, images: ['/second.jpg', '/first.jpg'] }));
    expect(view.container.querySelector('img')).toHaveAttribute('src', '/second.jpg');
    view.rerender(gallery(mode, { ...blank, images: ['/remaining.jpg'] }));
    expect(view.container.querySelector('img')).toHaveAttribute('src', '/remaining.jpg');
  });

  it('responds to changed selection props and falls back when a tab disappears', () => {
    const media = { images: ['/first.jpg', '/second.jpg'], videos: [], audio: [item('/sound.mp3')] };
    const view = render(gallery(mode, media, '/second.jpg', 'images'));
    expect(view.container.querySelector('img')).toHaveAttribute('src', '/second.jpg');
    view.rerender(gallery(mode, media, '/sound.mp3', 'audio'));
    expect(view.container.querySelector('audio')).toHaveAttribute('src', '/sound.mp3');
    view.rerender(gallery(mode, { ...blank, images: ['/only.jpg'] }));
    expect(view.container.querySelector('img')).toHaveAttribute('src', '/only.jpg');
  });

});

it('opens a picture clicked in a text without modifying the published gallery', () => {
  const media = { ...blank, images: ['/gallery.jpg'] };
  const view = render(gallery('modal', media, '/description.jpg', 'images'));
  expect(view.container.querySelector('img')).toHaveAttribute('src', '/description.jpg');
  expect(media.images).toEqual(['/gallery.jpg']);
});

it('ignores a linked picture that is not in the gallery', () => {
  const view = render(gallery('page', { ...blank, images: ['/gallery.jpg'] }, '/hidden.jpg', 'images'));
  expect([...view.container.querySelectorAll('img')].map(image => image.getAttribute('src'))).toEqual(['/gallery.jpg']);
});

it.each([null, 'invalid', 'videos'])('falls back to available images for tab=%s', (tab) => {
  const view = render(<MediaViewerPage {...blank} images={['/first.jpg']} onBack={() => {}} initialTab={tab} />);
  expect(view.container.querySelector('img')).toHaveAttribute('src', '/first.jpg');
});

describe.each(['artifact', 'exhibition'] as const)('%s media routes', (type) => {
  it('opens the gallery with no tab query instead of an empty page', async () => {
    render(page(`/${type}/object/media`));
    expect(await screen.findByAltText('image 1')).toHaveAttribute('src', '/first.jpg');
  });

  it('preserves the clicked mobile gallery image in route parameters', async () => {
    render(page(`/${type}/object`));
    fireEvent.click(await screen.findByRole('button', { name: 'image 2' }));
    expect(await screen.findByAltText('image 2')).toHaveAttribute('src', '/second.jpg');
    const query = new URLSearchParams(screen.getByTestId('location').textContent!.split('?')[1]);
    expect(query.get('tab')).toBe('images');
    expect(query.get('url')).toBe('/second.jpg');
  });

  it.each([true, false])('opens description-only Markdown images (mobile=%s)', async (isMobile) => {
    mobile = isMobile;
    const url = '/description.jpg?size=large&view=1';
    record.description = `![Description picture](${url})`;
    delete record.media;
    render(page(`/${type}/object`));
    fireEvent.click(await screen.findByAltText('Description picture'));
    expect(await screen.findByAltText('image 1')).toHaveAttribute('src', url);
    if (isMobile) {
      const query = new URLSearchParams(screen.getByTestId('location').textContent!.split('?')[1]);
      expect(query.get('url')).toBe(url);
    }
  });

  it('selects a remaining image when reactive gallery data removes the old selection', async () => {
    const view = render(page(`/${type}/object/media`));
    fireEvent.click(await screen.findByRole('button', { name: 'image 2' }));
    record = { ...record, media: { images: ['/replacement.jpg'] } };
    view.rerender(page(`/${type}/object/media`));
    expect(await screen.findByAltText('image 1')).toHaveAttribute('src', '/replacement.jpg');
  });

  it('resets the active tab when navigating to another entity', async () => {
    record.media = { ...record.media, audio: [item('/sound.mp3')] };
    render(page(`/${type}/object/media`, `/${type}/other/media`));
    fireEvent.click(await screen.findByRole('button', { name: 'audio (1)' }));
    expect(document.querySelector('audio')).toBeInTheDocument();
    record = { ...record, id: 'other', media: { images: ['/other.jpg'], audio: [item('/other.mp3')] } };
    fireEvent.click(screen.getByRole('button', { name: 'Next entity' }));
    expect(await screen.findByAltText('image 1')).toHaveAttribute('src', '/other.jpg');
    expect(document.querySelector('audio')).not.toBeInTheDocument();
  });
});

it('opens Markdown-only media inside desktop detailed content', () => {
  render(<DetailedContentModal language="de" isOpen onClose={() => {}} title="Details" content="![Detail image](/detail-only.jpg)" />);
  fireEvent.click(screen.getByAltText('Detail image'));
  expect(screen.getByAltText('image 1')).toHaveAttribute('src', '/detail-only.jpg');
});

it.each(['artifact', 'exhibition'] as const)('enumerates all article-only media on the %s route without a selection query', async type => {
  delete record.media;
  record.description = '![Description picture](/description.jpg)';
  record.detailedContent = { de: '![Article picture](/article.jpg)' };
  render(page(`/${type}/object/media`));
  expect(await screen.findByAltText('image 1')).toHaveAttribute('src', '/description.jpg');
  fireEvent.click(screen.getByRole('button', { name: 'image 2' }));
  expect(screen.getByAltText('image 2')).toHaveAttribute('src', '/article.jpg');
});
it('excludes hidden attribute media from the route gallery', async () => {
  record.enabledAttributes = ['title', 'media'];
  record.description = '![Hidden picture](/hidden.jpg)';
  record.detailedContent = { de: '![Hidden article](/hidden-article.jpg)' };
  render(page('/artifact/object/media'));
  await screen.findByAltText('image 1');
  expect(screen.queryByRole('button', { name: 'image 3' })).not.toBeInTheDocument();
});
it('does not show hidden media through a saved link', async () => {
  record.enabledAttributes = ['title'];
  record.description = '![Hidden picture](/hidden.jpg)';
  render(page('/artifact/object/media?tab=images&url=%2Fhidden.jpg'));
  expect(await screen.findByRole('heading', { name: 'mediaNotFound' })).toBeInTheDocument();
  expect(document.querySelector('img')).toBeNull();
});
it('shows all article images in the desktop detailed gallery before selecting an individual embed', () => {
  render(<DetailedContentModal language="de" isOpen onClose={() => {}} title="Details" content="![First](/first.jpg) ![Second](/second.jpg)" />);
  fireEvent.click(screen.getAllByRole('button', { name: 'media' })[0]);
  expect(screen.getByRole('button', { name: 'image 2' }).querySelector('img')).toHaveAttribute('src', '/second.jpg');
});

it('opens the tapped picture under the address the text shows it with', async () => {
  const files = ['/a%2Füber.png', '/a%252Füber.png', '/a/über.png', '/drei [a] 100%.png'];
  record.description = files.map(file => `![${file}](<${file}>)`).join('\n\n');
  // The editor also copies pictures of a text into the media list.
  record.media = { images: files, videos: [], audio: [] };
  for (const file of files) {
    const view = render(page('/artifact/object'));
    const picture = await screen.findByAltText(file);
    const src = picture.getAttribute('src');
    fireEvent.click(picture);
    expect(await screen.findByRole('heading', { name: 'media', level: 1 })).toBeInTheDocument();
    expect(document.querySelector('img')).toHaveAttribute('src', src);
    expect(screen.getAllByRole('button', { name: /^image \d/ })).toHaveLength(files.length);
    view.unmount();
  }
});

it('returns the focus to the picture that opened the viewer', () => {
  render(<DetailedContentModal language="de" isOpen onClose={() => {}} title="Details" content="![First](/first.jpg) ![Second](/über.jpg)" />);
  const picture = screen.getByRole('button', { name: 'Second' });
  picture.focus();
  fireEvent.click(picture);
  expect(screen.getAllByRole('dialog')).toHaveLength(2);
  expect(screen.getAllByRole('button', { name: /^image \d/ })).toHaveLength(2);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  expect(picture).toHaveFocus();
});

it('requests media under the address the curator wrote', () => {
  const item = (url: string) => ({ url, title: 'Title', description: 'About' });
  const media = { images: ['/fixture[front].png', '/drei [a].png'], videos: [item('/film[1].mp4')], audio: [item('/ton[1].mp3')] };
  expect(getMediaGallery(media, '![Drei](</drei [a].png>)\n\n![Neu](</neu [b].png>)')).toEqual({ ...media, images: [...media.images, '/neu [b].png'] });
});
