import React, { useState } from 'react';
import { ArrowLeft, Calendar, MapPin, User, Play, BookOpen, Sparkles, Building2, HeartHandshake } from 'lucide-react';
import { ArtifactCard } from './ArtifactCard';
import { MediaViewer } from './MediaViewer';
import { DetailedContentModal } from './DetailedContentModal';
import { ShareButton } from './ShareButton';
import { TextToSpeechButton } from './TextToSpeechButton';
import { ThemeLink } from './ThemeLink';
import { useIsMobile } from '../hooks/useIsMobile';
import { useLanguage } from '../hooks/useLanguage';
import { useImageLabel } from '../hooks/useImageLabel';
import { usePageTitle } from '../hooks/usePageTitle';

import { Exhibition, Artifact, MediaItem, RequiredMedia } from '../types';
import { BilingualText } from './BilingualText';
import { TranslationWarning } from './TranslationWarning';
import { stripMarkdown } from '../utils/markdownUtils';
import { fieldLanguage } from '../utils/translationUtils';
import { getMediaGallery, type MediaSelection } from '../utils/mediaGallery';

interface ExhibitionDetailProps {
  exhibition: Exhibition;
  artifacts: Artifact[];
  onBack: () => void;
  onArtifactClick: (id: string) => void;
  onDetailedContentClick?: (type: 'exhibition' | 'artifact', id: string) => void;
  onMediaViewerClick?: (images: string[], videos: MediaItem[], audio: MediaItem[], selection?: MediaSelection) => void;
}

export const ExhibitionDetail: React.FC<ExhibitionDetailProps> = ({
  exhibition,
  artifacts,
  onBack,
  onArtifactClick,
  onDetailedContentClick,
  onMediaViewerClick,
}) => {
  const { currentLanguage, t } = useLanguage();
  const imageLabel = useImageLabel();
  usePageTitle(exhibition.title);
  const [isMediaViewerOpen, setIsMediaViewerOpen] = useState(false);
  const [mediaViewerInitialItem, setMediaViewerInitialItem] = useState<{type: 'image' | 'video' | 'audio', url: string} | undefined>();
  const [isDetailedContentOpen, setIsDetailedContentOpen] = useState(false);
  const isMobile = useIsMobile();

  const languageOf = (field: string) => fieldLanguage(exhibition, field, currentLanguage);

  const handleMediaClick = (type: 'image' | 'video' | 'audio', url: string) => {
    if (isMobile && onMediaViewerClick) {
      onMediaViewerClick(
        gallery.images || [],
        gallery.videos || [],
        gallery.audio || [],
        { type, url }
      );
    } else {
      setMediaViewerInitialItem({ type, url });
      setIsMediaViewerOpen(true);
    }
  };

  const gallery = getMediaGallery(
    exhibition.media,
    exhibition.description,
    exhibition.detailedContent?.[currentLanguage] || exhibition.detailedContent?.de
  );
  const hasMedia = gallery.images.length > 0 || gallery.videos.length > 0 || gallery.audio.length > 0;

  const hasDescription = !!exhibition.description;
  const detailedContent = exhibition.detailedContent?.[currentLanguage] || exhibition.detailedContent?.de;
  const hasDetailedContent = !!detailedContent;


  return (
    <div className="bg-neutral-50 min-h-screen">
      {/* Navigation Bar */}
      <div className="bg-white border-b border-neutral-200 sticky top-0 z-10">
        <div className="container-max max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-x-4">
          <button
            onClick={onBack}
            className="flex items-center py-4 text-primary-600 hover:text-primary-700 transition-colors focus-ring-sm"
            aria-label={t('back')}
          >
            <ArrowLeft className="h-5 w-5 mr-2" />
            <span className="text-body font-medium">
              {t('backToExhibitions')}
            </span>
          </button>
          <div className="flex items-center gap-4">
            <ShareButton path={`/exhibition/${exhibition.id}`} title={exhibition.title} />
          </div>
        </div>
      </div>

      {/* Hero Section */}
      <div className="relative min-h-[16rem] md:min-h-[24rem] overflow-hidden bg-neutral-200">
        <img
          src={exhibition.image}
          alt={exhibition.title}
          lang={languageOf('title')}
          className="w-full h-full object-cover absolute inset-0"
        />
        <div className="absolute inset-0 bg-black bg-opacity-50 flex items-end">
          <div className="container-max max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6 md:pb-8 pt-16 md:pt-24 w-full">
            <h1 lang={languageOf('title')} className="text-heading-xl md:text-display font-serif font-bold text-white mb-2 md:mb-3">
              {exhibition.title}
            </h1>
            {exhibition.subtitle && (
              <p lang={languageOf('subtitle')} className="text-body-lg text-primary-100 mb-2 md:mb-4">
                {exhibition.subtitle}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container-max max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="pt-8 md:pt-10">
          <TranslationWarning isMissing={!!exhibition.isTranslationMissing} />
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-8 md:pb-10">
          {/* Main Content Area */}
          <div className="lg:col-span-2 space-y-6">

            {/* About Exhibition */}
            {(hasDescription || hasDetailedContent) && (
              <section className="card-lg p-5 md:p-6">
                {hasDescription && (
                  <>
                    <div className="flex items-start justify-between gap-4 mb-4 pb-4 border-b border-neutral-200">
                      <h2 className="text-heading-lg font-serif font-bold text-neutral-900">
                        {t('aboutExhibition')}
                      </h2>
                      <TextToSpeechButton
                        text={stripMarkdown(exhibition.description)}
                        language={languageOf('description')}
                        size="md"
                      />
                    </div>
                    <div className="mb-4">
                      <BilingualText content={exhibition.description} language={languageOf('description')} german={exhibition.german?.description} onMediaClick={handleMediaClick} />
                    </div>
                  </>
                )}
                {hasDetailedContent && (
                  <button
                    onClick={() => {
                      if (isMobile && onDetailedContentClick) {
                        onDetailedContentClick('exhibition', exhibition.id);
                      } else {
                        setIsDetailedContentOpen(true);
                      }
                    }}
                    className="btn btn-primary"
                  >
                    <BookOpen className="h-4 w-4 mr-2" />
                    {t('readMore')}
                  </button>
                )}
              </section>
            )}

            {/* Media Section */}
            {hasMedia && (
              <section className="card-lg p-5 md:p-6">
                <div className="flex items-center justify-between mb-4 pb-4 border-b border-neutral-200">
                  <h2 className="text-heading-lg font-serif font-bold text-neutral-900">
                    {t('media')}
                  </h2>
                  <button
                    onClick={() => {
                      if (isMobile && onMediaViewerClick) {
                        onMediaViewerClick(
                          gallery.images || [],
                          gallery.videos || [],
                          gallery.audio || []
                        );
                      } else {
                        setIsMediaViewerOpen(true);
                      }
                    }}
                    className="btn btn-accent btn-sm"
                  >
                    <Play className="h-4 w-4 mr-2" />
                    {t('viewMedia')}
                  </button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {/* Images */}
                  {gallery.images && gallery.images.slice(0, 8).map((image, index) => (
                    <button
                      type="button"
                      key={`img-${index}`}
                      className="aspect-square rounded-md overflow-hidden focus-ring-sm bg-neutral-100 group cursor-pointer border border-neutral-200"
                      aria-label={imageLabel(image, index)}
                      onClick={() => handleMediaClick('image', image)}
                    >
                      <img
                        src={image}
                        alt=""
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                      />
                    </button>
                  ))}
                  
                  {/* Videos Preview */}
                  {gallery.videos && gallery.videos.slice(0, 4).map((video, index) => (
                    <button
                      type="button"
                      key={`vid-${index}`}
                      className="aspect-square rounded-md overflow-hidden focus-ring-sm bg-neutral-900 group cursor-pointer flex flex-col items-center justify-center relative border border-neutral-200"
                      aria-label={video.title || t('video')}
                      onClick={() => handleMediaClick('video', video.url)}
                    >
                      <div className="absolute inset-0 opacity-40 group-hover:opacity-60 transition-opacity">
                         <video src={video.url} className="w-full h-full object-cover" />
                      </div>
                      <Play className="h-10 w-10 text-white z-10" />
                      <span className="text-[10px] text-white absolute bottom-1 left-1 right-1 truncate text-center z-10 bg-black/50 px-1 rounded">
                        {video.title || t('video')}
                      </span>
                    </button>
                  ))}

                  {/* Audio Preview */}
                  {gallery.audio && gallery.audio.slice(0, 4).map((audio, index) => (
                    <button
                      type="button"
                      key={`aud-${index}`}
                      className="aspect-square rounded-md overflow-hidden focus-ring-sm bg-primary-50 group cursor-pointer flex flex-col items-center justify-center border border-primary-100 relative"
                      aria-label={audio.title || t('audio')}
                      onClick={() => handleMediaClick('audio', audio.url)}
                    >
                      <BookOpen className="h-10 w-10 text-primary-400" />
                      <span className="text-[10px] text-primary-700 absolute bottom-1 left-1 right-1 truncate text-center px-1">
                        {audio.title || t('audio')}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Artifacts Section */}
            {artifacts.length > 0 && (
              <section className="card-lg p-5 md:p-6">
                <div className="flex items-center gap-3 mb-4 pb-4 border-b border-neutral-200">
                  <Sparkles className="h-6 w-6 text-accent-600" />
                  <h2 className="text-heading-lg font-serif font-bold text-neutral-900">
                    {t('artifacts')}
                  </h2>
                </div>
                <div className="grid-responsive">
                  {artifacts.map((artifact) => (
                    <ArtifactCard
                      key={artifact.id}
                      artifact={artifact}
                      onClick={onArtifactClick}
                    />
                  ))}
                </div>
              </section>
            )}
      </div>

      {/* Sidebar */}
      {(
        exhibition.dateRange ||
        exhibition.location ||
        exhibition.curator ||
        exhibition.organizer ||
        exhibition.sponsor ||
        exhibition.tags?.length
      ) ? (
        <div className="lg:col-span-1">
          <div className="card-lg p-5 md:p-6 sticky top-24">
            <h3 className="text-heading font-serif font-bold text-neutral-900 mb-4 pb-4 border-b border-neutral-200">
              {t('exhibitionDetails')}
            </h3>
            
            <div className="space-y-4 break-words">
              {/* Date Range */}
              {exhibition.dateRange && (
                <div>
                  <div className="metadata mb-3">
                    <Calendar className="metadata-icon" />
                    <p className="text-caption font-semibold text-neutral-900">
                      {t('period')}
                    </p>
                  </div>
                  <p lang={languageOf('dateRange')} className="text-body-sm text-neutral-600 ml-6 break-words">
                    {exhibition.dateRange}
                  </p>
                </div>
              )}
              
              {/* Location */}
              {exhibition.location && (
                <div>
                  <div className="metadata mb-3">
                    <MapPin className="metadata-icon" />
                    <p className="text-caption font-semibold text-neutral-900">
                      {t('location')}
                    </p>
                  </div>
                  <p lang={languageOf('location')} className="text-body-sm text-neutral-600 ml-6 break-words">
                    {exhibition.location}
                  </p>
                </div>
              )}
              
              {/* Curator */}
              {exhibition.curator && (
                <div>
                  <div className="metadata mb-3">
                    <User className="metadata-icon" />
                    <p className="text-caption font-semibold text-neutral-900">
                      {t('curator')}
                    </p>
                  </div>
                  <p lang={languageOf('curator')} className="text-body-sm text-neutral-600 ml-6 break-words">
                    {exhibition.curator}
                  </p>
                </div>
              )}

              {/* Organizer */}
              {exhibition.organizer && (
                <div>
                  <div className="metadata mb-3">
                    <Building2 className="metadata-icon" />
                    <p className="text-caption font-semibold text-neutral-900">
                      {t('organizer')}
                    </p>
                  </div>
                  <p lang={languageOf('organizer')} className="text-body-sm text-neutral-600 ml-6 break-words">
                    {exhibition.organizer}
                  </p>
                </div>
              )}

              {/* Sponsor */}
              {exhibition.sponsor && (
                <div>
                  <div className="metadata mb-3">
                    <HeartHandshake className="metadata-icon" />
                    <p className="text-caption font-semibold text-neutral-900">
                      {t('sponsor')}
                    </p>
                  </div>
                  <p lang={languageOf('sponsor')} className="text-body-sm text-neutral-600 ml-6 break-words">
                    {exhibition.sponsor}
                  </p>
                </div>
              )}

              {/* Tags */}
              {exhibition.tags && exhibition.tags.length > 0 && (
                <div className="pt-6 border-t border-neutral-200">
                  <h4 className="text-caption font-semibold text-neutral-900 mb-3">
                    {t('themes')}
                  </h4>

                  <div className="flex flex-wrap gap-2">
                    {exhibition.tags.map(tag => <ThemeLink key={tag} theme={tag} />)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
        </div>
      </div>
      
      {(hasMedia || mediaViewerInitialItem) && !isMobile && (
        <MediaViewer
          images={gallery.images || []}
          videos={gallery.videos || []}
          audio={gallery.audio || []}
          isOpen={isMediaViewerOpen}
          onClose={() => {
            setIsMediaViewerOpen(false);
            setMediaViewerInitialItem(undefined);
          }}
          initialItem={mediaViewerInitialItem}
        />
      )}
      
      {hasDetailedContent && !isMobile && (
        <DetailedContentModal
          isOpen={isDetailedContentOpen}
          onClose={() => setIsDetailedContentOpen(false)}
          title={exhibition.title}
          content={detailedContent || ''}
          language={languageOf('detailedContent')}
          german={exhibition.detailedContent?.de}
          titleLanguage={languageOf('title')}
          media={exhibition.media as RequiredMedia}
        />
      )}
    </div>
  );
};
