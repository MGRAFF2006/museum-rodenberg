import { useState } from 'react';
import { MediaViewer } from '../components/MediaViewer';
import type { RequiredMedia } from '../types';
import type { MediaSelection } from '../utils/mediaGallery';

/** A media dialog for the current page: `open` shows it, `viewer` is rendered where the page ends. */
export function useMediaViewer(media: RequiredMedia) {
  const [opened, setOpened] = useState<{ selection?: MediaSelection } | null>(null);
  return {
    open: (selection?: MediaSelection) => setOpened({ selection }),
    viewer: opened && <MediaViewer {...media} initialItem={opened.selection} onClose={() => setOpened(null)} />,
  };
}
