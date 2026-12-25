import React from 'react';
import { Calendar, MapPin, Palette, Ruler, User } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import type { Artifact, Exhibition } from '../types';
import { fieldLanguage } from '../utils/translationUtils';
import { ItemPage } from './ItemPage';
import { ShortlistButton } from './ShortlistButton';

interface ArtifactDetailProps {
  artifact: Artifact;
  /** The exhibition it belongs to. */
  exhibition?: Exhibition;
}

export const ArtifactDetail: React.FC<ArtifactDetailProps> = ({ artifact, exhibition }) => {
  const { currentLanguage, t } = useLanguage();
  return (
    <ItemPage
      item={artifact}
      path={`/artifact/${artifact.id}`}
      backTo={artifact.exhibition ? `/exhibition/${artifact.exhibition}` : '/'}
      backLabel={exhibition
        ? <>{t('backTo')} <span lang={fieldLanguage(exhibition, 'title', currentLanguage)}>{exhibition.title}</span></>
        : t('backToExhibitions')}
      actions={<ShortlistButton id={artifact.id} />}
      subtitle={artifact.period && (
        <div className="flex items-center gap-2 text-accent-300">
          <Calendar className="h-5 w-5" />
          <p lang={fieldLanguage(artifact, 'period', currentLanguage)} className="text-heading-sm font-semibold">{artifact.period}</p>
        </div>
      )}
      descriptionTitle={t('description')}
      factsTitle={t('details')}
      facts={[
        { name: 'artist', label: t('artistCreator'), icon: User },
        { name: 'materials', label: t('materials'), icon: Palette },
        { name: 'dimensions', label: t('dimensions'), icon: Ruler },
        { name: 'provenance', label: t('provenance'), icon: MapPin },
      ]}
    />
  );
};
