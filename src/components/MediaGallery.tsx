import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Music, Video } from 'lucide-react';
import { useImageLabel } from '../hooks/useImageLabel';
import { useLanguage } from '../hooks/useLanguage';
import type { MediaItem, RequiredMedia } from '../types';
import { availableMediaTab, type MediaTab } from '../utils/mediaGallery';
import { AudioPlayer } from './AudioPlayer';

const TABS = [['images', ImageIcon], ['videos', Video], ['audio', Music]] as const;

interface MediaGalleryProps {
  media: RequiredMedia;
  initialTab?: MediaTab;
  /** Address of the item that is shown first. */
  openedUrl?: string;
}

/** Pictures, films and recordings of an item, for the dialog and the page around it. */
export function MediaGallery({ media, initialTab = 'images', openedUrl }: MediaGalleryProps) {
  const { t } = useLanguage();
  const imageLabel = useImageLabel();
  const [preferredTab, setPreferredTab] = useState(initialTab);
  const [selectedUrl, setSelectedUrl] = useState(openedUrl);
  const openedItem = useRef<HTMLDivElement>(null);
  const activeTab = availableMediaTab(preferredTab, media);
  const selectedImage = Math.max(0, media.images.indexOf(selectedUrl ?? ''));

  useEffect(() => {
    setPreferredTab(initialTab);
    setSelectedUrl(openedUrl);
  }, [initialTab, openedUrl]);

  useEffect(() => {
    openedItem.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [openedUrl, activeTab]);

  const recordings = (items: MediaItem[], player: (item: MediaItem) => React.ReactNode) => (
    <div className="space-y-6">
      {items.map((item, index) => (
        <div
          key={index}
          ref={item.url === openedUrl ? openedItem : undefined}
          className={`bg-white rounded-xl p-4 md:p-6 border border-neutral-200 ${item.url === openedUrl ? 'ring-2 ring-primary-500' : ''}`}
        >
          <h3 className="font-bold text-neutral-900 mb-2 text-lg">{item.title}</h3>
          {item.description && <p className="text-neutral-600 text-sm mb-4 leading-relaxed">{item.description}</p>}
          {player(item)}
        </div>
      ))}
    </div>
  );

  return (
    <>
      <div className="flex flex-wrap gap-1 mb-6">
        {TABS.filter(([tab]) => media[tab].length > 0).map(([tab, Icon]) => (
          <button
            key={tab}
            onClick={() => setPreferredTab(tab)}
            aria-pressed={activeTab === tab}
            className={`flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === tab ? 'bg-primary-100 text-primary-800' : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
            }`}
          >
            <Icon className="h-4 w-4 mr-2" />
            {t(tab)} ({media[tab].length})
          </button>
        ))}
      </div>

      {activeTab === 'images' && media.images.length > 0 && (
        <div className="space-y-4">
          <div className="bg-neutral-900 rounded-lg overflow-hidden flex items-center justify-center min-h-[300px]">
            <img
              src={media.images[selectedImage]}
              alt={imageLabel(media.images[selectedImage], selectedImage)}
              className="max-w-full max-h-[60vh] object-contain"
            />
          </div>
          {media.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto p-1 scrollbar-hide">
              {media.images.map((image, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedUrl(image)}
                  aria-label={imageLabel(image, index)}
                  aria-pressed={selectedImage === index}
                  className={`flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 transition-all ${
                    selectedImage === index ? 'border-primary-500 ring-2 ring-primary-200' : 'border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  <img src={image} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'videos' && recordings(media.videos, video => (
        <div className="aspect-video bg-black rounded-lg overflow-hidden">
          <video key={video.url} controls className="w-full h-full" preload="metadata">
            <source src={video.url} />
            {t('videoNotSupported')}
          </video>
        </div>
      ))}

      {activeTab === 'audio' && recordings(media.audio, audio => <AudioPlayer url={audio.url} />)}
    </>
  );
}
